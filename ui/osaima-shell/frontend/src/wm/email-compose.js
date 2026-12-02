// ── Email Compose (mailto handoff) ───────────────────────────────────────────
// A self-contained OSAIMA app window for drafting an email with To / Cc / Bcc,
// a sender chosen from the user's registered addresses, and an AI-written body.
// "Send" hands off to the user's real mail client via a mailto: URL — OSAIMA
// never stores credentials or sends mail itself.
//
// Triggered by the `send_email` intent (see dispatchIntent in apps.js): the draft
// is stashed in localStorage under DRAFT_KEY, then `w.spawn('compose')` opens this.

const DRAFT_KEY = 'osaima-email-draft';
const ACCOUNTS_KEY = 'osaima-email-accounts';

// Registered sender addresses. Seeded once; the user can add more in the UI.
function loadAccounts() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || 'null');
    if (Array.isArray(raw) && raw.length) return raw;
  } catch {}
  return []; // empty until the user adds one
}
function saveAccounts(list) {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); } catch {}
}

function loadDraft() {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') || {}; } catch { return {}; }
}

// Gmail's compose page, prefilled. `authuser` picks the signed-in account that
// matches the chosen sender. Opened through the daemon's audited browser action.
function buildGmail({ from, to, cc, bcc, subject, body }) {
  const q = new URLSearchParams({ view: 'cm', fs: '1' });
  if (from) q.set('authuser', from);
  if (to) q.set('to', to);
  if (cc) q.set('cc', cc);
  if (bcc) q.set('bcc', bcc);
  if (subject) q.set('su', subject);
  if (body) q.set('body', body);
  return 'https://mail.google.com/mail/?' + q.toString();
}

async function openUrl(url, services) {
  const invoke = window.__TAURI__?.core?.invoke || window.__TAURI__?.invoke || services?.invoke;
  try {
    if (invoke) { await invoke('os_action', { request: { action: 'browser', op: 'open', url, approved: false, typed: '' } }); return true; }
  } catch {}
  try { window.open(url, '_blank'); return true; } catch {}
  return false;
}

export function makeCompose(services) {
  return {
    id: 'compose',
    title: 'Compose Email',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16v16H4z"/><polyline points="4 6 12 13 20 6"/></svg>',
    width: 560, height: 560,
    async mount(root, ctx) {
      root.classList.add('app-compose');
      let draft = loadDraft();
      try {
        const d = await services.invoke('draft', {});
        if (d && (d.body || d.subject || d.to)) draft = d;
      } catch {}
      let accounts = loadAccounts();

      const field = (labelText, node) => {
        const row = document.createElement('label');
        row.className = 'compose-row';
        const lab = document.createElement('span');
        lab.className = 'compose-label';
        lab.textContent = labelText;
        row.append(lab, node);
        return row;
      };
      const input = (val, ph) => {
        const i = document.createElement('input');
        i.type = 'text'; i.className = 'compose-input';
        i.value = val || ''; i.placeholder = ph || '';
        return i;
      };

      // ── From: a normal field that remembers your addresses (never a blocking dialog) ──
      const fromSel = document.createElement('input');
      fromSel.type = 'email'; fromSel.className = 'compose-input compose-from';
      fromSel.placeholder = 'you@example.com';
      fromSel.value = accounts[0] || '';
      const known = document.createElement('datalist');
      known.id = 'osaima-from-list';
      accounts.forEach((a) => { const o = document.createElement('option'); o.value = a; known.append(o); });
      fromSel.setAttribute('list', known.id);
      root.append(known);
      const toI = input(draft.to, 'recipient@example.com');
      const ccI = input(draft.cc, 'cc@example.com (optional)');
      const bccI = input(draft.bcc, 'bcc@example.com (optional)');
      const subjI = input(draft.subject, 'Subject');
      const bodyT = document.createElement('textarea');
      bodyT.className = 'compose-body';
      bodyT.value = draft.body || '';
      bodyT.placeholder = 'Write your message… (the AI draft appears here — edit freely)';

      const form = document.createElement('div');
      form.className = 'compose-form';
      form.append(
        field('From', fromSel),
        field('To', toI),
        field('Cc', ccI),
        field('Bcc', bccI),
        field('Subject', subjI),
      );
      const bodyRow = document.createElement('div');
      bodyRow.className = 'compose-row compose-row-body';
      bodyRow.append(bodyT);
      form.append(bodyRow);

      // ── actions ──
      const actions = document.createElement('div');
      actions.className = 'compose-actions';
      const status = document.createElement('span');
      status.className = 'compose-status';
      const sendBtn = document.createElement('button');
      sendBtn.className = 'compose-send';
      sendBtn.textContent = 'Send';
      sendBtn.addEventListener('click', async () => {
        if (!toI.value.trim()) { status.textContent = 'Add a recipient first.'; toI.focus(); return; }
        const from = fromSel.value.trim();
        if (from && /\S+@\S+\.\S+/.test(from) && !accounts.includes(from)) { accounts = [from, ...accounts].slice(0, 5); saveAccounts(accounts); }
        const url = buildGmail({ from, to: toI.value.trim(), cc: ccI.value.trim(), bcc: bccI.value.trim(), subject: subjI.value.trim(), body: bodyT.value });
        status.textContent = 'Opening Gmail…';
        const ok = await openUrl(url, services);
        status.textContent = ok
          ? `Opened in Gmail${from ? ' as ' + from : ''}, filled in. Check it and press Send there.`
          : 'Could not open the browser. Copy the draft manually.';
        try { localStorage.removeItem(DRAFT_KEY); } catch {}
      });
      const cancelBtn = document.createElement('button');
      cancelBtn.className = 'compose-cancel';
      cancelBtn.textContent = 'Discard';
      cancelBtn.addEventListener('click', () => { try { localStorage.removeItem(DRAFT_KEY); } catch {}; ctx?.win && ctx.close && ctx.close(); });

      actions.append(status, cancelBtn, sendBtn);

      const wrap = document.createElement('div');
      wrap.className = 'compose-wrap';
      const note = document.createElement('div');
      note.className = 'compose-note';
      note.textContent = 'OSAIMA never stores your password or sends mail itself: Send opens Gmail in Firefox, filled in, and you press Send there.';
      wrap.append(form, actions, note);
      root.append(wrap);

      // focus the first empty required field
      (toI.value ? bodyT : toI).focus();
    },
  };
}
