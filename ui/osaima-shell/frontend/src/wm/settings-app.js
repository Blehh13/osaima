/**
 * settings-app.js — the Settings window. A left navigation of pages: how
 * OSAIMA thinks (AI), then the system itself (look, screen, sound, network,
 * keyboard and mouse, notifications, lock, default apps, time). System state
 * comes from os_action {action:'settings', op:'get'}; each change is one
 * os_action call, saved by the daemon and re-applied at login.
 */
import { icon, iconEl, infoTip, chip, skeleton, emptyState, withIcon } from './icons.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const errText = (e) => (e && e.message ? e.message : String(e));
const KEEP_SECONDS = 15;

export function makeSettings(services) {
  return {
    id: 'settings',
    title: 'Settings',
    mount(root) {
      root.classList.add('app-settings');

      // os_action answers {tier, result}; callers want the result.
      const os = async (action, op, params = {}, approved = false) => {
        const r = await services.invoke('os_action', { action, op, ...params, approved });
        return r && r.result !== undefined ? r.result : r;
      };
      const setting = (op, value, extra = {}, approved = false) => os('settings', op, { value, ...extra }, approved);

      // ── layout ──
      const nav = el('nav', 'st-nav');
      nav.setAttribute('aria-label', 'Settings sections');
      const main = el('div', 'st-main');
      const keepBar = el('div', 'st-keep');
      keepBar.hidden = true;
      keepBar.setAttribute('role', 'alert');
      const keepText = el('span', 'st-keep-text');
      const keepYes = el('button', 'st-btn primary', 'Keep');
      const keepNo = el('button', 'st-btn', 'Revert');
      keepYes.type = keepNo.type = 'button';
      keepBar.append(keepText, keepNo, keepYes);
      const page = el('div', 'st-page');
      main.append(keepBar, page);
      root.replaceChildren(nav, main);

      // ── helpers ──
      /** A labelled row: [label + hint] on the left, control and inline status on the right. */
      const row = (label, hint, ...controls) => {
        const r = el('div', 'st-row');
        const left = el('div', 'st-row-label');
        left.append(el('span', 'st-row-name', label));
        if (hint) left.append(infoTip(hint, `About ${label}`));
        const right = el('div', 'st-row-ctl');
        const msg = el('span', 'st-inline');
        msg.setAttribute('role', 'status');
        right.append(...controls, msg);
        r.append(left, right);
        return { row: r, msg };
      };
      /** Disables the controls while fn runs and says "Saved" or the error beside them. */
      const say = (msg, state, text) => {
        msg.classList.remove('is-err', 'is-ok', 'is-busy');
        clearTimeout(msg._fade);
        if (!text) { msg.replaceChildren(); return; }
        if (state) msg.classList.add('is-' + state);
        msg.replaceChildren(iconEl({ busy: 'loader', ok: 'check', err: 'alert-circle' }[state] || 'info', 14), el('span', null, text));
        if (state === 'ok') msg._fade = setTimeout(() => { if (msg.classList.contains('is-ok')) msg.replaceChildren(); }, 2500);
      };
      const commit = async (controls, msg, fn) => {
        controls.forEach((c) => { c.disabled = true; });
        say(msg, 'busy', 'Saving…');
        let ok = false;
        try { await fn(); say(msg, 'ok', 'Saved'); ok = true; } catch (e) { say(msg, 'err', errText(e)); }
        controls.forEach((c) => { c.disabled = false; });
        return ok;
      };
      const select = (options, current) => {
        const s = el('select', 'st-select');
        for (const [value, label] of options) {
          const o = el('option', '', label);
          o.value = String(value);
          s.append(o);
        }
        s.value = String(current);
        return s;
      };
      const toggle = (on) => {
        const c = el('input', 'st-switch');
        c.type = 'checkbox';
        c.setAttribute('role', 'switch');
        c.checked = !!on;
        return c;
      };
      const slider = (min, max, step, value) => {
        const s = el('input', 'st-slider');
        s.type = 'range';
        s.min = min; s.max = max; s.step = step; s.value = value;
        return s;
      };
      const heading = (title, lede) => {
        const h = el('div', 'st-head');
        h.append(el('h2', 'st-title', title));
        if (lede) h.append(infoTip(lede, `About ${title}`));
        return h;
      };

      // ── "Keep these settings?" (display changes that could leave the screen unreadable) ──
      let pending = null;
      const endPending = () => { if (pending) { clearInterval(pending.timer); pending = null; } keepBar.hidden = true; };
      const resolvePending = async (keep) => {
        const p = pending;
        if (!p) return;
        clearInterval(p.timer);
        keepYes.disabled = keepNo.disabled = true;
        if (keep) {
          keepText.textContent = 'Kept.';
        } else {
          keepText.textContent = 'Reverting…';
          try { await p.revert(); } catch (e) { p.fail(errText(e)); }
        }
        pending = null;
        keepYes.disabled = keepNo.disabled = false;
        keepBar.hidden = true;
        p.done(keep);
      };
      keepYes.addEventListener('click', () => resolvePending(true));
      keepNo.addEventListener('click', () => resolvePending(false));
      /** Shows the bar; if nobody answers in 15 seconds the old value comes back. */
      const askKeep = (what, revert, done, fail) => {
        let left = KEEP_SECONDS;
        const tick = () => { keepText.textContent = `Keep this ${what}? Reverting in ${left} s`; };
        tick();
        keepBar.hidden = false;
        keepNo.focus();
        pending = {
          revert, done, fail,
          timer: setInterval(() => { left -= 1; if (left <= 0) resolvePending(false); else tick(); }, 1000),
        };
      };

      // ── pages ──
      let state = null;
      const loadState = async () => { state = await os('settings', 'get'); return state; };

      function aiPage(box) {
        box.classList.add('st-ai');
        box.innerHTML = `
          <div class="st-head"><h2 class="st-title">AI</h2><span class="st-ai-tip"></span></div>
          <ul class="ai-status-list st-status" aria-label="What OSAIMA needs"></ul>
          <fieldset class="mode-pick">
            <legend class="st-sr">How should OSAIMA think?</legend>
            <label class="mode-option">
              <input type="radio" name="st-mode" value="cloud" />
              <span class="mode-icon">${icon('zap', 20)}</span>
              <span class="mode-name">Fast</span>
              <span class="mode-desc">Gemini · your text goes to Google</span>
            </label>
            <label class="mode-option">
              <input type="radio" name="st-mode" value="local" />
              <span class="mode-icon">${icon('lock', 20)}</span>
              <span class="mode-name">Private</span>
              <span class="mode-desc">Stays on this computer · slower</span>
            </label>
          </fieldset>
          <div class="cloud-key st-key" hidden>
            <label for="st-key">Gemini API key</label>
            <input type="password" id="st-key" placeholder="Paste your key…" autocomplete="off" spellcheck="false" />
            <p class="modal-hint">Stored only on this computer · free at aistudio.google.com</p>
          </div>
          <div class="st-save-row"><p class="st-msg" role="status"></p><button class="st-btn primary st-save">Save</button></div>
          <h3 class="st-h">Safety</h3>
          <div class="st-links">
            <span class="st-log"></span>
            <button class="st-btn st-tour" type="button">${icon('sparkles', 16)}<span>Welcome tour</span></button>
            <button class="st-btn st-sec" type="button">${icon('shield', 16)}<span>Security Center</span></button>
          </div>`;
        box.querySelector('.st-ai-tip').append(infoTip('Fast uses Google Gemini and answers in a few seconds; what you type is sent to Google. Private uses a model on this computer: nothing leaves the machine, but answers take longer. Either way, commands run only here, after you approve them.', 'About the AI modes'));
        const openApp = (app) => services.invoke('os_action', { action: 'app', op: 'launch', app, approved: false }).catch(() => {});
        box.querySelector('.st-tour').addEventListener('click', () => openApp('onboarding'));
        box.querySelector('.st-sec').addEventListener('click', () => openApp('security'));

        const modes = [...box.querySelectorAll('input[name="st-mode"]')];
        const keyBox = box.querySelector('.st-key');
        const keyInput = box.querySelector('#st-key');
        const statusList = box.querySelector('.st-status');
        const msg = box.querySelector('.st-msg');
        const save = box.querySelector('.st-save');
        let status = null;
        const chosen = () => (modes.find((m) => m.checked) || {}).value || 'cloud';

        const render = () => {
          const cloud = (status?.cloud_fallbacks || []).length > 0;
          keyBox.hidden = chosen() !== 'cloud' || cloud;
          const local = status?.local || {};
          // [state, short label, the full sentence on hover]
          const rows = [
            [status ? 'ok' : 'bad', 'AI core', status ? 'AI core is running' : "AI core isn't running"],
            [status?.router?.reachable ? 'ok' : 'bad', 'Instant commands', status?.router?.reachable ? 'Instant commands are ready' : "Instant commands aren't available"],
            chosen() === 'local'
              ? [local.reachable ? 'ok' : 'wait', 'On-device model', local.reachable ? 'On-device model is ready' : 'On-device model is starting (about a minute)']
              : [cloud ? 'ok' : 'wait', 'Gemini', cloud ? 'Gemini is connected' : 'Add a Gemini key to use Fast mode'],
            [status?.desktop?.sway ? 'ok' : 'wait', 'Window control', status?.desktop?.sway ? 'Window control is on' : 'Window control needs the OSAIMA desktop session'],
          ];
          statusList.replaceChildren(...rows.map(([s, label, full]) => {
            const li = el('li', s);
            li.append(iconEl(s === 'ok' ? 'check-circle' : s === 'bad' ? 'x-circle' : 'clock', 14), el('span', null, label));
            li.title = full;
            li.setAttribute('aria-label', full);
            return li;
          }));
        };
        const refresh = async (setMode) => {
          try { status = await services.invoke('ai_status'); } catch { status = null; }
          if (setMode) modes.forEach((m) => { m.checked = m.value === (status?.mode || 'cloud'); });
          render();
        };
        modes.forEach((m) => m.addEventListener('change', render));

        // ── This computer: graphics card + a better on-device model, if one fits ──
        const mb = (n) => (n >= 1024 ? (n / 1024).toFixed(1) + ' GB' : Math.round(n) + ' MB');
        const clock = (s) => (s == null ? '' : s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`);
        const pc = el('div', 'st-pc');
        pc.append(el('h3', 'st-h', 'This computer'));
        const pcBody = el('div', 'st-pc-body');
        pcBody.append(skeleton(2));
        pc.append(pcBody);
        box.querySelector('.st-save-row').after(pc);
        let pcTimer = null;
        const stopPoll = () => { if (pcTimer) { clearInterval(pcTimer); pcTimer = null; } };
        const showProgress = (rec) => {
          const bar = el('progress', 'st-progress');
          bar.max = 100;
          const line = el('div', 'st-pc-line');
          const cancel = el('button', 'st-btn', 'Cancel');
          cancel.type = 'button';
          const out = el('div', 'st-inline st-block');
          out.setAttribute('role', 'status');
          cancel.addEventListener('click', async () => {
            cancel.disabled = true;
            try { await services.invoke('model_cancel'); } catch (e) { out.textContent = errText(e); }
          });
          pcBody.replaceChildren(el('div', 'st-row-name', 'Downloading ' + rec.name), bar, line, cancel, out);
          const tick = async () => {
            if (!box.isConnected) { stopPoll(); return; }
            let st;
            try { st = await services.invoke('model_status'); } catch (e) { out.classList.add('is-err'); out.textContent = errText(e); return; }
            if (st.state === 'downloading' || st.state === 'verifying') {
              const pct = st.total ? Math.min(100, (st.bytes / st.total) * 100) : 0;
              bar.value = pct;
              line.textContent = st.state === 'verifying' ? 'Checking the file…'
                : `${Math.floor(pct)}%  ·  ${mb(st.bytes / 1048576)} of ${mb(st.total / 1048576)}`
                  + (st.speed_bps ? `  ·  ${mb(st.speed_bps / 1048576)}/s` : '')
                  + (st.eta_s != null ? `  ·  ${clock(st.eta_s)} left` : '');
            } else {
              stopPoll();
              if (st.state === 'done') {
                pcBody.replaceChildren(el('div', 'st-row-name', `Ready. Private mode will use ${rec.name}.`),
                  el('div', 'st-row-hint', 'It takes effect the next time the on-device model starts.'));
              } else if (st.state === 'error') {
                loadPc(st.error || 'The download failed.');
              } else { loadPc(); }
            }
          };
          stopPoll();
          tick();
          pcTimer = setInterval(tick, 1000);
        };
        async function loadPc(problem) {
          let info;
          try { info = await services.invoke('gpu_info'); } catch (e) { pcBody.textContent = "Couldn't check this computer: " + errText(e); return; }
          const nodes = [];
          if (problem) { const p = el('div', 'st-inline is-err st-block', problem); nodes.push(p); }
          const g = info.gpus || [];
          const gpuList = el('div', 'st-gpus');
          if (!g.length) gpuList.append(el('div', 'st-row-name', 'No graphics card found'));
          for (const x of g) {
            const line = el('div', 'st-gpu');
            line.append(iconEl('cpu', 16), el('span', 'st-gpu-name', x.name),
              chip(x.integrated ? 'Built-in' : x.vram_mb ? `${x.vram_estimated ? '~' : ''}${mb(x.vram_mb)}` : 'GPU'));
            line.title = x.integrated ? `${x.name} (built-in, shares system memory)` : x.vram_mb ? `${x.name} (${x.vram_estimated ? 'about ' : ''}${mb(x.vram_mb)} video memory)` : x.name;
            gpuList.append(line);
          }
          nodes.push(gpuList);
          const facts = el('div', 'st-pc-facts');
          facts.append(chip(`${mb(info.ram_mb || 0)} memory`, 'memory'));
          if (info.current_model) facts.append(chip(info.current_model, 'sparkles', 'info'));
          nodes.push(facts);
          const rec = info.recommendation;
          if (rec) {
            nodes.push(el('div', 'st-pc-rec', `${rec.name} (${mb(rec.size_mb)})`), el('div', 'st-row-hint', rec.why));
            if (info.offload_note) nodes.push(el('div', 'st-row-hint', info.offload_note));
            const dl = withIcon(el('button', 'st-btn primary'), 'arrow-right', `Download (${mb(rec.size_mb)})`);
            dl.type = 'button';
            const ask = el('div', 'st-pc-ask');
            ask.hidden = true;
            const ok = el('button', 'st-btn primary', 'OK, download');
            const no = el('button', 'st-btn', 'Not now');
            ok.type = no.type = 'button';
            const note = el('span', 'st-inline', `This downloads ${mb(rec.size_mb)} from Hugging Face and uses that much disk space.`);
            ask.append(note, no, ok);
            const msg2 = el('div', 'st-inline st-block');
            msg2.setAttribute('role', 'status');
            dl.addEventListener('click', () => { dl.hidden = true; ask.hidden = false; });
            no.addEventListener('click', () => { ask.hidden = true; dl.hidden = false; });
            ok.addEventListener('click', async () => {
              ok.disabled = no.disabled = true;
              try {
                await services.invoke('model_download', { id: rec.id, approved: true });
                showProgress(rec);
              } catch (e) {
                ok.disabled = no.disabled = false;
                msg2.classList.add('is-err');
                msg2.textContent = errText(e);
              }
            });
            nodes.push(dl, ask, msg2);
          } else {
            const why = g.length && info.no_recommendation_reason ? info.no_recommendation_reason.replace(/;?\s*paste a Gemini key.*$/i, '') : '';
            const hint = el('div', 'st-pc-note');
            hint.append(el('span', null, 'No better on-device model fits · use Fast for quick answers'));
            if (why) hint.append(infoTip(why + '.', 'Why'));
            nodes.push(hint);
          }
          pcBody.replaceChildren(...nodes);
          // pick up a download that is already running (e.g. window reopened)
          try {
            const st = await services.invoke('model_status');
            if (rec && (st.state === 'downloading' || st.state === 'verifying') && st.id === rec.id) showProgress(rec);
          } catch {}
        }
        loadPc();

        save.addEventListener('click', async () => {
          save.disabled = true;
          say(msg);
          try {
            const key = keyInput.value.trim();
            if (chosen() === 'cloud' && key) {
              say(msg, 'busy', 'Checking the key…');
              await services.invoke('validate_api_key', { key });
              await services.invoke('set_api_key', { key });
              keyInput.value = '';
            }
            await services.invoke('set_llm_mode', { mode: chosen() });
            let firstStart = false;
            try { firstStart = !localStorage.getItem('osaima_welcomed'); localStorage.setItem('osaima_welcomed', '1'); } catch {}
            say(msg, 'ok', 'Saved');
            // First start: the choice is made, so get out of the way of the assistant.
            if (firstStart && services.desktopMode) {
              setTimeout(() => services.invoke('os_action', { action: 'window', op: 'close', app: 'settings' }).catch(() => {}), 600);
            }
          } catch (e) {
            say(msg, 'err', "Couldn't save: " + errText(e));
          }
          save.disabled = false;
          refresh(false);
        });

        (async () => {
          try {
            const r = await services.invoke('audit_tail', { n: 1 });
            const v = r?.verified || {};
            const c = v.ok ? chip(`Log intact · ${v.records} entries`, 'shield-check', 'ok') : chip(`Log altered at entry ${v.line}`, 'shield-alert', 'bad');
            c.title = 'Each entry carries a fingerprint of the one before it, so editing or deleting any entry would show here.';
            box.querySelector('.st-log').replaceChildren(c);
          } catch { box.querySelector('.st-log').replaceChildren(chip("Can't read the log", 'alert-circle', 'bad')); }
        })();

        refresh(true);
        const t = setInterval(() => { if (!box.isConnected) clearInterval(t); else refresh(false); }, 5000);
      }

      function appearancePage(box) {
        box.append(heading('Appearance'));
        const group = el('div', 'st-cards');
        const msg = el('p', 'st-inline st-block');
        msg.setAttribute('role', 'status');
        const cards = [];
        const mark = (id) => cards.forEach(([wid, b]) => { b.classList.toggle('on', wid === id); b.setAttribute('aria-pressed', String(wid === id)); });
        for (const w of state.wallpapers || []) {
          const b = el('button', 'st-card', w.name);
          b.type = 'button';
          b.addEventListener('click', async () => {
            const ok = await commit([...cards.map((c) => c[1]), own, apply], msg, () => setting('wallpaper', w.id));
            if (ok) { state.wallpaper = w.id; mark(w.id); }
          });
          cards.push([w.id, b]);
          group.append(b);
        }
        const own = el('input', 'st-text');
        own.type = 'text';
        own.placeholder = '~/Pictures/photo.jpg…';
        own.setAttribute('aria-label', 'Path to your own image');
        own.spellcheck = false;
        const apply = el('button', 'st-btn', 'Use');
        apply.type = 'button';
        apply.addEventListener('click', async () => {
          const path = own.value.trim();
          if (!path) { say(msg, 'err', 'Type the path of a PNG, JPEG or WebP image first.'); return; }
          const ok = await commit([...cards.map((c) => c[1]), own, apply], msg, () => setting('wallpaper', path));
          if (ok) { state.wallpaper = path; mark(null); }
        });
        mark(state.wallpaper);
        const r = row('Own image', 'A PNG, JPEG or WebP image in your home folder', own, apply);
        box.append(group, r.row, msg);
        // the row has its own status slot; share it
        r.msg.remove();
      }

      function displayPage(box) {
        box.append(heading('Display', 'If a change makes the screen hard to read, it reverts by itself after 15 seconds.'));
        const night = toggle(state.night_light);
        night.setAttribute('aria-label', 'Night light');
        const rn = row('Night light', 'Warmer colours, easier on the eyes at night', night);
        night.addEventListener('change', async () => {
          const want = night.checked;
          const ok = await commit([night], rn.msg, () => setting('night_light', want));
          if (ok) state.night_light = want; else night.checked = !want;
        });
        box.append(rn.row);
        const outs = state.outputs || [];
        if (!outs.length) box.append(emptyState('monitor', 'No screen found · needs the OSAIMA desktop session'));
        const all = [];
        const lock = (on) => all.forEach((c) => { c.disabled = on; });

        outs.forEach((o) => {
          const modes = o.modes.includes(o.current) ? o.modes : [o.current, ...o.modes];
          const sel = select(modes.map((m) => [m, m.replace('x', ' × ')]), o.current);
          all.push(sel);
          const title = [o.make, o.model].filter(Boolean).join(' ').trim();
          const r = row(`Resolution · ${o.name}`, title || undefined, sel);
          let current = o.current;
          sel.addEventListener('change', async () => {
            const next = sel.value;
            const prev = current;
            if (next === prev) return;
            lock(true);
            say(r.msg, 'busy', 'Applying…');
            try {
              await setting('resolution', next, { output: o.name }, true);
            } catch (e) {
              sel.value = prev;
              say(r.msg, 'err', errText(e));
              lock(false);
              return;
            }
            current = next;
            say(r.msg);
            askKeep('resolution', async () => { await setting('resolution', prev, { output: o.name }, true); },
              (kept) => {
                if (!kept) { current = prev; sel.value = prev; }
                say(r.msg, 'ok', kept ? 'Saved' : 'Reverted');
                lock(false);
              },
              (err) => { say(r.msg, 'err', "Couldn't revert: " + err); });
          });
          box.append(r.row);
        });

        if (outs.length) {
          const cur = Number(outs[0].scale) || 1;
          const btns = (state.scales || [1, 1.25, 1.5, 1.75, 2]).map((s) => {
            const b = el('button', 'st-seg', `${Math.round(s * 100)}%`);
            b.type = 'button';
            b.dataset.scale = String(s);
            b.setAttribute('aria-pressed', String(s === cur));
            b.classList.toggle('on', s === cur);
            return b;
          });
          all.push(...btns);
          const r = row('Scale', undefined, ...btns);
          let curScale = cur;
          const mark = (v) => btns.forEach((b) => { const on = Number(b.dataset.scale) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
          btns.forEach((b) => b.addEventListener('click', async () => {
            const next = Number(b.dataset.scale);
            const prev = curScale;
            if (next === prev) return;
            lock(true);
            say(r.msg, 'busy', 'Applying…');
            try { await setting('scale', next); } catch (e) {
              say(r.msg, 'err', errText(e)); lock(false); return;
            }
            curScale = next;
            mark(next);
            say(r.msg);
            askKeep('scale', async () => { await setting('scale', prev); },
              (kept) => { if (!kept) { curScale = prev; mark(prev); } say(r.msg, 'ok', kept ? 'Saved' : 'Reverted'); lock(false); },
              (err) => { say(r.msg, 'err', "Couldn't revert: " + err); });
          }));
          box.append(r.row);
        }
      }

      async function soundPage(box) {
        box.append(heading('Sound'));
        let vol = { percent: 0, muted: false };
        try { vol = await os('volume', 'get'); } catch (e) { box.append(chip(errText(e), 'alert-circle', 'bad', 'st-block')); }
        const level = Math.max(0, Math.min(100, Number(vol.percent) || 0));
        const sl = slider(0, 100, 1, level);
        sl.setAttribute('aria-label', 'Volume');
        const num = el('span', 'st-value', `${level}%`);
        const mute = toggle(vol.muted);
        mute.setAttribute('aria-label', 'Mute');
        const rv = row('Volume', undefined, sl, num);
        const rm = row('Mute', undefined, mute);
        sl.addEventListener('input', () => { num.textContent = `${sl.value}%`; });
        sl.addEventListener('change', () => commit([sl, mute], rv.msg, () => os('volume', 'set', { value: Number(sl.value) })));
        mute.addEventListener('change', async () => {
          const want = mute.checked;
          const ok = await commit([sl, mute], rm.msg, () => os('volume', want ? 'mute' : 'unmute'));
          if (!ok) mute.checked = !want;
        });
        box.append(rv.row, rm.row);
        const sinks = state.sinks || [];
        if (sinks.length) {
          const cur = (sinks.find((s) => s.default) || sinks[0]).id;
          const sel = select(sinks.map((s) => [s.id, s.name]), cur);
          const r = row('Output', 'Where sound plays', sel);
          let prev = String(cur);
          sel.addEventListener('change', async () => {
            const ok = await commit([sel, sl, mute], r.msg, () => setting('sound_output', sel.value));
            if (!ok) { sel.value = prev; return; }
            prev = sel.value;
            try {
              const v = await os('volume', 'get');
              sl.value = Number(v.percent) || 0; num.textContent = `${sl.value}%`; mute.checked = !!v.muted;
            } catch {}
          });
          box.append(r.row);
        } else {
          box.append(emptyState('volume', 'No sound output found'));
        }
      }

      async function networkPage(box) {
        box.append(heading('Network'));
        const net = state.network || {};
        const card = el('div', 'st-net ' + (net.online ? 'ok' : 'bad'));
        const netIcon = el('span', 'st-net-icon');
        netIcon.append(iconEl(net.online ? 'wifi' : 'wifi-off', 22));
        const netText = el('div', 'st-net-text');
        netText.append(el('span', 'st-net-name', net.online ? (net.wifi || 'Connected') : 'Offline'),
          el('span', 'st-net-sub', net.online ? [net.interface, net.address].filter(Boolean).join(' · ') : 'Not connected to a network'));
        card.append(netIcon, netText);
        box.append(card);
        let wifi = null;
        try { wifi = await os('wifi', 'get'); } catch (e) { box.append(emptyState('wifi-off', "Wi-Fi can't be controlled here"), chip(errText(e), 'info', 'muted', 'st-block')); return; }
        const sw = toggle(wifi.wifi_enabled);
        sw.setAttribute('aria-label', 'Wi-Fi');
        const r = row('Wi-Fi', 'Turning it off can disconnect you', sw);
        const confirm = el('div', 'st-confirm');
        confirm.hidden = true;
        const yes = el('button', 'st-btn danger', 'Turn off');
        const no = el('button', 'st-btn', 'Cancel');
        yes.type = no.type = 'button';
        confirm.append(el('span', '', 'Turn Wi-Fi off? You may lose your connection.'), no, yes);
        confirm.prepend(iconEl('alert', 16));
        const set = async (on) => {
          confirm.hidden = true;
          const ok = await commit([sw, yes, no], r.msg, () => os('wifi', on ? 'on' : 'off', {}, !on));
          if (!ok) sw.checked = !on;
        };
        sw.addEventListener('change', () => {
          if (sw.checked) { set(true); return; }
          say(r.msg);
          confirm.hidden = false;
          yes.focus();
        });
        yes.addEventListener('click', () => set(false));
        no.addEventListener('click', () => { confirm.hidden = true; sw.checked = true; });
        box.append(r.row, confirm);
      }

      function inputPage(box) {
        box.append(heading('Keyboard & mouse'));
        const layouts = state.layouts || [];
        const lsel = select(layouts.map((l) => [l.id, l.name]), state.layout);
        const rl = row('Keyboard layout', undefined, lsel);
        let prevLayout = lsel.value;
        lsel.addEventListener('change', async () => {
          const ok = await commit([lsel], rl.msg, () => setting('keyboard', lsel.value));
          if (ok) prevLayout = lsel.value; else lsel.value = prevLayout;
        });

        const rate = slider(10, 60, 1, state.repeat_rate);
        rate.setAttribute('aria-label', 'Key repeat rate');
        const rateNum = el('span', 'st-value', `${state.repeat_rate}/s`);
        const rr = row('Key repeat', 'Characters per second when a key is held', rate, rateNum);
        rate.addEventListener('input', () => { rateNum.textContent = `${rate.value}/s`; });
        rate.addEventListener('change', () => commit([rate], rr.msg, () => setting('repeat_rate', Number(rate.value))));

        const flag = (op, label, hint, on) => {
          const sw = toggle(on);
          sw.setAttribute('aria-label', label);
          const r = row(label, hint, sw);
          sw.addEventListener('change', async () => {
            const want = sw.checked;
            const ok = await commit([sw], r.msg, () => setting(op, want));
            if (!ok) sw.checked = !want;
          });
          return r.row;
        };

        const speed = slider(-1, 1, 0.1, state.pointer_speed);
        speed.setAttribute('aria-label', 'Pointer speed');
        const speedNum = el('span', 'st-value', Number(state.pointer_speed).toFixed(1));
        const rs = row('Pointer speed', undefined, speed, speedNum);
        speed.addEventListener('input', () => { speedNum.textContent = Number(speed.value).toFixed(1); });
        speed.addEventListener('change', () => commit([speed], rs.msg, () => setting('pointer_speed', Number(speed.value))));

        box.append(rl.row, rr.row, rs.row,
          flag('tap', 'Tap to click', 'Touchpad', state.tap),
          flag('natural_scroll', 'Natural scrolling', 'Touchpad: the content follows your fingers', state.natural_scroll));
      }

      function notificationsPage(box) {
        box.append(heading('Notifications'));
        const sw = toggle(state.dnd);
        sw.setAttribute('aria-label', 'Do Not Disturb');
        const r = row('Do Not Disturb', 'Hide pop-up notifications until you turn this off', sw);
        sw.addEventListener('change', async () => {
          const want = sw.checked;
          const ok = await commit([sw], r.msg, () => setting('dnd', want));
          if (!ok) sw.checked = !want;
        });
        box.append(r.row);
      }

      function automationsPage(box) {
        box.append(heading('Automations', 'Things OSAIMA does on a schedule or when something happens. Ask the assistant to make one, e.g. "keep brightness at 40% on weekdays from 9 pm to 6 am".'));
        const list0 = skeleton(3);
        const list = el('div', 'st-auto-list');
        list.append(list0);
        box.append(list);
        const load = async () => {
          let d;
          try { d = await services.invoke('automations', {}); } catch (e) { list.replaceChildren(emptyState('alert-circle', errText(e))); return; }
          list.replaceChildren();
          for (const p of d.pending || []) {
            const stop = el('button', 'st-btn primary', 'Cancel');
            stop.type = 'button';
            const r = row('About to run', `In ${p.runs_in} seconds`, stop);
            stop.addEventListener('click', () => commit([stop], r.msg, () => services.invoke('automation_cancel', {})).then(load));
            list.append(r.row);
          }
          const rules = d.automations || [];
          if (!rules.length && !(d.pending || []).length) list.append(emptyState('zap', 'No automations yet · ask the assistant'));
          for (const a of rules) {
            const del = el('button', 'st-btn', 'Remove');
            del.type = 'button';
            const state = a.active ? 'On now' : a.enabled === false ? 'Finished' : 'Waiting';
            const r = row(a.summary || a.id, state, del);
            del.addEventListener('click', () => commit([del], r.msg, () => services.invoke('automation_remove', { id: a.id })).then(load));
            list.append(r.row);
          }
        };
        return load();
      }

      function lockPage(box) {
        box.append(heading('Screen lock'));
        const choices = [[0, 'Never'], [1, '1 minute'], [2, '2 minutes'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour']];
        const cur = Number(state.lock_minutes);
        if (!choices.some(([m]) => m === cur)) choices.push([cur, `${cur} minutes`]);
        choices.sort((a, b) => (a[0] || Infinity) - (b[0] || Infinity));
        const sel = select(choices, cur);
        const r = row('Lock after', 'How long the computer is idle before it locks', sel);
        let prev = sel.value;
        sel.addEventListener('change', async () => {
          const ok = await commit([sel], r.msg, () => setting('lock_minutes', Number(sel.value)));
          if (ok) prev = sel.value; else sel.value = prev;
        });
        const lockBtn = withIcon(el('button', 'st-btn'), 'lock', 'Lock now');
        lockBtn.type = 'button';
        const rn = row('Lock the screen', 'You will need your password to come back', lockBtn);
        lockBtn.addEventListener('click', () => commit([lockBtn], rn.msg, () => os('lock_screen', 'lock')).then(() => say(rn.msg)));
        box.append(r.row, rn.row);
      }

      function defaultsPage(box) {
        box.append(heading('Default apps', 'Which app opens each kind of file.'));
        const names = { browser: 'Web browser', files: 'Folders', pdf: 'PDF documents', images: 'Pictures', video: 'Video and music', text: 'Text files' };
        for (const d of state.default_apps || []) {
          // the same app can be listed under two desktop entries: show it once
          const seen = new Set();
          const opts = [...d.options].sort((a, b) => (b.id === d.current) - (a.id === d.current))
            .filter((o) => (seen.has(o.name) ? false : (seen.add(o.name), true)));
          const match = d.options.find((o) => o.id === d.current);
          const chosen = match ? opts.find((o) => o.name === match.name) : null;
          const sel = select(opts.map((o) => [o.id, o.name]), chosen ? chosen.id : '');
          if (!chosen) {
            const none = el('option', '', d.current ? 'Another app' : 'Not set');
            none.value = '';
            sel.prepend(none);
            sel.value = '';
          }
          const r = row(names[d.kind] || d.kind, undefined, sel);
          let prev = sel.value;
          sel.addEventListener('change', async () => {
            if (!sel.value) { sel.value = prev; return; }
            const ok = await commit([sel], r.msg, () => setting('default_app', sel.value, { kind: d.kind }));
            if (ok) prev = sel.value; else sel.value = prev;
          });
          box.append(r.row);
        }
      }

      function timePage(box) {
        box.append(heading('Date & time'));
        const input = el('input', 'st-text');
        input.type = 'text';
        input.value = state.timezone || '';
        input.placeholder = 'Asia/Kolkata';
        input.setAttribute('aria-label', 'Time zone');
        input.spellcheck = false;
        input.setAttribute('list', 'st-zones');
        const dl = el('datalist');
        dl.id = 'st-zones';
        try { for (const z of Intl.supportedValuesOf('timeZone')) { const o = el('option'); o.value = z; dl.append(o); } } catch {}
        const apply = el('button', 'st-btn', 'Change');
        apply.type = 'button';
        const r = row('Time zone', 'Region/City, for example Asia/Kolkata', input, apply, dl);
        const now = el('div', 'st-now');
        const tick = () => {
          const d = new Date();
          now.replaceChildren(el('span', 'st-now-time', d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
            el('span', 'st-now-date', d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })));
        };
        tick();
        const t = setInterval(() => { if (!now.isConnected) clearInterval(t); else tick(); }, 15000);
        let prev = input.value;
        const go = async () => {
          const zone = input.value.trim();
          if (!zone) { say(r.msg, 'err', 'Type a time zone, like Asia/Kolkata.'); return; }
          const ok = await commit([input, apply], r.msg, () => setting('timezone', zone, {}, true));
          if (ok) { prev = zone; tick(); } else input.value = prev;
        };
        apply.addEventListener('click', go);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
        box.append(now, r.row);
      }

      // ── shared bits for the system pages ──
      const fmtBytes = (n) => {
        if (n == null || !Number.isFinite(n)) return '–';
        const u = ['B', 'KB', 'MB', 'GB', 'TB'];
        let i = 0;
        while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
        return (i === 0 || n >= 100 ? Math.round(n) : n.toFixed(1)) + ' ' + u[i];
      };
      const fmtUptime = (s) => {
        if (s == null) return '–';
        const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
        return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
      };
      const isNeedsApproval = (e) => /needs approval/i.test(errText(e));
      const openApp = (app) => services.invoke('os_action', { action: 'app', op: 'launch', app, approved: false });
      /** A usage bar: fill is a share 0-100, tone warns when nearly full. */
      const usageBar = (share, label, low = false) => {
        const b = el('div', 'st-bar');
        b.setAttribute('role', 'img');
        b.setAttribute('aria-label', label);
        const f = el('div', 'st-bar-fill');
        f.style.width = Math.max(0, Math.min(100, share)) + '%';
        if (low) { if (share <= 15) f.classList.add('bad'); else if (share <= 30) f.classList.add('warn'); }
        else if (share >= 90) f.classList.add('bad'); else if (share >= 75) f.classList.add('warn');
        b.append(f);
        return b;
      };
      /**
       * Runs an os_action that may need the user's approval. Tries it unapproved
       * (the daemon decides); if it says "needs approval", shows an inline confirm
       * in `holder` and runs it again approved when the user agrees. A second
       * click while one is in flight does nothing.
       */
      const withApproval = (btn, holder, msg, question, confirmLabel, call, after) => {
        let busy = false;
        const run = async (approved) => {
          if (busy) return;
          busy = true;
          btn.disabled = true;
          say(msg, 'busy', 'Working…');
          try {
            const r = await call(approved);
            say(msg, 'ok', 'Done');
            holder.hidden = true;
            if (after) await after(r);
          } catch (e) {
            if (!approved && isNeedsApproval(e)) {
              say(msg);
              showConfirm(holder, question, confirmLabel, () => run(true), btn);
            } else {
              holder.hidden = true;
              say(msg, 'err', errText(e));
            }
          }
          busy = false;
          btn.disabled = false;
        };
        btn.addEventListener('click', () => run(false));
      };
      const showConfirm = (holder, question, confirmLabel, onYes, returnFocus) => {
        const yes = el('button', 'st-btn danger', confirmLabel);
        const no = el('button', 'st-btn', 'Cancel');
        yes.type = no.type = 'button';
        holder.replaceChildren(iconEl('alert', 16), el('span', 'st-confirm-text', question), no, yes);
        holder.hidden = false;
        no.addEventListener('click', () => { holder.hidden = true; if (returnFocus) returnFocus.focus(); });
        yes.addEventListener('click', () => { yes.disabled = no.disabled = true; onYes(); });
        yes.focus();
      };
      const factRow = (label, value) => {
        const r = el('div', 'st-fact');
        r.append(el('span', 'st-fact-k', label));
        const v = el('span', 'st-fact-v');
        if (value instanceof Node) v.append(value); else v.textContent = value;
        r.append(v);
        return r;
      };

      function aboutPage(box) {
        box.append(heading('About this computer'));
        const body = el('div', 'st-card-block');
        body.append(skeleton(5));
        box.append(body);
        (async () => {
          let a;
          try { a = await os('settings', 'about'); } catch (e) { body.replaceChildren(emptyState('alert-circle', "Can't read this computer's details: " + errText(e))); return; }
          if (!box.isConnected) return;
          const gpuText = (a.gpus || []).length
            ? a.gpus.map((g) => (g.name || 'Graphics') + (g.vram_mb ? ` (${fmtBytes(g.vram_mb * 1048576)})` : '')).join('; ')
            : 'No graphics card detected';
          const d = a.disk || {};
          const lines = [
            ['Operating system', [a.os_name, a.os_version && !String(a.os_name).includes(a.os_version) ? a.os_version : null].filter(Boolean).join(' · ')],
            ['Computer name', a.hostname || '–'],
            ['Kernel', a.kernel || '–'],
            ['Processor', a.cpu_model ? `${a.cpu_model} · ${a.cpu_cores} core${a.cpu_cores === 1 ? '' : 's'}` : `${a.cpu_cores} core${a.cpu_cores === 1 ? '' : 's'}`],
            ['Memory', a.ram_total ? `${fmtBytes(a.ram_total)} (${fmtBytes(a.ram_available)} free now)` : '–'],
            ['Graphics', gpuText],
            ['Storage', d.error ? d.error : `${fmtBytes(d.total)} total · ${fmtBytes(d.free)} free`],
            ['Uptime', fmtUptime(a.uptime_s)],
            ['OSAIMA version', a.osaima_version || '–'],
          ];
          const list = el('div', 'st-facts');
          for (const [k, v] of lines) list.append(factRow(k, v));
          const copy = withIcon(el('button', 'st-btn'), 'copy', 'Copy details');
          copy.type = 'button';
          const msg = el('span', 'st-inline');
          msg.setAttribute('role', 'status');
          copy.addEventListener('click', async () => {
            const text = lines.map(([k, v]) => `${k}: ${v}`).join('\n');
            let ok = false;
            try { await navigator.clipboard.writeText(text); ok = true; } catch {
              const t = el('textarea');
              t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
              document.body.append(t); t.select();
              try { ok = document.execCommand('copy'); } catch {}
              t.remove();
            }
            say(msg, ok ? 'ok' : 'err', ok ? 'Copied' : "Couldn't copy");
          });
          const foot = el('div', 'st-save-row');
          foot.append(msg, copy);
          body.replaceChildren(list, foot);
        })();
      }

      function storagePage(box) {
        box.append(heading('Storage'));
        const body = el('div', 'st-card-block');
        body.append(skeleton(4));
        box.append(body);
        const render = async () => {
          let s;
          try { s = await os('settings', 'storage'); } catch (e) { body.replaceChildren(emptyState('alert-circle', "Can't read the storage: " + errText(e))); return; }
          if (!box.isConnected) return;
          const d = s.disk || {};
          const top = el('div', 'st-disk');
          if (d.error) {
            top.append(chip(d.error, 'alert-circle', 'bad'));
          } else {
            const share = d.total ? (d.used / d.total) * 100 : 0;
            const head = el('div', 'st-disk-head');
            head.append(el('span', 'st-disk-big', `${fmtBytes(d.free)} free`), el('span', 'st-disk-sub', `${fmtBytes(d.used)} used of ${fmtBytes(d.total)}`));
            top.append(head, usageBar(share, `${Math.round(share)}% of the disk is used`));
          }
          const out = [top];
          const item = (name, hint, bytes, btn) => {
            const r = row(name, hint, el('span', 'st-value st-size', fmtBytes(bytes)), ...(btn ? [btn] : []));
            return r;
          };
          out.push(item('Downloads', 'Everything in your Downloads folder. Nothing here is deleted by Settings.', s.downloads).row);
          const trashBtn = withIcon(el('button', 'st-btn'), 'trash', s.trash > 0 ? 'Empty Trash' : 'Trash is empty');
          trashBtn.type = 'button';
          trashBtn.disabled = !(s.trash > 0);
          const rt = item('Trash', 'Files you deleted. Emptying it removes them for good.', s.trash, trashBtn);
          const trashConfirm = el('div', 'st-confirm'); trashConfirm.hidden = true;
          withApproval(trashBtn, trashConfirm, rt.msg, 'Empty the Trash? These files will be deleted for good.', 'Empty Trash',
            (ok) => os('settings', 'empty_trash', {}, ok), async () => { await render(); });
          out.push(rt.row, trashConfirm);
          const cacheBtn = withIcon(el('button', 'st-btn'), 'trash', s.cache > 0 ? 'Clear app caches' : 'Nothing to clear');
          cacheBtn.type = 'button';
          cacheBtn.disabled = !(s.cache > 0);
          const rc = item('App caches', 'Temporary files apps keep in ~/.cache so they start faster. They are rebuilt when needed, but apps may be slower the first time afterwards.', s.cache, cacheBtn);
          const cacheConfirm = el('div', 'st-confirm'); cacheConfirm.hidden = true;
          withApproval(cacheBtn, cacheConfirm, rc.msg, 'Clear all app caches in ~/.cache? Apps may start slower once.', 'Clear caches',
            (ok) => os('settings', 'clear_cache', {}, ok), async () => { await render(); });
          out.push(rc.row, cacheConfirm);
          body.replaceChildren(...out);
        };
        render();
      }

      function appsPage(box) {
        box.append(heading('Apps', 'Apps installed from Flathub for your account only. Each runs in its own sandbox and can be removed any time. Installing or removing asks you first.'));
        box.append(el('h3', 'st-h', 'Installed'));
        const listBox = el('div', 'st-applist');
        listBox.append(skeleton(3));
        box.append(listBox);
        box.append(el('h3', 'st-h', 'Get more apps'));
        const input = el('input', 'st-text st-grow');
        input.type = 'search';
        input.placeholder = 'Search Flathub, e.g. image editor';
        input.setAttribute('aria-label', 'Search for apps');
        input.spellcheck = false;
        const go = withIcon(el('button', 'st-btn primary'), 'search', 'Search');
        go.type = 'button';
        const bar = el('div', 'st-searchbar');
        bar.append(input, go);
        const results = el('div', 'st-applist');
        box.append(bar, results);
        let installed = new Set();
        const watching = new Set();
        const appRow = (a, actions) => {
          const r = el('div', 'st-app');
          const t = el('div', 'st-app-text');
          t.append(el('span', 'st-app-name', a.name || a.id), el('span', 'st-app-sub', a.summary || a.id));
          const msg = el('span', 'st-inline');
          msg.setAttribute('role', 'status');
          const ctl = el('div', 'st-row-ctl');
          ctl.append(...actions, msg);
          r.append(iconEl('box', 18, 'st-app-icon'), t, ctl);
          const wrap = el('div', 'st-app-wrap');
          const confirm = el('div', 'st-confirm'); confirm.hidden = true;
          wrap.append(r, confirm);
          return { wrap, msg, confirm };
        };
        const loadInstalled = async () => {
          let apps;
          try { apps = (await os('apps', 'list')).apps || []; } catch (e) {
            listBox.replaceChildren(emptyState('box', /isn't installed|No such file/i.test(errText(e)) ? 'App installs are not available on this system (Flatpak is missing).' : "Can't list your apps: " + errText(e)));
            go.disabled = input.disabled = /isn't installed|No such file/i.test(errText(e));
            return;
          }
          if (!box.isConnected) return;
          installed = new Set(apps.map((a) => a.id));
          if (!apps.length) { listBox.replaceChildren(emptyState('box', 'No apps installed from Flathub yet. Search below to add one.')); return; }
          listBox.replaceChildren(...apps.map((a) => {
            const open = withIcon(el('button', 'st-btn'), 'external', 'Open');
            const rm = withIcon(el('button', 'st-btn'), 'trash', 'Remove');
            open.type = rm.type = 'button';
            const x = appRow({ ...a, summary: a.version ? `${a.id} · ${a.version}` : a.id }, [open, rm]);
            open.addEventListener('click', async () => {
              if (open.disabled) return;
              open.disabled = true;
              say(x.msg, 'busy', 'Opening…');
              try { await os('apps', 'open', { app: a.id }); say(x.msg, 'ok', 'Opened'); } catch (e) { say(x.msg, 'err', errText(e)); }
              open.disabled = false;
            });
            withApproval(rm, x.confirm, x.msg, `Remove ${a.name || a.id}? Its own data stays until you delete it.`, 'Remove',
              (ok) => os('apps', 'remove', { app: a.id }, ok), loadInstalled);
            return x.wrap;
          }));
        };
        const search = async () => {
          const q = input.value.trim();
          if (!q || go.disabled) return;
          go.disabled = true;
          results.replaceChildren(skeleton(3), el('p', 'st-app-sub st-searching', 'Searching Flathub. The first search can take up to a minute.'));
          let apps;
          try { apps = (await os('apps', 'search', { value: q })).apps || []; } catch (e) {
            results.replaceChildren(emptyState('wifi-off', /isn't installed/i.test(errText(e)) ? 'App installs are not available on this system (Flatpak is missing).' : "Can't reach Flathub: " + errText(e) + ' Check your internet connection.'));
            go.disabled = false;
            return;
          }
          go.disabled = false;
          if (!box.isConnected) return;
          apps = apps.filter((a, i) => apps.findIndex((x) => x.id === a.id) === i);
          if (!apps.length) { results.replaceChildren(emptyState('search', `No apps found for "${q}".`)); return; }
          results.replaceChildren(...apps.map((a) => {
            const has = installed.has(a.id);
            const btn = withIcon(el('button', 'st-btn' + (has ? '' : ' primary')), has ? 'check' : 'plus', has ? 'Installed' : 'Install');
            btn.type = 'button';
            btn.disabled = has;
            const x = appRow(a, [btn]);
            withApproval(btn, x.confirm, x.msg, `Install ${a.name || a.id} from Flathub? It can be large and downloads in the background.`, 'Install',
              (ok) => os('apps', 'install', { app: a.id }, ok), async (r) => {
                if (r && r.already) { btn.replaceChildren(iconEl('check', 16), el('span', null, 'Installed')); btn.disabled = true; await loadInstalled(); return; }
                btn.replaceChildren(iconEl('loader', 16), el('span', null, 'Installing…'));
                btn.disabled = true;
                say(x.msg, 'ok', 'Downloading in the background');
                // refresh the installed list when it shows up (a notification also arrives)
                if (watching.has(a.id)) return;
                watching.add(a.id);
                let tries = 0;
                const t = setInterval(async () => {
                  if (!box.isConnected || ++tries > 60) { clearInterval(t); watching.delete(a.id); return; }
                  try {
                    const now = (await os('apps', 'list')).apps || [];
                    if (now.some((n) => n.id === a.id)) {
                      clearInterval(t); watching.delete(a.id);
                      btn.replaceChildren(iconEl('check', 16), el('span', null, 'Installed'));
                      say(x.msg);
                      await loadInstalled();
                    }
                  } catch {}
                }, 6000);
              });
            // the generic handler re-enables the button after the call; keep it off for installs in progress
            return x.wrap;
          }));
        };
        go.addEventListener('click', search);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
        loadInstalled();
      }

      function powerPage(box) {
        box.append(heading('Power & battery'));
        const card = el('div', 'st-net');
        box.append(card);
        const paint = async () => {
          let p;
          try { p = await os('settings', 'power'); } catch (e) { card.replaceChildren(chip("Can't read the battery: " + errText(e), 'alert-circle', 'bad')); return; }
          if (!card.isConnected) return;
          const b = p.battery || {};
          const ic = el('div', 'st-net-icon');
          ic.append(iconEl('plug', 22));
          const text = el('div', 'st-net-text');
          if (b.present) {
            const state = /full/i.test(b.status || '') ? 'Fully charged' : b.discharging ? 'On battery' : 'Charging';
            text.append(el('span', 'st-net-name', `${Math.round(b.percent)}% · ${state}`),
              usageBar(Number(b.percent) || 0, `Battery ${Math.round(b.percent)}%`, true));
            card.classList.toggle('bad', Number(b.percent) <= 15 && b.discharging);
          } else {
            text.append(el('span', 'st-net-name', 'No battery'), el('span', 'st-net-sub', 'This looks like a desktop or a virtual machine, so it runs on mains power.'));
            card.classList.remove('bad');
          }
          card.replaceChildren(ic, text);
        };
        paint();
        const timer = setInterval(() => { if (!card.isConnected) clearInterval(timer); else paint(); }, 20000);

        const choices = [[0, 'Never'], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [120, '2 hours']];
        const cur = Number(state.suspend_minutes) || 0;
        if (!choices.some(([m]) => m === cur)) choices.push([cur, `${cur} minutes`]);
        choices.sort((a, b) => (a[0] || Infinity) - (b[0] || Infinity));
        const sel = select(choices, cur);
        const r = row('Suspend after idle', 'Puts the computer to sleep after this long without use. The screen locks first if Screen lock is set shorter. Never = it only sleeps when you ask.', sel);
        let prev = sel.value;
        sel.addEventListener('change', async () => {
          const ok = await commit([sel], r.msg, () => setting('suspend_minutes', Number(sel.value)));
          if (ok) prev = sel.value; else sel.value = prev;
        });
        box.append(r.row, el('h3', 'st-h', 'Power buttons'));

        const confirmHolder = el('div', 'st-confirm st-typed');
        confirmHolder.hidden = true;
        const mk = (label, ic, op, verb) => {
          const b = withIcon(el('button', 'st-btn'), ic, label);
          b.type = 'button';
          let busy = false;
          b.addEventListener('click', async () => {
            if (busy) return;
            busy = true;
            b.disabled = true;
            say(pm.msg);
            try {
              // the daemon decides: unapproved, it refuses and tells us the phrase to type
              await services.invoke('os_action', { action: 'power', op, approved: false });
            } catch (e) {
              const phrase = (errText(e).match(/typed phrase '([^']+)'/) || [])[1];
              if (/needs approval/i.test(errText(e)) && phrase) {
                const input = el('input', 'st-text');
                input.type = 'text';
                input.placeholder = phrase;
                input.setAttribute('aria-label', `Type "${phrase}" to confirm`);
                input.autocomplete = 'off';
                input.spellcheck = false;
                const yes = el('button', 'st-btn danger', label);
                const no = el('button', 'st-btn', 'Cancel');
                yes.type = no.type = 'button';
                yes.disabled = true;
                input.addEventListener('input', () => { yes.disabled = input.value.trim().toLowerCase() !== phrase.toLowerCase(); });
                const finish = () => { confirmHolder.hidden = true; busy = false; b.disabled = false; b.focus(); };
                no.addEventListener('click', finish);
                input.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') finish(); if (ev.key === 'Enter' && !yes.disabled) yes.click(); });
                yes.addEventListener('click', async () => {
                  yes.disabled = no.disabled = input.disabled = true;
                  try {
                    await services.invoke('os_action', { action: 'power', op, approved: true, typed: input.value.trim() });
                    say(pm.msg, 'ok', verb);
                  } catch (err) { say(pm.msg, 'err', errText(err)); }
                  finish();
                });
                confirmHolder.replaceChildren(iconEl('alert', 16), el('span', 'st-confirm-text', `Type "${phrase}" to ${label.toLowerCase()}.`), input, no, yes);
                confirmHolder.hidden = false;
                input.focus();
                return;
              }
              say(pm.msg, 'err', errText(e));
            }
            busy = false;
            b.disabled = false;
          });
          return b;
        };
        const pm = row('This computer', 'Each one asks you to type a confirmation phrase first, so it can never happen by accident. Save your work before you restart or shut down.',
          mk('Suspend', 'clock', 'suspend', 'Suspending…'), mk('Restart', 'refresh', 'reboot', 'Restarting…'), mk('Shut down', 'power', 'shutdown', 'Shutting down…'));
        pm.row.classList.add('st-row-wrap');
        box.append(pm.row, confirmHolder);
      }

      function privacyPage(box) {
        box.append(heading('Privacy & data'));
        const stored = el('div', 'st-card-block st-note');
        stored.append(el('h3', 'st-note-title', 'Where your data lives'));
        const ul = el('ul', 'st-notelist');
        for (const t of [
          'What you ask, your preferences and your habits are kept on this computer only, in ~/.local/share/osaima/behavior.db.',
          'Your settings are in ~/.config/osaima/. Your Gemini key, if you added one, is stored there too and never leaves this computer except to Google.',
          'Every action OSAIMA takes is written to a local, tamper-evident log you can read in History.',
          'Nothing is uploaded to an OSAIMA server: there isn\'t one. The only thing that leaves is the text of a request when AI mode is Fast (it goes to Google Gemini); in Private mode nothing leaves.',
        ]) ul.append(el('li', null, t));
        stored.append(ul);
        box.append(stored);

        box.append(el('h3', 'st-h', 'What OSAIMA learned about you'));
        const learned = el('div', 'st-chips');
        learned.append(skeleton(1));
        box.append(learned);
        const forget = withIcon(el('button', 'st-btn danger'), 'trash', 'Forget what OSAIMA learned about me');
        forget.type = 'button';
        const r = row('Forget', 'Deletes your saved preferences, request history, app habits and detected patterns, and resets the suggestions. Routines you saved by name are kept. This cannot be undone.', forget);
        const confirm = el('div', 'st-confirm'); confirm.hidden = true;
        const countText = (c) => {
          const parts = [[c.preferences, 'preference'], [c.requests, 'past request'], [c.apps, 'app habit'], [c.patterns, 'pattern']];
          return parts.map(([n, w]) => chip(`${n} ${w}${n === 1 ? '' : 's'}`, null, n ? 'info' : 'muted'));
        };
        const load = async () => {
          try {
            const c = await services.invoke('privacy');
            learned.replaceChildren(...countText(c));
            forget.disabled = !(c.preferences || c.requests || c.apps || c.patterns);
          } catch (e) { learned.replaceChildren(chip("Can't read what was learned: " + errText(e), 'alert-circle', 'bad')); forget.disabled = true; }
        };
        let busy = false;
        forget.addEventListener('click', () => {
          if (busy) return;
          showConfirm(confirm, 'Forget everything OSAIMA learned about you? This cannot be undone.', 'Forget it all', async () => {
            if (busy) return;
            busy = true;
            forget.disabled = true;
            say(r.msg, 'busy', 'Forgetting…');
            try { await services.invoke('forget_learned'); confirm.hidden = true; say(r.msg, 'ok', 'Forgotten'); } catch (e) { confirm.hidden = true; say(r.msg, 'err', errText(e)); }
            busy = false;
            await load();
          }, forget);
        });
        box.append(r.row, confirm);
        load();

        box.append(el('h3', 'st-h', 'See for yourself'));
        const links = el('div', 'st-links');
        for (const [app, label, ic] of [['history', 'History', 'history'], ['security', 'Security Center', 'shield']]) {
          const b = withIcon(el('button', 'st-btn'), ic, label);
          b.type = 'button';
          const msg = el('span', 'st-inline');
          msg.setAttribute('role', 'status');
          b.addEventListener('click', async () => {
            if (b.disabled) return;
            b.disabled = true;
            try { await openApp(app); } catch (e) { say(msg, 'err', errText(e)); }
            b.disabled = false;
          });
          links.append(b, msg);
        }
        box.append(links);
      }

      function accessibilityPage(box) {
        box.append(heading('Accessibility'));
        const scale = Number(state.outputs?.[0]?.scale) || (Number(state.text_size) || 100) / 100;
        const choices = [[100, 'Normal'], [125, 'Large'], [150, 'Larger'], [200, 'Largest']];
        const nearest = choices.reduce((a, c) => (Math.abs(c[0] - scale * 100) < Math.abs(a[0] - scale * 100) ? c : a))[0];
        const sel = select(choices.map(([v, l]) => [v, `${l} (${v}%)`]), nearest);
        const r = row('Text size', 'Makes everything on screen larger, text included, in every app. Applies at once and is kept when you restart.', sel);
        let prev = sel.value;
        sel.addEventListener('change', async () => {
          const ok = await commit([sel], r.msg, () => setting('text_size', Number(sel.value)));
          if (ok) prev = sel.value; else sel.value = prev;
        });
        const flag = (op, label, hint, on) => {
          const sw = toggle(on);
          sw.setAttribute('aria-label', label);
          const rr = row(label, hint, sw);
          sw.addEventListener('change', async () => {
            const want = sw.checked;
            const ok = await commit([sw], rr.msg, () => setting(op, want));
            if (!ok) sw.checked = !want;
          });
          return rr.row;
        };
        box.append(r.row,
          flag('reduce_motion', 'Reduce motion', 'Turns off animations in apps. It takes effect in apps you open from now on.', state.reduce_motion),
          flag('big_cursor', 'Larger mouse pointer', 'Makes the pointer bigger so it is easier to follow.', state.big_cursor));
      }

      const PAGES = [
        ['ai', 'AI', aiPage, false, 'sparkles'],
        ['appearance', 'Appearance', appearancePage, true, 'image'],
        ['display', 'Display', displayPage, true, 'monitor'],
        ['sound', 'Sound', soundPage, true, 'volume'],
        ['network', 'Network', networkPage, true, 'wifi'],
        ['input', 'Keyboard & mouse', inputPage, true, 'keyboard'],
        ['notifications', 'Notifications', notificationsPage, true, 'bell'],
        ['lock', 'Screen lock', lockPage, true, 'lock'],
        ['automations', 'Automations', automationsPage, false, 'zap'],
        ['defaults', 'Default apps', defaultsPage, true, 'grid'],
        ['time', 'Date & time', timePage, true, 'clock'],
        ['storage', 'Storage', storagePage, false, 'disk'],
        ['apps', 'Apps', appsPage, false, 'box'],
        ['power', 'Power & battery', powerPage, true, 'plug'],
        ['access', 'Accessibility', accessibilityPage, true, 'eye'],
        ['privacy', 'Privacy & data', privacyPage, false, 'shield'],
        ['about', 'About', aboutPage, false, 'info'],
      ];
      const navButtons = new Map();
      let shownToken = 0;
      async function show(id) {
        const [, , render, needsState] = PAGES.find((p) => p[0] === id);
        const mine = ++shownToken;
        navButtons.forEach((b, k) => { b.classList.toggle('on', k === id); b.setAttribute('aria-current', k === id ? 'page' : 'false'); });
        const box = el('div', 'st-box');
        page.replaceChildren(box);
        if (needsState) {
          box.append(skeleton(4, 'st-skel'));
          try { await loadState(); } catch (e) {
            if (mine !== shownToken) return;
            box.replaceChildren(emptyState('alert-circle', "Can't read the system settings: " + errText(e)));
            return;
          }
          if (mine !== shownToken) return;
          box.replaceChildren();
        }
        await render(box);
        page.scrollTop = 0;
        root.scrollTop = 0;
      }
      for (const [id, label, , , ic] of PAGES) {
        const b = withIcon(el('button', 'st-nav-item'), ic, label);
        b.type = 'button';
        b.addEventListener('click', () => show(id));
        navButtons.set(id, b);
        nav.append(b);
      }
      // another window can ask for a page ("now the display page")
      const wanted = () => { try { const pg = localStorage.getItem('osaima-settings-page'); if (pg) { localStorage.removeItem('osaima-settings-page'); return PAGES.some((x) => x[0] === pg) ? pg : null; } } catch {} return null; };
      show(wanted() || 'ai');
      window.addEventListener('storage', (e) => { if (e.key === 'osaima-settings-page' && e.newValue) { const pg = wanted(); if (pg) show(pg); } });
    },
  };
}
