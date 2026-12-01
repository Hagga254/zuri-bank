'use strict';
/* Zuri Bank prototype. All data lives in this browser (localStorage).
   No real money moves. A production app needs a secure backend. */

const STORE = 'zuri-bank-demo-v1';
const $app = document.getElementById('app');
const S = { sel: null, confirm: false, user: null, tab: 'home', sub: 'menu', mode: 'in', msg: '', f: {}, reset: null, showPw: false };
let accounts = {};
let auditLog = [];
const ADMIN = 'admin@zuribank.com';
const LOGKEY = STORE + '-log';

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => Date.now() + Math.random();
const F = k => S.f[k] ?? '';
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const acc = () => accounts[S.user];
const D = () => acc().data;
const first = () => acc().name.split(' ')[0];
const digits4 = () => String(Math.floor(1000 + Math.random() * 9000));

async function hash(p) {
  if (window.crypto && crypto.subtle) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zuri:' + p));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  return 'x:' + btoa(p); // fallback for non-secure contexts
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(accounts)); localStorage.setItem(LOGKEY, JSON.stringify(auditLog)); } catch (e) {} }
function logAct(action, target, note = '') { auditLog.unshift({ t: Date.now(), by: S.user, action, target, note }); auditLog = auditLog.slice(0, 200); }
const isAdmin = () => acc() && acc().role === 'admin';
function say(m) { S.msg = m; render(); }
function done(m) { S.msg = m; save(); render(); }
function addTx(title, sub, amt, d = D()) { d.txs.unshift({ id: uid(), title, sub, amt }); d.txs = d.txs.slice(0, 20); }

/* ---------- data ---------- */
function seedData() {
  return {
    balance: 248640.5, paypal: '', ext: [],
    txs: [
      { id: 1, title: 'Naivas Supermarket', sub: 'Card 4821 · Today', amt: -3420 },
      { id: 2, title: 'Salary, Acme Ltd', sub: 'From Equity · Yesterday', amt: 120000 },
      { id: 3, title: 'Water bill', sub: 'Bills · Monday', amt: -1850 }
    ],
    cards: [
      { id: 1, last4: '4821', kind: 'Debit', virtual: false, frozen: false, nfc: true, limit: 150000, loaded: 0 },
      { id: 2, last4: '7733', kind: 'Virtual', virtual: true, frozen: false, nfc: false, limit: 50000, loaded: 0 }
    ],
    banks: bankList(['linked', 'linked', 'linked', 'idle', 'idle']),
    loans: [{ id: 1, name: 'Personal loan', balance: 3600, monthly: 300 }]
  };
}
function bankList(st) {
  const b = [['Equity Bank', '0392', 84210], ['KCB', '7714', 31055], ['Co-op Bank', '5520', 9800], ['Stanbic Bank', '1148', 42000], ['NCBA', '9061', 17500]];
  return b.map((x, i) => ({ id: i + 1, name: x[0], mask: x[1], bal: x[2], st: st[i] || 'idle' }));
}
function newData() {
  return { balance: 0, paypal: '', ext: [], txs: [], loans: [], banks: bankList([]),
    cards: [{ id: uid(), last4: digits4(), kind: 'Debit', virtual: false, frozen: false, nfc: true, limit: 5000, loaded: 0 }] };
}

/* ---------- view pieces ---------- */
const field = (key, label, type = 'text', attrs = '') =>
  `<div class="field"><label for="f-${key}">${label}</label><input id="f-${key}" type="${type === 'password' && S.showPw ? 'text' : type}" data-f="${key}" value="${esc(F(key))}" ${attrs}></div>`;
