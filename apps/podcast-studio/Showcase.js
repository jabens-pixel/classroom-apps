// ============================================================================
// Share page (2026-11-25d). A read-only page of a class's finished work that a teacher sends to parents,
// colleagues or anyone else. Nobody needs to sign in to open it.
//
// The SAME FILE in Podcast Studio, Commercial & PSA Studio, Poetry Studio, Book Review and Speech Studio.
// What counts as finished work, and how it looks, comes from this app's ShareItems.js:
//   PC_SHARE_APP              the app's words (name, what a piece is called, notes for the teacher)
//   pcShareItems_(classId, o) the turned-in final pieces as cards (o.art: include pictures)
//   pcSharePublicFile_(id,on) optional (Commercial): open / close a Drive video to "anyone with the link"
//
// How it works. This app stays school-only. The page is served by a separate web app, the Share Page
// (AppScripts/share-page, deployed so that Anyone can open it). When the teacher saves the share window,
// presses Update now, or opens the dashboard more than 10 minutes after the last update, this app writes a
// snapshot of the finished work into a tab of its own spreadsheet named "Share_<token>". The Share Page
// opens only that tab, and only with the 24-character token from the link. Turning sharing off, or making
// a new link, empties or removes the tab at once.
//
// What goes in the snapshot: titles, the finished piece, pictures and links, makers as "First L.".
// Never email addresses, grades, comments, drafts, discussion posts or demo students. A piece the teacher
// unticks in the share window is left out.
//
// Settings (Script Properties; the same keys Podcast Studio 2026-11-19a used, so its links keep working):
//   PC_SHOWCASE_T::<token>  {owner, on, title, classIds, hidden:{itemId:true}, builtAt, files:{fileId:true|false}, updatedAt}
//   PC_SHOWCASE_O::<hash of the teacher's email>  -> token
//   PC_SHARE_PAGE_URL       the Share Page's /exec address, if it isn't written in PC_SHARE_PAGE_URL below
// ============================================================================

var PC_SHARE_PAGE_URL = 'https://script.google.com/macros/s/AKfycby1or5uUumxQbzD0-RVDwV8PkWiqAXUvnzSi8PIqIEAqiwUz11tYBeTM0Z_QY54rZApfw/exec';   // the Share Page web app's address (ends in /exec); the same for every app
var PC_SHARE_URL_PROP = 'PC_SHARE_PAGE_URL';
var PC_SHOWCASE_T = 'PC_SHOWCASE_T::', PC_SHOWCASE_O = 'PC_SHOWCASE_O::';
var PC_SHARE_TAB = 'Share_';
var PC_SHARE_CHUNK = 45000, PC_SHARE_CHUNKS = 8;    // one card: up to 360,000 characters (a cover picture fits)
var PC_SHARE_STALE_MS = 10 * 60 * 1000;
var PC_SHARE_HEAD = ['Kind', 'ClassId', 'Ord', 'J1', 'J2', 'J3', 'J4', 'J5', 'J6', 'J7', 'J8'];

function pcShowcaseOwnerKey_(email) { return PC_SHOWCASE_O + pcMd5_(pcNorm_(email)).slice(0, 20); }
function pcShowcaseRead_(token) {
  token = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(token)) return null;
  var raw = pcParse_(PropertiesService.getScriptProperties().getProperty(PC_SHOWCASE_T + token), null);
  return raw && typeof raw === 'object' ? raw : null;
}
function pcShowcaseToken_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 24); }
/** "Ava Lee" -> "Ava L."; "Fia" -> "Fia"; "Mary Ann Kealoha" -> "Mary Ann K." */
function pcShortName_(name) {
  var p = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (p.length < 2) return p[0] || '';
  return p.slice(0, -1).join(' ') + ' ' + p[p.length - 1].charAt(0).toUpperCase() + '.';
}
function pcShowcaseClassLabel_(k) { return String(k.ClassName || 'Class') + (String(k.Period || '').trim() ? ' · Period ' + String(k.Period).trim() : ''); }
/** The classes this teacher may put on a share page (the same ones as the class menu). */
function pcShowcaseClassesOf_(owner) {
  var role = pcRoleOf_(owner); if (role === 'student') return [];
  return pcClasses_().filter(function (c) { return pcTruthy_(c.Active) && (role === 'admin' || pcNorm_(c.TeacherEmail) === pcNorm_(owner)); });
}
/** The teacher's own showcase: {token, sc} (sc null when there is none). */
function pcShowcaseMine_(email) {
  var token = String(PropertiesService.getScriptProperties().getProperty(pcShowcaseOwnerKey_(email)) || ''), sc = token ? pcShowcaseRead_(token) : null;
  if (!sc || pcNorm_(sc.owner) !== pcNorm_(email)) return { token: '', sc: null };
  return { token: token, sc: sc };
}
function pcShowcaseWrite_(token, sc) { PropertiesService.getScriptProperties().setProperty(PC_SHOWCASE_T + token, JSON.stringify(sc)); }

