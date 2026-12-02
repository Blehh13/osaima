/**
 * control-app.js — the control center: a small panel that drops down from the
 * top bar (Super+C). Toggle tiles for Wi-Fi, Bluetooth, Do Not Disturb, Night
 * light and Keep awake; volume and brightness sliders; media controls; Lock,
 * Restart and Shut down. Every control is one os_action call to the daemon,
 * with the same approval rules as Settings: turning a radio off and every
 * power action ask first. A control the machine doesn't have (no Bluetooth
 * adapter, no backlight, no audio, no player) is hidden or greyed out.
 */
import { iconEl } from './icons.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const errText = (e) => (e && e.message ? e.message : String(e));
const LOCK_KEY = 'osaima_cc_lock_minutes';

export function makeControl(services) {
  return {
    id: 'control',
    title: 'Control',
    mount(root) {
      root.classList.add('app-control');
      const os = async (action, op, params = {}, approved = false) => {
        const r = await services.invoke('os_action', { action, op, ...params, approved });
        return r && r.result !== undefined ? r.result : r;
      };
      const closeSelf = () => services.invoke('os_action', { action: 'window', op: 'close', app: 'control' }).catch(() => window.close());

      // ── skeleton ──
      const head = el('header', 'cc-head');
      const closeBtn = el('button', 'cc-x');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Close control center');
      closeBtn.append(iconEl('x', 16));
      closeBtn.addEventListener('click', closeSelf);
      head.append(el('h1', 'cc-title', 'Control center'), closeBtn);
      const tiles = el('div', 'cc-tiles');
      const sliders = el('div', 'cc-sliders');
      const mediaBox = el('div', 'cc-media');
      const power = el('div', 'cc-power');
      const confirmBar = el('div', 'cc-confirm');
      confirmBar.hidden = true;
      confirmBar.setAttribute('role', 'alert');
      const status = el('div', 'cc-status');
      status.setAttribute('role', 'status');
      root.replaceChildren(head, tiles, sliders, mediaBox, power, confirmBar, status);

      let statusTimer = 0;
      const say = (text, bad = false) => {
        clearTimeout(statusTimer);
        status.textContent = text || '';
        status.classList.toggle('is-err', !!bad);
        if (text) statusTimer = setTimeout(() => { status.textContent = ''; }, 4000);
      };

      // ── confirmation (power, radios off): one bar, one question at a time ──
      const ask = (text, label, danger, fn) => {
        confirmBar.replaceChildren();
        const msg = el('span', 'cc-confirm-text', text);
        const no = el('button', 'cc-btn', 'Cancel');
        const yes = el('button', 'cc-btn ' + (danger ? 'danger' : 'primary'), label);
        no.type = yes.type = 'button';
        no.addEventListener('click', () => { confirmBar.hidden = true; });
        yes.addEventListener('click', async () => {
          yes.disabled = no.disabled = true;
          confirmBar.hidden = true;
          await fn();
        });
        confirmBar.append(iconEl('alert', 16), msg, no, yes);
        confirmBar.hidden = false;
        no.focus();
      };

      // ── toggle tiles ──
      // A tile ignores clicks while its own call is running, so a double-click
      // is one change, never two racing ones. State always comes back from the
      // daemon's answer, not from what we expected.
      const tileDefs = [];
      const makeTile = (def) => {
        const b = el('button', 'cc-tile');
        b.type = 'button';
        b.setAttribute('aria-pressed', 'false');
        const sub = el('span', 'cc-tile-sub', '…');
        b.append(iconEl(def.icon, 20), el('span', 'cc-tile-name', def.name), sub);
        const t = { ...def, b, sub, on: false, busy: false, available: false, why: '…' };
        t.render = () => {
          b.classList.toggle('on', t.on && t.available);
          b.setAttribute('aria-pressed', String(t.on && t.available));
          b.disabled = !t.available;
          b.classList.toggle('busy', t.busy);
          sub.textContent = t.available ? (t.busy ? 'Working…' : t.on ? 'On' : 'Off') : (t.why || 'Not available');
        };
        t.set = async (want) => {
          if (t.busy) return;
          t.busy = true; t.render();
          try {
            t.on = await t.apply(want);
          } catch (e) { say(`${def.name}: ${errText(e)}`, true); }
          t.busy = false; t.render();
        };
        b.addEventListener('click', () => {
          if (t.busy || !t.available) return;
          const want = !t.on;
          if (!want && t.confirmOff) ask(t.confirmOff, 'Turn off', false, () => t.set(false));
          else t.set(want);
        });
        t.render();
        tiles.append(b);
        tileDefs.push(t);
        return t;
      };

      const wifi = makeTile({
        name: 'Wi-Fi', icon: 'wifi', confirmOff: 'Turn Wi-Fi off? You may lose your connection.',
        apply: async (on) => (await os('wifi', on ? 'on' : 'off', {}, !on)).wifi_enabled,
      });
      const bt = makeTile({
        name: 'Bluetooth', icon: 'plug', confirmOff: 'Turn Bluetooth off? Connected devices will disconnect.',
        apply: async (on) => (await os('bluetooth', on ? 'on' : 'off', {}, !on)).bluetooth_on,
      });
      const dnd = makeTile({
        name: 'Do Not Disturb', icon: 'bell',
        apply: async (on) => (await os('settings', 'dnd', { value: on })).dnd,
      });
      const night = makeTile({
        name: 'Night light', icon: 'eye',
        apply: async (on) => (await os('settings', 'night_light', { value: on })).night_light,
      });
      // Keep awake = no automatic screen lock (Settings > Lock). Turning it off
      // puts back whatever the user had before.
      let lastLock = 15;
      const awake = makeTile({
        name: 'Keep awake', icon: 'zap',
        apply: async (on) => {
          let prev = 15;
          try { prev = Number(localStorage.getItem(LOCK_KEY)) || 15; } catch { /* storage may be unavailable */ }
          if (on && lastLock > 0) { try { localStorage.setItem(LOCK_KEY, String(lastLock)); } catch { /* ignore */ } }
          const r = await os('settings', 'lock_minutes', { value: on ? 0 : prev });
          lastLock = r.lock_minutes;
          return r.lock_minutes === 0;
        },
      });

      // ── sliders ──
      // Dragging updates the number at once; the daemon is called at most every
      // 150 ms and never twice at the same time, always ending on the final value.
      const makeSlider = (name, iconName, send) => {
        const wrap = el('div', 'cc-slider');
        const lead = el('button', 'cc-slider-icon');
        lead.type = 'button';
        lead.append(iconEl(iconName, 18));
        const input = el('input', 'cc-range');
        input.type = 'range'; input.min = 0; input.max = 100; input.step = 1; input.value = 0;
        input.setAttribute('aria-label', name);
        const val = el('span', 'cc-slider-val', '');
        wrap.append(lead, input, val);
        let timer = 0, inflight = false, queued = null, dragging = false;
        const flush = async () => {
          if (inflight || queued === null) return;
          const v = queued; queued = null; inflight = true;
          try { const got = await send(v); if (got != null && queued === null && !dragging) { input.value = got; val.textContent = got + '%'; } }
          catch (e) { say(`${name}: ${errText(e)}`, true); }
          inflight = false;
          if (queued !== null) flush();
        };
        input.addEventListener('input', () => {
          dragging = true;
          val.textContent = input.value + '%';
          queued = Number(input.value);
          clearTimeout(timer);
          timer = setTimeout(flush, 150);
        });
        input.addEventListener('change', () => { dragging = false; clearTimeout(timer); flush(); });
        return {
          wrap, input, val, lead,
          show(v) { if (!dragging && !inflight && queued === null) { input.value = v; val.textContent = v + '%'; } },
        };
      };

      let muted = false;
      const vol = makeSlider('Volume', 'volume', async (v) => { const r = await os('volume', 'set', { value: v }); muted = !!r.muted; renderMute(); return r.percent; });
      const renderMute = () => {
        vol.wrap.classList.toggle('muted', muted);
        vol.lead.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
        vol.lead.setAttribute('aria-pressed', String(muted));
      };
      let muteBusy = false;
      vol.lead.addEventListener('click', async () => {
        if (muteBusy) return;
        muteBusy = true;
        try { const r = await os('volume', 'toggle_mute'); muted = !!r.muted; renderMute(); } catch (e) { say(`Volume: ${errText(e)}`, true); }
        muteBusy = false;
      });
      const bright = makeSlider('Brightness', 'monitor', async (v) => (await os('brightness', 'set', { value: Math.max(5, v) })).percent);
      bright.input.min = 5;
      vol.wrap.hidden = bright.wrap.hidden = true;
      sliders.append(vol.wrap, bright.wrap);

      // ── media ──
      const mediaTitle = el('span', 'cc-media-title', 'Nothing playing');
      const mk = (name, ic, op) => {
        const b = el('button', 'cc-media-btn');
        b.type = 'button';
        b.setAttribute('aria-label', name);
        b.append(iconEl(ic, 18));
        let busy = false;
        b.addEventListener('click', async () => {
          if (busy) return;
          busy = true;
          try { await os('media', op); } catch (e) { say(/no media player/.test(errText(e)) ? 'No media player is running' : errText(e), true); }
          busy = false;
          refreshMedia();
        });
        return b;
      };
      const playBtn = mk('Play / pause', 'play', 'play_pause');
      const prevBtn = mk('Previous', 'skip-back', 'previous');
      const nextBtn = mk('Next', 'skip-forward', 'next');
      const mediaBtns = el('div', 'cc-media-btns');
      mediaBtns.append(prevBtn, playBtn, nextBtn);
      mediaBox.append(mediaTitle, mediaBtns);
      const refreshMedia = async () => {
        try {
          const r = await os('media', 'status');
          mediaTitle.textContent = r.status === 'Playing' ? 'Playing' : 'Paused';
          mediaBox.classList.remove('idle');
        } catch { mediaTitle.textContent = 'Nothing playing'; mediaBox.classList.add('idle'); }
      };

      // ── power ──
      const pbtn = (label, ic, onClick) => {
        const b = el('button', 'cc-power-btn');
        b.type = 'button';
        b.append(iconEl(ic, 16), el('span', null, label));
        b.addEventListener('click', onClick);
        return b;
      };
      const doPower = (op) => async () => {
        try { await os('power', op, {}, true); say(op === 'reboot' ? 'Restarting…' : 'Shutting down…'); } catch (e) { say(errText(e), true); }
      };
      let locking = false;
      power.append(
        pbtn('Lock', 'lock', async () => {
          if (locking) return;
          locking = true;
          try { await os('lock_screen', 'lock'); } catch (e) { say(`Lock: ${errText(e)}`, true); }
          setTimeout(() => { locking = false; }, 1500);
        }),
        pbtn('Restart', 'refresh', () => ask('Restart now? Unsaved work will be lost.', 'Restart', true, doPower('reboot'))),
        pbtn('Shut down', 'stop', () => ask('Shut down now? Unsaved work will be lost.', 'Shut down', true, doPower('shutdown'))),
      );

      // ── state: read once, then every 5 s while the panel is showing ──
      // settings 'get' is the heavy call (displays, sinks, default apps): once at start, not every poll
      let first = true;
      const refresh = async () => {
        const withSettings = first; first = false;
        const apply = (t, r, on, why) => {
          if (t.busy) return;
          if (r.status === 'fulfilled') { t.available = true; t.on = !!on(r.value); } else { t.available = false; t.on = false; t.why = why; }
          t.render();
        };
        // each tile shows its state as soon as its own answer arrives: one slow
        // device (Bluetooth waiting on D-Bus) must not hold up the others
        const settle = (p) => p.then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }));
        const wifiDone = settle(os('wifi', 'get')).then((r) => apply(wifi, r, (x) => x.wifi_enabled, 'No Wi-Fi'));
        const btDone = settle(os('bluetooth', 'get')).then((r) => apply(bt, r, (x) => x.bluetooth_on, 'No adapter'));
        const [s, v, br] = await Promise.allSettled([
          withSettings ? os('settings', 'get') : Promise.resolve(null), os('volume', 'get'), os('brightness', 'get'),
        ]);
        if (!withSettings) { /* keep what the tiles already show */ } else if (s.status === 'fulfilled') {
          for (const [t, k] of [[dnd, 'dnd'], [night, 'night_light']]) if (!t.busy) { t.available = true; t.on = !!s.value[k]; t.render(); }
          lastLock = s.value.lock_minutes;
          if (!awake.busy) { awake.available = true; awake.on = s.value.lock_minutes === 0; awake.render(); }
        } else {
          for (const t of [dnd, night, awake]) { t.available = false; t.why = 'Unavailable'; t.render(); }
        }
        if (v.status === 'fulfilled' && v.value.percent != null) { vol.wrap.hidden = false; muted = !!v.value.muted; renderMute(); vol.show(v.value.percent); } else vol.wrap.hidden = true;
        if (br.status === 'fulfilled' && br.value.percent != null) { bright.wrap.hidden = false; bright.show(br.value.percent); } else bright.wrap.hidden = true;
        sliders.hidden = vol.wrap.hidden && bright.wrap.hidden;
        await refreshMedia();
      };
      refresh();
      const poll = setInterval(() => { if (!document.hidden) refresh(); }, 5000);
      window.addEventListener('pagehide', () => clearInterval(poll));

      // ── leaving: Escape, or clicking away (a panel, not a window) ──
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSelf(); });
      if (services.desktopMode) {
        const shown = Date.now();
        window.addEventListener('blur', () => { if (Date.now() - shown > 1500) setTimeout(() => { if (!document.hasFocus()) closeSelf(); }, 200); });
      }
    },
  };
}