const select = (key, label, opts, rerender) =>
  `<div class="field"><label for="f-${key}">${label}</label><select id="f-${key}" data-f="${key}" ${rerender ? 'data-rerender' : ''}>${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${F(key) === v ? 'selected' : ''}>${esc(t)}</option>`; }).join('')}</select></div>`;
const txRow = t => `<div class="tx"><div><b>${esc(t.title)}</b><br><small>${esc(t.sub)}</small></div><div class="${t.amt < 0 ? 'neg' : 'pos'}">${t.amt < 0 ? '−' : '+'}${money(Math.abs(t.amt))}</div></div>`;
const back = '<button class="btn ghost sm" data-act="sub" data-id="menu" style="align-self:flex-start">← Transactions</button>';

/* ---------- screens ---------- */
function home() {
  const d = D();
  return `<h1>Hello, ${esc(first())}</h1>
  <div class="homegrid"><section class="hero"><div class="lbl">Balance</div><div class="big">${money(d.balance)}</div><div class="sub">Account number ${esc(acc().acctNo)}</div></section>
  <div><h2>Recent activity</h2>
  <div class="panel list">${d.txs.length ? d.txs.slice(0, 8).map(txRow).join('') : '<p class="empty">No activity yet. Top up or link a bank to get started.</p>'}</div></div></div>`;
}

function cards() {
  const d = D();
  return `<div class="between"><h1>Your cards</h1><button class="btn" data-act="addCard">+ New virtual card</button></div>
  <div class="grid">${d.cards.map(c => `<div class="stack">
    <div class="face ${c.virtual ? 'virtual' : ''} ${c.frozen ? 'frozen' : ''}">
      <div class="top"><span>Zuri</span><span>${c.frozen ? 'Frozen' : 'Active'}</span></div>
      <div class="num">•••• •••• •••• ${esc(c.last4)}</div>
      <div class="bot"><span>${esc(acc().name.toUpperCase())}</span><span>${esc(c.kind)}</span></div>
    </div>
    <div class="panel">
      <div class="row">
        <button class="btn ghost sm" data-act="freeze" data-id="${c.id}">${c.frozen ? 'Unfreeze' : 'Freeze'}</button>
        <button class="btn ghost sm" data-act="nfc" data-id="${c.id}">Contactless: ${c.nfc ? 'on' : 'off'}</button>
      </div>
      <div class="between"><span>Monthly limit <b>${money(c.limit).replace('.00', '')}</b></span>
        <span class="row"><button class="btn ghost step" aria-label="Lower limit" data-act="limit" data-id="${c.id}" data-arg="-10000">−</button>
        <button class="btn ghost step" aria-label="Raise limit" data-act="limit" data-id="${c.id}" data-arg="10000">+</button></span></div>
      ${c.loaded ? `<div class="muted">Loaded balance ${money(c.loaded)}</div>` : ''}
    </div></div>`).join('')}</div>`;
}

function banks() {
  const d = D();
  return `<h1>Linked banks</h1><div class="muted">Link accounts at other banks, then pull money into Zuri.</div>
  <div class="panel"><div class="row">${field('pull', 'Amount to pull (USD)', 'number', 'min="0" step="0.01"').replace('value=""', 'value="' + esc(F('pull') || '5000') + '"')}</div></div>
  ${d.banks.map(b => `<div class="bank"><div class="logo">${esc(b.name[0])}</div>
    <div class="info"><b>${esc(b.name)}</b><br><small class="muted">Account •• ${b.mask} · ${b.st === 'linked' ? money(b.bal) : 'not linked'}</small></div>
    ${b.st === 'linked' ? `<div class="row"><button class="btn sm" data-act="pull" data-id="${b.id}">Pull funds</button><button class="btn ghost sm" data-act="unlink" data-id="${b.id}">Unlink</button></div>` : ''}
    ${b.st === 'pending' ? `<div class="row"><span class="muted">Approve read-only access at ${esc(b.name)}?</span><button class="btn sm" data-act="approve" data-id="${b.id}">Approve</button></div>` : ''}
    ${b.st === 'idle' ? `<button class="btn ghost sm" data-act="link" data-id="${b.id}">Link</button>` : ''}
  </div>`).join('')}`;
}

function send() {
  const v = F('via') || 'zuri';
  const labels = { zuri: 'Recipient name', paypal: 'Recipient PayPal email', bank: 'Recipient account name' };
  return `<div class="form" data-form><h1>Send money</h1>
  ${select('via', 'Send via', [['zuri', 'Zuri customer'], ['paypal', 'PayPal'], ['bank', 'Other bank']], true)}
  ${field('to', labels[v])}
  ${v === 'bank' ? select('bank', 'Recipient bank', ['Equity Bank', 'KCB', 'Co-op Bank', 'Stanbic Bank', 'NCBA', 'Other bank']) : ''}
  ${field('acct', v === 'paypal' ? 'Account number (optional)' : 'Account number', 'text', 'inputmode="numeric"')}
  ${field('amt', 'Amount (USD)', 'number', 'min="0" step="0.01"')}
  <div class="muted">Available: ${money(D().balance)}</div>
  <button class="btn big" data-act="send">Send now</button></div>`;
}

function txn() {
  const d = D(), s = S.sub;
  if (s === 'load') return `<div class="form" data-form>${back}<h1>Load card</h1>
    ${select('card', 'Card', d.cards.map(c => [String(c.id), `${c.kind} •••• ${c.last4}${c.loaded ? ' (loaded ' + money(c.loaded) + ')' : ''}`]))}
    ${field('lamt', 'Amount (USD)', 'number', 'min="0" step="0.01"')}<div class="muted">Available: ${money(d.balance)}</div>
    <button class="btn big" data-act="loadCard">Load card</button></div>`;
  if (s === 'mobile') return `<div class="form" data-form>${back}<h1>Send to mobile</h1>
    ${field('mphone', 'Mobile number', 'tel')}${field('mamt', 'Amount (USD)', 'number', 'min="0" step="0.01"')}
    <button class="btn big" data-act="sendMobile">Send to mobile</button></div>`;
  if (s === 'wu') {
    const a = parseFloat(F('wamt')), fee = a > 0 ? Math.max(4, Math.round(a * 4) / 100) : 0;
    return `<div class="form" data-form>${back}<h1>Western Union</h1>
    ${field('wname', 'Recipient full name')}
    ${select('wcountry', 'Destination country', ['Kenya', 'Uganda', 'Tanzania', 'Nigeria', 'Ghana', 'United Kingdom', 'India'])}
    ${field('wamt', 'Amount to send (USD)', 'number', 'min="0" step="0.01"')}
    <div class="muted" id="wufee">Fee: ${money(fee)} · Total: ${money(a > 0 ? a + fee : 0)}</div>
    <button class="btn big" data-act="sendWu">Send with Western Union</button></div>`;
  }
  if (s === 'loans') return `<div class="form">${back}<h1>My loans</h1>
    ${d.loans.map(l => `<div class="panel"><b>${esc(l.name)}</b><div class="muted">Balance ${money(l.balance)} · Monthly ${money(Math.min(l.monthly, l.balance))}</div><button class="btn sm" data-act="payLoan" data-id="${l.id}">Pay installment</button></div>`).join('') || '<p class="empty">You have no active loans.</p>'}
    <div class="panel" data-form><b>Apply for a loan</b>${field('lnamt', 'Amount (USD)', 'number', 'min="100" max="50000"')}
    <div class="muted">12 months at 12% flat interest. Simulated: approved instantly.</div><button class="btn big" data-act="applyLoan">Apply</button></div></div>`;
  const tiles = [['load', 'Load card', 'Add funds to a Zuri card'], ['mobile', 'Send to mobile', 'Send to any phone number'], ['wu', 'Western Union', 'Send money abroad'], ['loans', 'My loans', 'View, repay or apply']];
  return `<h1>Transactions</h1><div class="grid tiles">${tiles.map(t => `<button class="tile" data-act="sub" data-id="${t[0]}"><b>${t[1]}</b><span>${t[2]}</span></button>`).join('')}</div>`;
}

function pay() {
  const d = D();
  return `<div class="form"><h1>Payment methods</h1><div class="muted">Prototype: nothing here moves real money. Only the last 4 digits of a card are kept.</div>
  <div class="panel" data-form><b>Receive money: top up your balance</b>
    ${select('src', 'From', [['paypal', 'PayPal'], ['card', 'Added card']])}${field('tamt', 'Amount (USD)', 'number', 'min="0" step="0.01"')}
    <button class="btn" data-act="topUp">Top up</button></div>
  <div class="panel" data-form><b>PayPal</b>${d.paypal ? `<div class="muted">Linked: ${esc(d.paypal)}</div>` : ''}${field('pp', 'PayPal email', 'email')}<button class="btn" data-act="savePp">Link PayPal</button></div>
  <div class="panel" data-form><b>Add a debit or credit card</b>
    ${field('cn', 'Card number', 'text', 'inputmode="numeric" autocomplete="off"')}${field('ce', 'Expiry (MM/YY)')}${field('cm', 'Name on card')}
    <button class="btn" data-act="addExt">Add card</button>
    ${d.ext.map(x => `<div class="between" style="border-top:1px solid var(--line);padding-top:8px"><b>${esc(x.label)}</b><button class="btn ghost sm" data-act="rmExt" data-id="${x.id}">Remove</button></div>`).join('')}</div></div>`;
}

function authView() {
  const up = S.mode === 'up', fg = S.mode === 'forgot', r = S.reset;
  const title = fg ? 'Reset your password' : up ? 'Create your account' : 'Welcome back';
  const sub = fg ? (r ? 'Enter the code and choose a new password.' : 'We’ll send a reset code to your email.') : up ? 'It takes a minute to get started.' : '';
  let fields;
  if (fg) fields = field('email', 'Email', 'email', 'autocomplete="email"') + (r ? field('code', '6-digit reset code', 'text', 'inputmode="numeric" autocomplete="one-time-code"') + field('npass', 'New password', 'password', 'autocomplete="new-password"') + field('npass2', 'Confirm new password', 'password', 'autocomplete="new-password"') : '');
  else fields = (up ? field('name', 'Full name', 'text', 'autocomplete="name"') : '') + field('email', 'Email', 'email', 'autocomplete="email"') + field('pass', 'Password', 'password', 'autocomplete="' + (up ? 'new-password' : 'current-password') + '"') + (up ? field('pass2', 'Confirm password', 'password', 'autocomplete="new-password"') : '');
  const btn = fg ? (r ? ['resetPw', 'Reset password'] : ['forgot', 'Send reset code']) : up ? ['auth', 'Create account'] : ['auth', 'Sign in'];
  const peek = (!fg || r) ? `<button type="button" class="aux" data-act="peek" aria-pressed="${S.showPw}">${S.showPw ? 'Hide' : 'Show'} password</button>` : '<span></span>';
  const side = fg ? '<button type="button" class="aux" data-act="mode" data-id="in">Back to sign in</button>' : up ? '' : '<button type="button" class="aux" data-act="mode" data-id="forgot">Forgot password?</button>';
  return `<div class="split"><section class="brandpanel"><div class="brand">Zuri <span>Bank</span></div>
    <div class="pitch"><h1>Your money, in one place.</h1><ul><li>Freeze or limit your cards in a tap</li><li>Link other banks and move money between them</li><li>Send to Zuri customers, PayPal or any bank</li></ul></div>
    </section>
  <section class="formpanel"><div class="authbox" data-form>
    <div><h2 class="authtitle">${title}</h2><p class="muted" style="margin:6px 0 0;font-size:14px">${sub}</p></div>
    ${fg ? '' : `<div class="seg"><button class="${up ? '' : 'on'}" data-act="mode" data-id="in">Sign in</button><button class="${up ? 'on' : ''}" data-act="mode" data-id="up">Create account</button></div>`}
    ${fields}
    ${S.msg ? `<div class="toast" role="alert" style="font-size:13px">${esc(S.msg)}</div>` : ''}
    <button class="btn big" data-act="${btn[0]}">${btn[1]}</button>
    <div class="auxrow">${peek}${side}</div>
    ${fg && r ? '<button type="button" class="aux" data-act="forgot" style="align-self:flex-start">Send a new code</button>' : ''}
  </div></section></div>`;
}

function admin() {
  const users = Object.keys(accounts).filter(k => accounts[k].role !== 'admin');
  if (S.sel && accounts[S.sel]) {
    const u = accounts[S.sel], d = u.data, sus = u.status === 'suspended';
    return `<div class="form" style="max-width:720px"><button class="btn ghost sm" data-act="selClear" style="align-self:flex-start">← All accounts</button>
    <h1>${esc(u.name)}</h1>
    <div class="panel"><div class="between"><span class="muted">Email</span><b>${esc(S.sel)}</b></div><div class="between"><span class="muted">Account number</span><b>${esc(u.acctNo)}</b></div>
      <div class="between"><span class="muted">Balance</span><b>${money(d.balance)}</b></div><div class="between"><span class="muted">Status</span><b>${sus ? 'Suspended' : 'Active'}</b></div>
      <div class="between"><span class="muted">Cards</span><b>${d.cards.length}</b></div><div class="between"><span class="muted">Active loans</span><b>${d.loans.length}</b></div></div>
    <div class="panel"><b>Recent activity</b>${d.txs.length ? d.txs.slice(0, 5).map(txRow).join('') : '<p class="empty">No activity.</p>'}</div>
    <div class="panel" data-form><b>Adjust balance</b><div class="muted">Positive amounts credit the account, negative amounts debit it.</div>
      ${field('adjAmt', 'Amount (USD)', 'number', 'step="0.01"')}${field('adjNote', 'Reason (required)')}<button class="btn" data-act="adminAdjust">Apply adjustment</button></div>
    <div class="panel"><b>Account controls</b><div class="row">
      <button class="btn sm" data-act="adminSuspend">${sus ? 'Reactivate account' : 'Suspend account'}</button>
      <button class="btn ghost sm" data-act="adminReset">Reset password</button>
      <button class="btn ghost sm" data-act="adminDelete">${S.confirm ? 'Click again to confirm delete' : 'Delete account'}</button></div></div></div>`;
  }
  const q = F('q').trim().toLowerCase(), rows = users.filter(k => !q || (k + accounts[k].name + accounts[k].acctNo).toLowerCase().includes(q));
  const total = users.reduce((a, k) => a + accounts[k].data.balance, 0), susp = users.filter(k => accounts[k].status === 'suspended').length;
  return `<h1>Accounts</h1>
  <div class="grid tiles"><div class="panel"><span class="muted">Customer accounts</span><b style="font-size:26px">${users.length}</b></div><div class="panel"><span class="muted">Total balances</span><b style="font-size:26px">${money(total)}</b></div><div class="panel"><span class="muted">Suspended</span><b style="font-size:26px">${susp}</b></div></div>
  <div class="panel">${field('q', 'Search by name, email or account number', 'text').replace('<input', '<input data-rerender')}</div>
  ${rows.map(k => { const u = accounts[k]; return `<div class="bank"><div class="logo">${esc(u.name[0] || '?')}</div><div class="info"><b>${esc(u.name)}</b><br><small class="muted">${esc(k)} · ${esc(u.acctNo)}</small></div><div><b>${money(u.data.balance)}</b><br><small class="muted">${u.status === 'suspended' ? 'Suspended' : 'Active'}</small></div><button class="btn sm" data-act="selUser" data-id="${esc(k)}">Manage</button></div>`; }).join('') || '<p class="empty">No accounts match.</p>'}`;
}

function audit() {
  return `<h1>Audit log</h1><div class="muted">Every admin action is recorded here.</div><div class="panel list">${auditLog.length ? auditLog.map(l => `<div class="tx"><div><b>${esc(l.action)}</b> · ${esc(l.target)}<br><small>${esc(l.note || '')} · by ${esc(l.by)}</small></div><small>${new Date(l.t).toLocaleString()}</small></div>`).join('') : '<p class="empty">No admin actions yet.</p>'}</div>`;
}

/* ---------- render ---------- */
const TABS = [['home', 'Home'], ['cards', 'Cards'], ['banks', 'Linked banks'], ['send', 'Send money'], ['txn', 'Transactions'], ['pay', 'Payment methods']];
const ADMIN_TABS = [['admin', 'Accounts'], ['audit', 'Audit log']];
const SCREENS = { home, cards, banks, send, txn, pay, admin, audit };
function render() {
  if (!S.user) { $app.innerHTML = `<div class="shell">${authView()}</div>`; return; }
  $app.innerHTML = `<div class="shell"><nav class="side" aria-label="Main"><div class="brand">Zuri <span>Bank</span></div>
    ${(isAdmin() ? ADMIN_TABS : TABS).map(t => `<button class="navbtn ${S.tab === t[0] ? 'on' : ''}" data-act="tab" data-id="${t[0]}">${t[1]}</button>`).join('')}
    <button class="signout" data-act="logout">Sign out</button></nav>
    <main class="main">${S.msg ? `<div class="toast" role="status">${esc(S.msg)}</div>` : ''}${SCREENS[S.tab]()}</main></div>`;
}

/* ---------- actions ---------- */
const A = {
  peek: () => { S.showPw = !S.showPw; render(); },
  tab: id => { S.tab = id; S.sub = 'menu'; S.msg = ''; render(); },
  sub: id => { S.sub = id; S.msg = ''; render(); },
  mode: id => { S.mode = id; S.msg = ''; S.reset = null; if (id === 'forgot') { S.f = { email: F('email') }; } render(); },
  logout: () => { sessionStorage.removeItem('zuri-user'); S.user = null; S.f = {}; S.msg = ''; S.mode = 'in'; S.reset = null; render(); },

  async auth() {
    const em = F('email').trim().toLowerCase(), pw = F('pass');
    if (S.mode === 'in') {
      const a = accounts[em];
      if (!a || a.pw !== await hash(pw)) return say('Email or password is incorrect.');
      if (a.status === 'suspended') return say('This account is suspended. Please contact Zuri Bank support.');
      return login(em, '');
    }
    const name = F('name').trim();
    if (!name) return say('Enter your full name.');
    if (!EMAIL.test(em)) return say('Enter a valid email.');
    if (accounts[em]) return say('An account with that email already exists.');
    if (pw.length < 8) return say('Password must be at least 8 characters.');
    if (pw !== F('pass2')) return say('Passwords do not match.');
    let no; do { no = [digits4(), digits4(), digits4()].join(' '); } while (Object.values(accounts).some(a => a.acctNo === no));
    accounts[em] = { name, pw: await hash(pw), acctNo: no, role: 'user', status: 'active', data: newData() };
    save(); login(em, 'Welcome to Zuri Bank, ' + name.split(' ')[0] + '.');
  },

  forgot() {
    const em = F('email').trim().toLowerCase();
    if (!EMAIL.test(em)) return say('Enter a valid email.');
    const code = String(Math.floor(100000 + Math.random() * 900000));
    S.reset = { email: em, code: accounts[em] ? code : null, exp: Date.now() + 10 * 60000, tries: 0 };
    S.f = { email: em };
    // Demo only: a real app emails or texts the code and never shows it on screen.
    S.msg = accounts[em] ? 'Demo mode: no email is sent. Your reset code is ' + code + '. It expires in 10 minutes.' : 'If an account exists for that email, a reset code has been sent.';
    render();
  },
  async resetPw() {
    const r = S.reset;
    if (!r) return;
    if (Date.now() > r.exp) { S.reset = null; return say('That code has expired. Request a new one.'); }
    if (!r.code || F('code').trim() !== r.code) {
      r.tries++;
      if (r.tries >= 5) { S.reset = null; return say('Too many attempts. Request a new code.'); }
      return say('That code is not correct.');
    }
    const p = F('npass');
    if (p.length < 8) return say('Password must be at least 8 characters.');
    if (p !== F('npass2')) return say('Passwords do not match.');
    accounts[r.email].pw = await hash(p);
    S.reset = null; S.mode = 'in'; S.f = { email: r.email };
    done('Password updated. Sign in with your new password.');
  },

  /* admin */
  selUser(id) { S.sel = id; S.confirm = false; S.f = {}; S.msg = ''; render(); },
  selClear() { S.sel = null; S.confirm = false; S.f = {}; S.msg = ''; render(); },
  adminSuspend() {
    if (!isAdmin()) return;
    const u = accounts[S.sel]; u.status = u.status === 'suspended' ? 'active' : 'suspended';
    logAct(u.status === 'suspended' ? 'Suspended account' : 'Reactivated account', S.sel); done(u.name + ' is now ' + u.status + '.');
  },
  adminAdjust() {
    if (!isAdmin()) return;
    const u = accounts[S.sel], a = parseFloat(F('adjAmt')), note = F('adjNote').trim();
    if (!a) return say('Enter a non-zero amount.');
    if (!note) return say('A reason is required for every adjustment.');
    if (u.data.balance + a < 0) return say('That would make the balance negative.');
    u.data.balance += a; addTx('Admin adjustment: ' + note, 'Adjustment · Just now', a, u.data);
    logAct('Adjusted balance ' + (a > 0 ? '+' : '−') + money(Math.abs(a)), S.sel, note); S.f = {}; done('Balance updated.');
  },
  async adminReset() {
    if (!isAdmin()) return;
    const u = accounts[S.sel], temp = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
    u.pw = await hash(temp); logAct('Reset password', S.sel); done('Temporary password for ' + u.name + ': ' + temp + ' (shown once; share it securely and ask them to change it).');
  },
  adminDelete() {
    if (!isAdmin()) return;
    if (!S.confirm) { S.confirm = true; return render(); }
    const u = accounts[S.sel]; logAct('Deleted account', S.sel, u.name); delete accounts[S.sel]; S.sel = null; S.confirm = false; done('Account deleted.');
  },

  /* cards */
  addCard() { const l = digits4(); D().cards.push({ id: uid(), last4: l, kind: 'Virtual', virtual: true, frozen: false, nfc: false, limit: 20000, loaded: 0 }); done('New virtual card ending ' + l + ' created.'); },
  freeze(id) { const c = D().cards.find(x => String(x.id) === id); c.frozen = !c.frozen; S.msg = ''; save(); render(); },
  nfc(id) { const c = D().cards.find(x => String(x.id) === id); c.nfc = !c.nfc; S.msg = ''; save(); render(); },
  limit(id, step) { const c = D().cards.find(x => String(x.id) === id); c.limit = Math.max(10000, c.limit + Number(step)); S.msg = ''; save(); render(); },

  /* banks */
  link(id) { D().banks.find(b => String(b.id) === id).st = 'pending'; S.msg = ''; render(); },
  approve(id) { const b = D().banks.find(x => String(x.id) === id); b.st = 'linked'; done(b.name + ' linked.'); },
  unlink(id) { const b = D().banks.find(x => String(x.id) === id); b.st = 'idle'; done(b.name + ' unlinked.'); },
  pull(id) {
    const d = D(), b = d.banks.find(x => String(x.id) === id), a = parseFloat(F('pull') || '5000');
    if (!(a > 0)) return say('Enter an amount to pull.');
    if (a > b.bal) return say(b.name + ' has only ' + money(b.bal) + '.');
    d.balance += a; b.bal -= a; addTx('From ' + b.name, 'Bank link · Just now', a); done('Pulled ' + money(a) + ' from ' + b.name + '.');
  },

  /* send */
  send() {
    const d = D(), v = F('via') || 'zuri', to = F('to').trim(), ac = F('acct').replace(/\s/g, ''), a = parseFloat(F('amt'));
    if (!to) return say('Enter a recipient.');
    if (v === 'paypal' && !EMAIL.test(to)) return say('Enter a valid PayPal email.');
    if (v === 'bank' && !d.banks.some(b => b.st === 'linked')) return say('Link a bank first.');
    if ((v !== 'paypal' || ac) && !/^\d{6,16}$/.test(ac)) return say('Enter a valid account number (6 to 16 digits).');
    if (!(a > 0)) return say('Enter an amount above zero.');
    if (a > d.balance) return say('Not enough balance for that transfer.');
    if (v === 'zuri') {
      const key = Object.keys(accounts).find(k => accounts[k].acctNo.replace(/\D/g, '') === ac);
      if (!key) return say('No Zuri account matches that account number.');
      if (key === S.user) return say("You can't send money to your own account.");
      if (accounts[key].role === 'admin' || accounts[key].status !== 'active') return say('That account cannot receive transfers right now.');
      const o = accounts[key].data; o.balance += a; addTx('Received from ' + acc().name, 'Zuri transfer · Just now', a, o);
    }
    const via = { zuri: 'Zuri transfer', paypal: 'PayPal', bank: 'Bank transfer · ' + F('bank') }[v];
    d.balance -= a; addTx('Sent to ' + to + (ac ? ' ••' + ac.slice(-4) : ''), via + ' · Just now', -a);
    S.f = {}; S.tab = 'home'; done('Sent ' + money(a) + ' to ' + to + '.');
  },

  /* transactions */
  loadCard() {
    const d = D(), a = parseFloat(F('lamt')), c = d.cards.find(x => String(x.id) === (F('card') || String(d.cards[0].id)));
    if (c.frozen) return say('That card is frozen. Unfreeze it first.');
    if (!(a > 0)) return say('Enter an amount above zero.');
    if (a > d.balance) return say('Not enough balance.');
    d.balance -= a; c.loaded = (c.loaded || 0) + a; addTx('Loaded card ' + c.last4, 'Card load · Just now', -a);
    S.f = {}; done('Loaded ' + money(a) + ' onto card ending ' + c.last4 + '.');
  },
  sendMobile() {
    const d = D(), p = F('mphone').replace(/[\s-]/g, ''), a = parseFloat(F('mamt'));
    if (!/^\+?\d{7,15}$/.test(p)) return say('Enter a valid mobile number.');
    if (!(a > 0)) return say('Enter an amount above zero.');
    if (a > d.balance) return say('Not enough balance.');
    d.balance -= a; addTx('Sent to mobile ••' + p.slice(-4), 'Mobile · Just now', -a);
    S.f = {}; done('Sent ' + money(a) + ' to ' + p + '.');
  },
  sendWu() {
    const d = D(), a = parseFloat(F('wamt')), name = F('wname').trim(), country = F('wcountry') || 'Kenya';
    const fee = a > 0 ? Math.max(4, Math.round(a * 4) / 100) : 0;
    if (!name) return say('Enter the recipient name.');
    if (!(a > 0)) return say('Enter an amount above zero.');
    if (a + fee > d.balance) return say('Not enough balance for amount plus fee.');
    const ref = String(1000000000 + Math.floor(Math.random() * 8999999999));
    d.balance -= a + fee; addTx('Western Union to ' + name, country + ' · Ref ' + ref, -(a + fee));
    S.f = {}; done('Sent ' + money(a) + ' to ' + country + '. Reference ' + ref + ' (simulated).');
  },
  payLoan(id) {
    const d = D(), l = d.loans.find(x => String(x.id) === id), p = Math.min(l.monthly, l.balance);
    if (p > d.balance) return say('Not enough balance for this installment.');
    d.balance -= p; l.balance = Math.round((l.balance - p) * 100) / 100; addTx('Loan payment, ' + l.name, 'Loans · Just now', -p);
    const paid = l.balance <= 0; if (paid) d.loans = d.loans.filter(x => x !== l);
    done(paid ? l.name + ' fully repaid.' : 'Paid ' + money(p) + '.');
  },
  applyLoan() {
    const d = D(), a = parseFloat(F('lnamt'));
    if (!(a >= 100)) return say('Minimum loan is $100.');
    if (a > 50000) return say('Maximum loan is $50,000.');
    const tot = a * 1.12;
    d.balance += a; d.loans.push({ id: uid(), name: 'Loan of ' + money(a).replace('.00', ''), balance: Math.round(tot * 100) / 100, monthly: Math.round(tot / 12 * 100) / 100 });
    addTx('Loan disbursed', 'Loans · Just now', a); S.f = {}; done('Loan approved: ' + money(a) + ' added to your balance (simulated).');
  },

  /* payment methods */
  savePp() { const e = F('pp').trim(); if (!EMAIL.test(e)) return say('Enter a valid PayPal email.'); D().paypal = e; S.f = {}; done('PayPal linked: ' + e); },
  addExt() {
    const n = F('cn').replace(/\D/g, ''), m = F('ce').match(/^(\d{2})\/(\d{2})$/);
    let sum = 0; n.split('').reverse().forEach((c, i) => { let x = +c; if (i % 2) { x *= 2; if (x > 9) x -= 9; } sum += x; });
    if (n.length < 13 || n.length > 19 || sum % 10) return say('That card number is not valid.');
    if (!m || +m[1] < 1 || +m[1] > 12) return say('Enter expiry as MM/YY.');
    if (!F('cm').trim()) return say('Enter the name on the card.');
    const brand = n[0] === '4' ? 'Visa' : /^5[1-5]/.test(n) ? 'Mastercard' : 'Card';
    D().ext.push({ id: uid(), label: brand + ' •••• ' + n.slice(-4) }); // never store the full number
    S.f = {}; done(brand + ' ending ' + n.slice(-4) + ' added.');
  },
  rmExt(id) { const d = D(); d.ext = d.ext.filter(x => String(x.id) !== id); done('Card removed.'); },
  topUp() {
    const d = D(), a = parseFloat(F('tamt')), t = F('src') || 'paypal';
    if (!(a > 0)) return say('Enter an amount to top up.');
    if (t === 'paypal' && !d.paypal) return say('Link PayPal first.');
    if (t === 'card' && !d.ext.length) return say('Add a card first.');
    const nm = t === 'paypal' ? 'PayPal' : d.ext[0].label;
    d.balance += a; addTx('Top up from ' + nm, 'Simulated · Just now', a);
    S.f = {}; done('Simulated top up of ' + money(a) + ' from ' + nm + '.');
  }
};

function login(em, msg) { S.user = em; S.tab = accounts[em].role === 'admin' ? 'admin' : 'home'; S.sel = null; S.confirm = false; S.sub = 'menu'; S.f = {}; S.msg = msg; sessionStorage.setItem('zuri-user', em); render(); }

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && A[el.dataset.act]) A[el.dataset.act](el.dataset.id, el.dataset.arg);
});
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.f; if (!k) return;
  S.f[k] = e.target.value;
  if (k === 'wamt') { // live fee preview without re-rendering the form
    const a = parseFloat(e.target.value), fee = a > 0 ? Math.max(4, Math.round(a * 4) / 100) : 0, el = document.getElementById('wufee');
    if (el) el.textContent = 'Fee: ' + money(fee) + ' · Total: ' + money(a > 0 ? a + fee : 0);
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset && t.dataset.f) { S.f[t.dataset.f] = t.value; if ('rerender' in t.dataset) render(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  const form = e.target.closest('[data-form]');
  const primary = form && [...form.querySelectorAll('.btn.big, .btn:not(.ghost)')].pop();
  if (primary) { e.preventDefault(); primary.click(); }
});

/* ---------- start ---------- */
(async function init() {
  let raw = null; try { raw = localStorage.getItem(STORE); } catch (e) {}
  accounts = raw ? JSON.parse(raw) : { 'vitalis@zuribank.com': { name: 'Vitalis', pw: await hash('demo1234'), acctNo: '4017 8823 6150', data: seedData() } };
  try { auditLog = JSON.parse(localStorage.getItem(LOGKEY) || '[]'); } catch (e) {}
  Object.values(accounts).forEach(a => { a.role = a.role || 'user'; a.status = a.status || 'active'; });
  if (!accounts[ADMIN]) accounts[ADMIN] = { name: 'Administrator', pw: await hash('admin1234'), acctNo: 'ADMIN', role: 'admin', status: 'active', data: { balance: 0, txs: [], cards: [], banks: [], loans: [], ext: [], paypal: '' } };
  const u = sessionStorage.getItem('zuri-user'); if (u && accounts[u]) S.user = u;
  render();
})();