// ---------- the Share Page's address ----------

function pcSharePageUrl_() {
  var u = String(PC_SHARE_PAGE_URL || '').trim() || String(PropertiesService.getScriptProperties().getProperty(PC_SHARE_URL_PROP) || '').trim();
  return pcShareUrlOk_(u) ? u : '';
}
function pcShareUrlOk_(u) { return /^https:\/\/script\.google\.com\/(a\/macros\/[^\/\s]+|macros)\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(String(u || '')); }
function pcShareLink_(token) {
  var u = pcSharePageUrl_(); if (!u || !token) return '';
  return u + '?a=' + encodeURIComponent(pcDb_().getId()) + '&t=' + encodeURIComponent(token);
}

// ---------- helpers for ShareItems.js ----------

/**
 * The turned-in work for one activity in a class, real students only (no demo students, nobody who left the class).
 * opts.drafts: also give the saved, not-turned-in copy (for details such as a book's title).
 * Returns [{email, name, short, f, at}] in roster order.
 */
function pcShareRows_(classId, week, act, opts) {
  opts = opts || {};
  var roster = pcRoster_(classId).filter(function (s) { return !s.demo; }), who = {};
  roster.forEach(function (s) { who[s.email] = s; });
  var sh = pcSheet_('Work'), nums = [];
  pcReadColumns_(sh, ['ClassId', 'Email', 'Week', 'Kind', 'SubmittedAt']).forEach(function (r) {
    if (String(r.ClassId) !== String(classId) || Number(r.Week) !== Number(week) || String(r.Kind) !== String(act)) return;
    if (!who[pcNorm_(r.Email)] || (!r.SubmittedAt && !opts.drafts)) return;
    nums.push(r._row);
  });
  var by = {};
  pcReadRows_(sh, nums).forEach(function (r) {
    var e = pcNorm_(r.Email), d = r.SubmittedAt ? pcParseChunks_(r, 'SubJson', 3) : pcParseChunks_(r, 'DataJson', 3);
    if (!d || d._unreadable || !d.f || typeof d.f !== 'object') return;
    by[e] = { email: e, name: who[e].name, short: pcShortName_(who[e].name), f: d.f, at: pcIso_(r.SubmittedAt), turnedIn: !!r.SubmittedAt };
  });
  return roster.map(function (s) { return by[s.email]; }).filter(Boolean);
}
/** A typed field as plain text for the page. */
function pcShareText_(v, n) { return pcClean_(pcCellText_(v), n || 20000).replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim(); }
/** Only web links (no javascript: or data:). */
function pcShareUrl_(v) { var s = String(v || '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s.slice(0, 600) : ''; }

// ---------- the snapshot ----------

/** One card as chunked cells. A card too big for its cells loses its picture first, then the end of its text. */
function pcShareCells_(obj) {
  var max = PC_SHARE_CHUNK * PC_SHARE_CHUNKS, s = JSON.stringify(obj);
  if (s.length > max && obj.art && obj.art.type === 'img') { obj = Object.assign({}, obj, { art: { type: 'gen', title: obj.title, sub: obj.sub } }); s = JSON.stringify(obj); }
  if (s.length > max && obj.text) { obj = Object.assign({}, obj, { text: String(obj.text).slice(0, Math.max(0, obj.text.length - (s.length - max) - 200)) + ' …' }); s = JSON.stringify(obj); }
  var out = [], i = 0;
  while (i < s.length && out.length < PC_SHARE_CHUNKS) {
    var end = Math.min(s.length, i + PC_SHARE_CHUNK), c = s.charCodeAt(end - 1);
    if (end < s.length && c >= 0xD800 && c <= 0xDBFF) end--;        // never split an emoji
    out.push((out.length ? '​' : '') + s.slice(i, end)); i = end;
  }
  while (out.length < PC_SHARE_CHUNKS) out.push('');
  return out;
}
function pcShareTab_(token, create) {
  var ss = pcDb_(), name = PC_SHARE_TAB + token, sh = ss.getSheetByName(name);
  if (!sh && create) sh = ss.insertSheet(name);
  return sh;
}
/** Writes the whole tab in one setValues. */
function pcShareWriteTab_(token, rows) {
  var sh = pcShareTab_(token, true);
  sh.clearContents();
  var all = [PC_SHARE_HEAD].concat(rows.map(function (r) { return [r.kind, r.classId || '', r.ord || 0].concat(pcShareCells_(r.json)); }));
  sh.getRange(1, 1, all.length, PC_SHARE_HEAD.length).setValues(all);
}
function pcShareDropTab_(token) {
  try { var sh = pcShareTab_(token, false); if (sh) pcDb_().deleteSheet(sh); } catch (e) {}
}
/** Opens or closes the files (Commercial's Drive videos) the page plays. files: {fileId: true (open) | false (school blocked it)}. */
function pcShareFiles_(sc, want) {
  var files = Object.assign({}, sc.files || {});
  if (typeof pcSharePublicFile_ !== 'function') return files;
  Object.keys(files).forEach(function (id) { if (!want[id]) { if (files[id] === true) { try { pcSharePublicFile_(id, false); } catch (e) {} } delete files[id]; } });
  Object.keys(want).forEach(function (id) { if (!(id in files)) { var ok = false; try { ok = pcSharePublicFile_(id, true) === true; } catch (e) { ok = false; } files[id] = ok; } });
  return files;
}
/** Builds the page: every picked class, every card the teacher hasn't unticked. Returns the new settings. */
function pcShareBuild_(token, sc) {
  var allowed = {}; pcShowcaseClassesOf_(sc.owner).forEach(function (k) { allowed[String(k.ClassId)] = k; });
  var u = pcUser_(sc.owner), hidden = sc.hidden || {}, rows = [], heads = [], want = {};
  if (sc.on) (sc.classIds || []).forEach(function (id) {
    var k = allowed[String(id)]; if (!k) return;
    var items = []; try { items = pcShareItems_(String(id), { art: true }) || []; } catch (e) { items = []; }
    items = items.filter(function (it) { return it && it.id && !hidden[it.id]; });
    items.forEach(function (it, i) {
      if (it._file) want[it._file] = true;
      var card = {}; Object.keys(it).forEach(function (key) { if (key.charAt(0) !== '_') card[key] = it[key]; });
      if (it._file) card.fileId = it._file;
      rows.push({ kind: 'item', classId: String(id), ord: i + 1, json: card });
    });
    heads.push({ classId: String(id), label: pcShowcaseClassLabel_(k), count: items.length });
  });
  var files = pcShareFiles_(sc, want);
  rows.forEach(function (r) { if (r.json.fileId) { r.json.open = files[r.json.fileId] === true; } });
  var now = new Date().toISOString(), app = PC_SHARE_APP;
  var head = { v: 1, on: !!sc.on && heads.length > 0, title: sc.title || app.title, teacher: u ? pcCellText_(u.Name) : '', builtAt: now,
    app: { name: app.name, icon: app.icon, noun: app.noun, nouns: app.nouns, intro: app.intro, accent: app.accent, kind: app.kind || 'cards' }, classes: heads };
  pcShareWriteTab_(token, [{ kind: 'head', json: head }].concat(rows));
  return Object.assign({}, sc, { builtAt: now, files: files });
}
function pcShareRebuild_(t, force) {
  var mine = pcShowcaseMine_(t.email); if (!mine.sc) return null;
  if (!force && mine.sc.builtAt && Date.now() - new Date(mine.sc.builtAt).getTime() < PC_SHARE_STALE_MS) return mine.sc;
  var sc2 = pcShareBuild_(mine.token, mine.sc);
  pcWithLock_(function () {
    var cur = pcShowcaseRead_(mine.token); if (!cur || pcNorm_(cur.owner) !== t.email) return;   // a new link was made meanwhile
    cur.builtAt = sc2.builtAt; cur.files = sc2.files; pcShowcaseWrite_(mine.token, cur);
  });
  return sc2;
}

// ---------- what the teacher sees ----------

function pcShowcaseOut_(t, withItems) {
  var mine = pcShowcaseMine_(t.email), sc = mine.sc, token = mine.token, picked = (sc && sc.classIds) || [], hidden = (sc && sc.hidden) || {};
  var app = PC_SHARE_APP, pageUrl = pcSharePageUrl_(), files = (sc && sc.files) || {};
  var blocked = Object.keys(files).filter(function (id) { return files[id] === false; }).length;
  return { ok: true, on: !!(sc && sc.on), token: token, title: (sc && sc.title) || app.title,
    url: token ? pcShareLink_(token) : '', pageUrl: pageUrl, pageUrlFixed: !!pcShareUrlOk_(PC_SHARE_PAGE_URL), builtAt: (sc && sc.builtAt) || '', blocked: blocked,
    schoolUrl: token && app.schoolLink && pcAppUrl_() ? pcAppUrl_() + '?showcase=' + token : '',
    app: { name: app.name, noun: app.noun, nouns: app.nouns, note: app.note || '', title: app.title },
    classes: pcShowcaseClassesOf_(t.email).map(function (k) {
      var id = String(k.ClassId), on = picked.indexOf(id) >= 0, items = [];
      try { items = pcShareItems_(id, { art: false }) || []; } catch (e) { items = []; }
      return { classId: id, label: pcShowcaseClassLabel_(k), count: items.length, picked: on,
        items: withItems && on ? items.map(function (it) { return { id: it.id, title: it.title || 'Untitled', by: (it.by || []).join(', '), hidden: !!hidden[it.id] }; }) : null };
    }) };
}

/** Teacher: the share window. */
function getShowcaseSettings() {
  var t = pcRequireTeacher_();
  return pcShowcaseOut_(t, true);
}
/**
 * Teacher: payload {on, title, classIds, hidden: [itemId], newLink, pageUrl}. Saves, then rebuilds the page.
 * A new link retires the old one at once (its tab goes too).
 */
function saveShowcaseSettings(payload) {
  payload = payload || {}; var t = pcRequireTeacher_(), app = PC_SHARE_APP;
  if (payload.pageUrl !== undefined && String(payload.pageUrl || '').trim()) {
    var pu = String(payload.pageUrl).trim().replace(/\?.*$/, '').replace(/\/dev$/, '/exec');
    if (!pcShareUrlOk_(pu)) throw new Error('That isn’t a Share Page address. It starts with https://script.google.com/ and ends with /exec.');
    PropertiesService.getScriptProperties().setProperty(PC_SHARE_URL_PROP, pu);
  }
  var allowed = {}; pcShowcaseClassesOf_(t.email).forEach(function (k) { allowed[String(k.ClassId)] = true; });
  var ids = (Array.isArray(payload.classIds) ? payload.classIds : []).map(String).filter(function (id, i, a) { return allowed[id] && a.indexOf(id) === i; });
  var on = payload.on === true;
  if (on && !ids.length) throw new Error('Tick at least one class to share.');
  var title = pcClean_(payload.title, 80).replace(/\s+/g, ' ').trim() || app.title;
  var token = '', old = '';
  pcWithLock_(function () {
    var props = PropertiesService.getScriptProperties(), okey = pcShowcaseOwnerKey_(t.email), mine = pcShowcaseMine_(t.email), cur = mine.sc;
    token = mine.token;
    if (token && payload.newLink === true) { old = token; props.deleteProperty(PC_SHOWCASE_T + token); token = ''; }
    if (!token) { if (!on && !cur) return; token = pcShowcaseToken_(); }
    var hidden = {};
    if (Array.isArray(payload.hidden)) payload.hidden.forEach(function (id) { id = String(id || ''); if (/^[A-Za-z0-9_-]{4,40}$/.test(id)) hidden[id] = true; });
    else if (cur && cur.hidden) hidden = cur.hidden;
    // files: the Drive files this teacher's page has opened (they belong to the files, not to the link, so they carry over).
    var sc = { owner: t.email, on: on, title: title, classIds: ids, hidden: hidden, builtAt: '', files: (cur && cur.files) || {}, updatedAt: new Date().toISOString() };
    pcShowcaseWrite_(token, sc);
    props.setProperty(okey, token);
  });
  if (old) pcShareDropTab_(old);
  if (token) pcShareRebuild_(t, true);
  return pcShowcaseOut_(t, true);
}
/**
 * Teacher: brings the page up to date. payload {force}: always (Update now); otherwise only when it is
 * more than 10 minutes old (the dashboard calls this quietly when it opens).
 */
function refreshSharePage(payload) {
  payload = payload || {}; var t = pcRequireTeacher_(), mine = pcShowcaseMine_(t.email);
  if (!mine.sc || !mine.sc.on) return { ok: true, on: false };
  var before = mine.sc.builtAt || '', sc = pcShareRebuild_(t, payload.force === true);
  return { ok: true, on: true, builtAt: (sc && sc.builtAt) || before, rebuilt: !!sc && sc.builtAt !== before };
}
