/**
 * app-main.js — runs one OSAIMA app as its own desktop window.
 *
 * app.html?app=assistant (or notes, calendar, monitor, settings, ...) mounts
 * that single app full-window. The real window manager (sway) arranges these
 * windows next to ordinary Linux apps; window intents from the assistant go
 * to sway through the daemon (services.desktopMode).
 */
import { invoke } from './bridge.js';
import { registerApps } from './wm/apps.js';
import { makeSettings } from './wm/settings-app.js';
import { makeHistory } from './wm/history-app.js';
import { makeSecurity } from './wm/security-app.js';
import { makeOnboarding, onboardingDone, markOnboarded } from './wm/onboarding-app.js';
import { makeCompose } from './wm/email-compose.js';
import { makeLauncher } from './wm/launcher-app.js';
import { makeControl } from './wm/control-app.js';
import { WidgetManager } from './wm/widget-manager.js';
import { RagEngine, SEED_KNOWLEDGE } from './wm/rag.js';
import { BehaviorStore } from './wm/behavior.js';

// Low-power mode: with software rendering (VMs without 3D: llvmpipe, or no
// WebGL at all) every animated frame is drawn by the CPU, which kept the
// assistant at ~95% CPU while idle. Turn motion and blur off there.
try {
  const gl = document.createElement('canvas').getContext('webgl');
  const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
  if (!gl || /llvmpipe|softpipe|swiftshader|software/i.test(renderer)) document.documentElement.classList.add('low-power');
} catch { document.documentElement.classList.add('low-power'); }
// The reliable signal: ask the app host whether the session renders in software.
window.__TAURI__?.core?.invoke('software_rendering')
  .then((soft) => { if (soft) document.documentElement.classList.add('low-power'); })
  .catch(() => {});

// A page that fails to start shows why, instead of an empty window.
function showStartupError(msg) {
  if (document.querySelector('.app-startup-error')) return;
  const box = document.createElement('pre');
  box.className = 'app-startup-error';
  box.style.cssText = 'margin:16px;padding:12px;white-space:pre-wrap;color:#f3a39c;background:#2a1b22;border-radius:8px;font:12px monospace';
  box.textContent = 'This window could not start:\n' + msg;
  document.body.prepend(box);
}
window.addEventListener('error', (e) => showStartupError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => showStartupError(String(e.reason && (e.reason.stack || e.reason.message) || e.reason)));
import { icon, emptyState } from './wm/icons.js';

const appId = new URLSearchParams(location.search).get('app') || 'assistant';

// Toasts inside this window (system-wide notifications go through mako).
const toasts = document.getElementById('notifications');
function notify(message, kind = 'info') {
  const t = document.createElement('div');
  t.className = 'toast toast-' + kind;
  t.setAttribute('role', kind === 'err' ? 'alert' : 'status');
  t.innerHTML = icon(kind === 'err' ? 'alert-circle' : kind === 'ok' ? 'check-circle' : 'info', 18);
  t.append(document.createElement('span'));
  t.lastChild.textContent = message;
  toasts.append(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
}

const launch = (app) => invoke('os_action', { action: 'app', op: 'launch', app, approved: false })
  .catch((e) => notify(String(e.message || e), 'err'));

// Stands in for the in-page window manager the apps were written against:
// opening an app starts a real window instead.
const desktop = {
  windows: [],
  appRegistry: new Map(),
  workspaces: [],
  currentWs: 0,
  focusedId: null,
  config: { gaps: 0 },
  spawn: (id) => { launch(id); return null; },
  notify,
  focus() {}, close() {}, closeFocused() {}, minimize() {}, restore() {}, layout() {},
  getWindow: () => null,
  windowsOn: () => [],
  setLayout: (l) => invoke('os_action', { action: 'layout', op: l }).catch(() => {}),
  switchWorkspace: (i) => invoke('os_action', { action: 'workspace', op: 'switch', value: i + 1 }).catch(() => {}),
};

const rag = new RagEngine();
for (const doc of SEED_KNOWLEDGE) rag.ingest(doc);
rag.buildIndex();

const services = {
  invoke,
  rag,
  behavior: new BehaviorStore(),
  widgets: new WidgetManager({ invoke }),
  desktopMode: true,
  getConfigSource: () => '',
  setConfigSource() {},
  reloadConfig: async () => ({ ok: false, error: 'The window layout is set by the desktop session.' }),
  saveConfig: async () => ({ ok: false, error: 'The window layout is set by the desktop session.' }),
  resetConfig: async () => ({ ok: false }),
};

const apps = new Map();
registerApps({ registerApp: (a) => apps.set(a.id, a) }, services);
apps.set('settings', makeSettings(services));
apps.set('history', makeHistory(services));
apps.set('launcher', makeLauncher(services));
apps.set('control', makeControl(services));
apps.set('security', makeSecurity(services));
apps.set('onboarding', makeOnboarding(services));
apps.set('compose', makeCompose(services));
apps.set('config', apps.get('settings'));

const app = apps.get(appId) || apps.get('assistant');
document.title = `OSAIMA ${app.title}`;
document.documentElement.dataset.app = app.id;
const root = document.getElementById('app-root');
try {
  app.mount(root, { wm: desktop, win: { id: 1, setTitle: (t) => { document.title = `OSAIMA ${t}`; } } });
} catch (err) {
  root.replaceChildren(emptyState('alert-circle', `${app.title} couldn’t start: ${err.message}`));
}

// First start: the assistant opens Settings so the user picks Fast or Private.
// First start: the welcome tour (which also covers the Fast / Private choice).
if (app.id === 'assistant') {
  onboardingDone(invoke).then((done) => {
    let welcomed = false;
    try { welcomed = !!localStorage.getItem('osaima_welcomed'); } catch {}
    // shown once is enough: closing it with ✕ must not bring it back every login
    if (!done && !welcomed) { launch('onboarding'); markOnboarded(invoke); }
  });
}

// Copy, cut and paste in text fields. Under sway the webview's own Ctrl+C /
// Ctrl+V don't reach the Wayland clipboard, so they go through wl-clipboard
// (the clip_read / clip_write commands of the app host).
(() => {
  const tauri = window.__TAURI__ && window.__TAURI__.core;
  if (!tauri) return; // a plain browser handles its own clipboard
  const editable = (el) => el && (el.isContentEditable || (el.matches && el.matches('input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea')));
  const selected = (el) => (el.isContentEditable ? String(window.getSelection()) : el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0));
  const insert = (el, text) => {
    if (el.isContentEditable) { document.execCommand('insertText', false, text); return; }
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    el.setRangeText(text, a, b, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  window.addEventListener('keydown', async (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (!['c', 'x', 'v'].includes(key)) return;
    const el = document.activeElement;
    // copying plain page text (no field focused) still works
    if (!editable(el)) {
      if (key === 'c' && String(window.getSelection())) { e.preventDefault(); tauri.invoke('clip_write', { text: String(window.getSelection()) }).catch(() => {}); }
      return;
    }
    e.preventDefault();
    try {
      if (key === 'v') insert(el, await tauri.invoke('clip_read'));
      else {
        const text = selected(el);
        if (text) await tauri.invoke('clip_write', { text });
        if (key === 'x' && text) insert(el, '');
      }
    } catch (err) { console.warn('clipboard:', err); }
  }, true);
})();
