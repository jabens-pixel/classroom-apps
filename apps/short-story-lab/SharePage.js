// ============================================================================
// Share page (2026-11-25e) for apps NOT on the Studio engine (Short Story Lab, Design Thinking).
// The same file in each of them; the app's own ShareItems.js supplies SHARE_ADAPTER:
//   teacher()            -> {email, name, admin}   (throws when not an active teacher)
//   classes(email, admin)-> [{id, label}]          (the teacher's live classes)
//   items(classId, {art})-> cards {id, title, sub, tagline, text, textKind, by, meta, stars, link, video, art}
//   db()                 -> the spreadsheet the page's tab is written into
//   app                  -> {name, icon, noun, nouns, title, intro, accent, kind, note}
//
// It writes exactly what the Studio apps' Showcase.js writes, because the public Share Page
// (AppScripts/share-page) reads only this: a tab "Share_<token>" with Kind | ClassId | Ord | J1..J8,
// row 2 the head, then one row per card, long JSON split across J1..J8 (continuations start with a
// zero-width space). Same Script Property keys as the Studio apps.
// What may go in a card: finished work, makers as "First L.". Never emails, grades, comments or drafts.
// ============================================================================

var SH_PAGE_URL = 'https://script.google.com/macros/s/AKfycby1or5uUumxQbzD0-RVDwV8PkWiqAXUvnzSi8PIqIEAqiwUz11tYBeTM0Z_QY54rZApfw/exec';   // the Share Page web app's address (ends in /exec); or pasted once in the share window
var SH_URL_PROP = 'PC_SHARE_PAGE_URL';
var SH_T = 'PC_SHOWCASE_T::', SH_O = 'PC_SHOWCASE_O::', SH_TAB = 'Share_';
var SH_CHUNK = 45000, SH_CHUNKS = 8, SH_STALE_MS = 10 * 60 * 1000;
var SH_HEAD = ['Kind', 'ClassId', 'Ord', 'J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7', 'J8'];

function shMd5_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('');
}
function shNorm_(e) { return String(e || '').trim().toLowerCase(); }
function shParse_(s) { try { var o = JSON.parse(String(s || '')); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
function shProps_() { return PropertiesService.getScriptProperties(); }
function shOwnerKey_(email) { return SH_O + shMd5_(shNorm_(email)).slice(0, 20); }
function shRead_(token) { token = String(token || ''); return /^[A-Za-z0-9_-]{12,64}$/.test(token) ? shParse_(shProps_().getProperty(SH_T + token)) : null; }
function shWrite_(token, sc) { shProps_().setProperty(SH_T + token, JSON.stringify(sc)); }
function shMine_(email) {
  var token = String(shProps_().getProperty(shOwnerKey_(email)) || ''), sc = token ? shRead_(token) : null;
  return sc && shNorm_(sc.owner) === shNorm_(email) ? { token: token, sc: sc } : { token: '', sc: null };
}
function shLock_(fn) {
  var lock = LockService.getScriptLock(), got = false;
  try { got = lock.tryLock(8000); } catch (e) { got = false; }
  try { return fn(); } finally { if (got) try { lock.releaseLock(); } catch (e2) {} }
}

// ---------- helpers for ShareItems.js ----------

/** "Ava Lee" -> "Ava L."; "Fia" -> "Fia"; "Mary Ann Kealoha" -> "Mary Ann K." */
function shShortName_(name) {
  var p = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return p[0] || '';
  return p.slice(0, -1).join(' ') + ' ' + p[p.length - 1].charAt(0).toUpperCase() + '.';
}
function shText_(v, n) {
  return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, n || 20000);
}
function shUrl_(v) { var s = String(v || '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s.slice(0, 600) : ''; }
function shYouTube_(u) {
  var m = String(u || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{6,20})/i);
  return m ? m[1] : '';
}

// ---------- the Share Page's address and the link ----------

function shUrlOk_(u) { return /^https:\/\/script\.google\.com\/(a\/macros\/[^\/\s]+|macros)\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(String(u || '')); }
function shPageUrl_() {
  var u = String(SH_PAGE_URL || '').trim() || String(shProps_().getProperty(SH_URL_PROP) || '').trim();
  return shUrlOk_(u) ? u : '';
}
function shLink_(token) {
  var u = shPageUrl_(); if (!u || !token) return '';
  return u + '?a=' + encodeURIComponent(SHARE_ADAPTER.db().getId()) + '&t=' + encodeURIComponent(token);
}

// ---------- the snapshot ----------

function shCells_(obj) {
  var max = SH_CHUNK * SH_CHUNKS, s = JSON.stringify(obj);
  if (s.length > max && obj.art && obj.art.type === 'img') { obj = Object.assign({}, obj, { art: { type: 'gen', title: obj.title, sub: obj.sub } }); s = JSON.stringify(obj); }
  if (s.length > max && obj.text) { obj = Object.assign({}, obj, { text: String(obj.text).slice(0, Math.max(0, obj.text.length - (s.length - max) - 200)) + ' …' }); s = JSON.stringify(obj); }
  var out = [], i = 0;
  while (i < s.length && out.length < SH_CHUNKS) {
    var end = Math.min(s.length, i + SH_CHUNK), c = s.charCodeAt(end - 1);
    if (end < s.length && c >= 0xD800 && c <= 0xDBFF) end--;
    out.push((out.length ? '​' : '') + s.slice(i, end)); i = end;
  }
  while (out.length < SH_CHUNKS) out.push('');
  return out;
}
function shWriteTab_(token, rows) {
  var ss = SHARE_ADAPTER.db(), name = SH_TAB + token, sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  var all = [SH_HEAD].concat(rows.map(function (r) { return [r.kind, r.classId || '', r.ord || 0].concat(shCells_(r.json)); }));
  sh.getRange(1, 1, all.length, SH_HEAD.length).setValues(all);
}
function shDropTab_(token) { try { var ss = SHARE_ADAPTER.db(), sh = ss.getSheetByName(SH_TAB + token); if (sh) ss.deleteSheet(sh); } catch (e) {} }
function shClassesOf_(t) { return SHARE_ADAPTER.classes(t.email, !!t.admin) || []; }

function shBuild_(t, token, sc) {
  var allowed = {}; shClassesOf_(t).forEach(function (k) { allowed[String(k.id)] = k; });
  var hidden = sc.hidden || {}, rows = [], heads = [], app = SHARE_ADAPTER.app;
  if (sc.on) (sc.classIds || []).forEach(function (id) {
    var k = allowed[String(id)]; if (!k) return;
    var items = []; try { items = SHARE_ADAPTER.items(String(id), { art: true }) || []; } catch (e) { items = []; }
    items = items.filter(function (it) { return it && it.id && !hidden[it.id]; });
    items.forEach(function (it, i) { rows.push({ kind: 'item', classId: String(id), ord: i + 1, json: it }); });
    heads.push({ classId: String(id), label: k.label, count: items.length });
  });
  var now = new Date().toISOString();
  var head = { v: 1, on: !!sc.on && heads.length > 0, title: sc.title || app.title, teacher: t.name || '', builtAt: now,
    app: { name: app.name, icon: app.icon, noun: app.noun, nouns: app.nouns, intro: app.intro, accent: app.accent, kind: app.kind || 'reading' }, classes: heads };
  shWriteTab_(token, [{ kind: 'head', json: head }].concat(rows));
  return now;
}
function shRebuild_(t, force) {
  var mine = shMine_(t.email); if (!mine.sc) return null;
  if (!force && mine.sc.builtAt && Date.now() - new Date(mine.sc.builtAt).getTime() < SH_STALE_MS) return mine.sc;
  var at = shBuild_(t, mine.token, mine.sc);
  shLock_(function () { var cur = shRead_(mine.token); if (cur && shNorm_(cur.owner) === t.email) { cur.builtAt = at; shWrite_(mine.token, cur); } });
  mine.sc.builtAt = at;
  return mine.sc;
}
function shOut_(t) {
  var mine = shMine_(t.email), sc = mine.sc, picked = (sc && sc.classIds) || [], hidden = (sc && sc.hidden) || {}, app = SHARE_ADAPTER.app;
  return { ok: true, on: !!(sc && sc.on), token: mine.token, title: (sc && sc.title) || app.title,
    url: mine.token ? shLink_(mine.token) : '', pageUrl: shPageUrl_(), builtAt: (sc && sc.builtAt) || '', blocked: 0,
    app: { name: app.name, noun: app.noun, nouns: app.nouns, note: app.note || '', title: app.title },
    classes: shClassesOf_(t).map(function (k) {
      var id = String(k.id), on = picked.indexOf(id) >= 0, items = [];
      try { items = SHARE_ADAPTER.items(id, { art: false }) || []; } catch (e) { items = []; }
      return { classId: id, label: k.label, count: items.length, picked: on,
        items: on ? items.map(function (it) { return { id: it.id, title: it.title || 'Untitled', by: (it.by || []).join(', '), hidden: !!hidden[it.id] }; }) : null };
    }) };
}

// ---------- what the share window calls ----------

function getShowcaseSettings() { return shOut_(shTeacherOrThrow_()); }
function shTeacherOrThrow_() {
  var t = SHARE_ADAPTER.teacher();
  if (!t || !t.email) throw new Error('Teacher access required.');
  t.email = shNorm_(t.email);
  return t;
}
/** payload {on, title, classIds, hidden: [itemId], newLink, pageUrl}: saves, then rebuilds the page. */
function saveShowcaseSettings(payload) {
  payload = payload || {}; var t = shTeacherOrThrow_(), app = SHARE_ADAPTER.app;
  if (payload.pageUrl !== undefined && String(payload.pageUrl || '').trim()) {
    var pu = String(payload.pageUrl).trim().replace(/\?.*$/, '').replace(/\/dev$/, '/exec');
    if (!shUrlOk_(pu)) throw new Error('That isn’t a Share Page address. It starts with https://script.google.com/ and ends with /exec.');
    shProps_().setProperty(SH_URL_PROP, pu);
  }
  var allowed = {}; shClassesOf_(t).forEach(function (k) { allowed[String(k.id)] = true; });
  var ids = (Array.isArray(payload.classIds) ? payload.classIds : []).map(String).filter(function (id, i, a) { return allowed[id] && a.indexOf(id) === i; });
  var on = payload.on === true;
  if (on && !ids.length) throw new Error('Tick at least one class to share.');
  var title = shText_(payload.title, 80).replace(/\s+/g, ' ') || app.title, token = '', old = '';
  shLock_(function () {
    var mine = shMine_(t.email), cur = mine.sc; token = mine.token;
    if (token && payload.newLink === true) { old = token; shProps_().deleteProperty(SH_T + token); token = ''; }
    if (!token) { if (!on && !cur) return; token = Utilities.getUuid().replace(/-/g, '').slice(0, 24); }
    var hidden = {};
    if (Array.isArray(payload.hidden)) payload.hidden.forEach(function (id) { id = String(id || ''); if (/^[A-Za-z0-9_-]{4,40}$/.test(id)) hidden[id] = true; });
    else if (cur && cur.hidden) hidden = cur.hidden;
    shWrite_(token, { owner: t.email, on: on, title: title, classIds: ids, hidden: hidden, builtAt: '', updatedAt: new Date().toISOString() });
    shProps_().setProperty(shOwnerKey_(t.email), token);
  });
  if (old) shDropTab_(old);
  if (token) shRebuild_(t, true);
  return shOut_(t);
}
/** payload {force}: Update now; otherwise only when the page is more than 10 minutes old. */
function refreshSharePage(payload) {
  payload = payload || {}; var t = shTeacherOrThrow_(), mine = shMine_(t.email);
  if (!mine.sc || !mine.sc.on) return { ok: true, on: false };
  var before = mine.sc.builtAt || '', sc = shRebuild_(t, payload.force === true);
  return { ok: true, on: true, builtAt: (sc && sc.builtAt) || before, rebuilt: !!sc && sc.builtAt !== before };
}
