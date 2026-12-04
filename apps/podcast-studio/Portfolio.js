// ============================================================================
// Portfolio.gs -- one student's work in this app, for the Portfolio app (2026-11-26a).
//
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads. Nothing here runs for students and nothing in the app calls it.
// Same file in Podcast, Commercial & PSA, Poetry, Speech Studio and Book Review (the shared pc engine).
//
// A piece = one activity the student turned in that has writing in it: the title, the main writing (the
// activity's focus box), the other boxes, the rough draft the main box was built from (the field's `from`,
// or else an early saved version), the writing stats, and what the student can see of their marks
// (pcStudentGrades_: in a Canvas-linked class only what was pushed). Demo students and lessons are left out.
// 2026-12-01a: each piece carries the student's own Score yourself (data.self) as a 'Self-assessment' table, and the
// summative (the criteria-graded final) also carries the unit's reflection activity; both are marked mine:true so the
// family page shows them openly.
// 2026-11-28a: pictures. `cover` = the Podcast cover art (Cover Art and the Final Episode: the student's upload, else
// their crew's, else the YouTube still); `pics` = [{src, cap}] the student's Picture Kickoff pictures (starred first,
// up to 3, small copies, never ones the teacher hid). "Show your process" photos are never included: the app tells
// students only they and the teacher see those. Pictures are data: URLs from this app's own sheet (no Drive sharing).
// ============================================================================

var PORTFOLIO_API = 1;
var PF_TEXT_MAX = 30000, PF_PART_MAX = 6000;

/** Everything the student turned in in this app, newest first. email: their school email. */
function portfolioWork(email) {
  var e = pcNorm_(email);
  if (!e || pcIsDemo_(e)) return { ok: true, api: PORTFOLIO_API, version: PC_APP_VERSION, pieces: [] };
  var app = typeof PC_SHARE_APP !== 'undefined' ? PC_SHARE_APP : { name: 'App', icon: '' };
  var pieces = [], name = '';
  pcStudentClasses_(e).forEach(function (pc) {
    var k = pcClass_(pc.classId); if (!k) return;
    var en = pcEnrollment_(pc.classId, e); if (en && !name) name = pcCellText_(en.Name);
    var label = String(pc.className || 'Class') + (String(pc.period || '').trim() ? ' · Period ' + String(pc.period).trim() : '');
    try { pfClassPieces_(pc.classId, e, label).forEach(function (p) { pieces.push(p); }); }
    catch (err) { pieces.push({ key: 'err:' + pc.classId, error: String(err && err.message || err), classLabel: label }); }
  });
  pieces.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return { ok: true, api: PORTFOLIO_API, version: PC_APP_VERSION, app: { name: app.name, icon: app.icon || '', accent: app.accent || '' }, name: name, pieces: pieces };
}

/** Opens (on) or closes (off) a Drive video to anyone with the link, for the family page. true = done. */
function portfolioOpenFile(fileId, on) {
  if (typeof pcSharePublicFile_ !== 'function') return false;
  try { return pcSharePublicFile_(String(fileId || ''), on === true) === true; } catch (e) { return false; }
}

function pfText_(v, n) { return pcClean_(pcCellText_(v), n || PF_PART_MAX).replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim(); }
function pfWords_(t) { var m = String(t || '').match(/[A-Za-z0-9À-ɏʻ'’-]+/g); return m ? m.length : 0; }
function pfUrl_(v) { var s = String(v || '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s.slice(0, 600) : ''; }
function pfYouTube_(u) {
  var m = String(u || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{6,20})/i);
  return m ? m[1] : '';
}
function pfULabel_(u) { return (u && u.label) || 'Week ' + (u && u.n); }

/** The box a piece is about: the one marked focus or poem, else the longest long answer. */
function pfMainField_(a, f) {
  var longs = (a.fields || []).filter(function (x) { return x.kind === 'long' && String(f[x.id] || '').trim(); });
  var pick = longs.filter(function (x) { return x.focus || x.poem; })[0];
  if (!pick) longs.forEach(function (x) { if (!pick || String(f[x.id]).length > String(f[pick.id]).length) pick = x; });
  return pick || null;
}

/** One box as a part of the piece, or null when it's empty or not writing. */
function pfPart_(x, v) {
  if (v == null || v === '') return null;
  if (x.kind === 'long' || x.kind === 'short' || x.kind === 'choice') {
    var t = pfText_(Array.isArray(v) ? v.join(', ') : v); return t ? { label: pfText_(x.label, 300), text: t, poem: !!x.poem } : null;
  }
  if (x.kind === 'link') {
    var u = pfUrl_(v); if (!u) return null;
    var yt = pfYouTube_(u); return yt ? { label: pfText_(x.label, 300), yt: yt } : { label: pfText_(x.label, 300), url: u };
  }
  if (x.kind === 'video' && typeof pcVideoParts_ === 'function') {
    var vp = pcVideoParts_(v); return vp ? { label: pfText_(x.label, 300), drive: vp.id } : null;
  }
  if (x.kind === 'rows' && Array.isArray(v)) {
    var cols = (x.cols || []).map(function (c) { return { id: c.id, label: pfText_(c.label, 80) }; });
    var rows = v.map(function (r) {
      if (!r || typeof r !== 'object') return null;
      var cells = cols.length ? cols.map(function (c) { return pfText_(r[c.id], 1500); }) : Object.keys(r).filter(function (k) { return k !== 'id' && typeof r[k] === 'string'; }).map(function (k) { return pfText_(r[k], 1500); });
      return cells.some(function (c) { return c; }) ? cells : null;
    }).filter(Boolean).slice(0, 30);
    return rows.length ? { label: pfText_(x.label, 300), cols: cols.map(function (c) { return c.label; }), rows: rows } : null;
  }
  return null;
}

/** Earliest saved version of this item whose main box has real writing in it (a third of the final, at least 20 words). */
function pfEarlyVersion_(classId, email, week, act, fieldId, finalText) {
  var sh = pcSheet_('WorkBackups'), best = null, n = 0, want = Math.max(20, Math.round(pfWords_(finalText) / 3));
  pcReadRows_(sh, pcFindRowNums_(sh, 'Email', email)).forEach(function (r) {
    if (String(r.ClassId) !== String(classId) || Number(r.Week) !== Number(week) || String(r.Kind) !== String(act)) return;
    n++;
    var d = pcParseChunks_(r, 'DataJson', 3); if (!d || d._unreadable || !d.f) return;
    var t = pfText_(d.f[fieldId], PF_TEXT_MAX), at = pcIso_(r.SavedAt);
    if (pfWords_(t) < want || t === finalText) return;
    if (!best || at < best.at) best = { text: t, at: at };
  });
  return { early: best, versions: n };
}

/** The pictures for one piece: {cover, pics}. Never throws. */
function pfPictures_(classId, email, u, a, f) {
  var out = { cover: null, pics: [] };
  try {
    var src = typeof PC_PARTY_SRC !== 'undefined' ? PC_PARTY_SRC : null, at = function (x) { return x && Number(u.n) === Number(x.week) && a.id === x.act; };
    if (src && typeof pcCoverOf_ === 'function' && (at(src.cover) || at(src.episode))) {
      var img = pcCoverOf_(classId, email);
      if (!img && typeof pcPartyEpisodes_ === 'function') {
        var ep = pcPartyEpOf_(pcPartyEpisodes_(classId), email), art = ep ? pcPartyArt_(ep, pcCoverImages_(classId)) : null;
        if (art && (art.type === 'img' || art.type === 'yt')) img = art.src;
      }
      if (img) out.cover = { src: img, cap: 'Cover art' };
    }
  } catch (e) { out.cover = null; }
  try {
    var gf = (a.fields || []).filter(function (x) { return x.kind === 'gallery'; })[0];
    if (gf && Array.isArray(f[gf.id]) && typeof pcGalleryThumbsOf_ === 'function') {
      var th = pcGalleryThumbsOf_(classId, email, a.id), list = f[gf.id].filter(function (x) { return x && th[x.id] && !th[x.id].hidden; });
      list.sort(function (x, y) { return (y.star ? 1 : 0) - (x.star ? 1 : 0); });
      out.pics = list.slice(0, 3).map(function (x) {
        return { src: th[x.id].thumb, cap: [pfText_(x.theme, 60), pfText_(x.cap, 300)].filter(Boolean).join(': ') };
      }).filter(function (x) { return /^data:image\/(jpeg|png|webp);base64,/.test(x.src); });
    }
  } catch (e2) { out.pics = []; }
  return out;
}

/** The newest self-assessment: the saved copy (a student may change it after turning in), else the turned-in one. */
function pfLatestSelf_(r, sub) {
  var d = null; try { d = pcParseChunks_(r, 'DataJson', 3); } catch (e) { d = null; }
  if (d && !d._unreadable && d.self) return d.self;
  return sub && sub.self ? sub.self : null;
}
/** Score yourself as a table part: [criterion, own score, why]. Empty when the student scored nothing. */
function pfSelfPart_(a, self) {
  if (!self || typeof self !== 'object') return [];
  var rows = [], gt = pcGradeType_(a);
  if (gt === 'criteria') {
    var crit = self.crit || {}, why = (self.why && typeof self.why === 'object') ? self.why : {};
    PC_FINAL_RUBRIC.forEach(function (c) {
      var v = crit[c.id], w = pfText_(why[c.id], 1500), has = v !== undefined && v !== null && v !== '';
      if (has || w) rows.push([pfText_(c.label, 200), has ? Number(v) + ' / ' + c.max : '—', w]);
    });
  } else {
    var sv = self.score, w2 = pfText_(typeof self.why === 'string' ? self.why : '', 1500), h2 = sv !== undefined && sv !== null && sv !== '';
    if (h2 || w2) rows.push([pfText_(a.title, 200) || 'Overall', h2 ? Number(sv) + ' / ' + pcActMax_(a) : '—', w2]);
  }
  return rows.length ? [{ label: 'Self-assessment', cols: ['Criterion', 'Self-score', 'Why'], rows: rows, mine: true }] : [];
}
/** The unit's reflection activity (Producer's / Director's Reflection, Poetry Self-Assessment), for the summative piece. */
var PF_REFLECT_ACTS = ['reflect', 'selfcheck'];
function pfReflectParts_(s, work, summative) {
  var out = [];
  s.units.forEach(function (u) {
    (u.activities || []).forEach(function (a) {
      if (a === summative || a.form !== 'fields' || PF_REFLECT_ACTS.indexOf(a.id) < 0) return;
      var r = work[pcItemKey_(u.n, a.id)]; if (!r) return;
      var d = r.SubmittedAt ? pcParseChunks_(r, 'SubJson', 3) : pcParseChunks_(r, 'DataJson', 3);
      if (!d || d._unreadable || !d.f) return;
      (a.fields || []).forEach(function (x) {
        if (x.kind !== 'long' && x.kind !== 'short') return;
        var t = pfText_(d.f[x.id], 6000); if (t) out.push({ label: pfText_(x.label, 300), text: t, mine: true });
      });
    });
  });
  return out.slice(0, 8);
}

function pfClassPieces_(classId, email, classLabel) {
  var s = pcStudyOf_(classId), grades = {};
  try { grades = pcStudentGrades_(classId, email) || {}; } catch (e) { grades = {}; }
  var wsh = pcSheet_('Work'), work = {};
  pcReadRows_(wsh, pcFindRowNums_(wsh, 'Email', email)).forEach(function (r) {
    if (String(r.ClassId) !== String(classId)) return;
    work[pcItemKey_(r.Week, r.Kind)] = r;
  });
  var stats = {}, ssh = pcSheet_('WritingStats');
  pcReadRows_(ssh, pcFindRowNums_(ssh, 'Email', email)).forEach(function (r) { if (String(r.ClassId) === String(classId)) stats[String(r.ItemKey)] = pcParse_(r.StatsJson, {}) || {}; });
  var out = [];
  s.units.forEach(function (u) {
    (u.activities || []).forEach(function (a) {
      if (a.form !== 'fields') return;
      var key = pcItemKey_(u.n, a.id), r = work[key];
      if (!r || !r.SubmittedAt) return;
      var d = pcParseChunks_(r, 'SubJson', 3); if (!d || d._unreadable || !d.f || !pcHasWriting_(d.f)) return;
      var f = d.f, main = pfMainField_(a, f), mainText = main ? pfText_(f[main.id], PF_TEXT_MAX) : '';
      var parts = [];
      (a.fields || []).forEach(function (x) {
        if (main && x.id === main.id) return;
        if (x.id === 'title' || x.id === 'headline') return;
        var p = pfPart_(x, f[x.id]); if (p) { if (x.group === 'reflect') p.mine = true; parts.push(p); }
      });
      var pix = pfPictures_(classId, email, u, a, f);
      if (!mainText && !parts.length && !pix.cover && !pix.pics.length) return;
      // The rough draft: the box this one was filled from (its own activity), or an early saved version.
      var draft = null, versions = 0, st = stats[key] || {}, ms = 0, sittings = 0;
      Object.keys(st).forEach(function (b) { ms += Number(st[b].ms) || 0; sittings = Math.max(sittings, Number(st[b].sittings) || 0); });
      if (main && main.from && main.from.act) {
        var srcKey = pcItemKey_(main.from.week || u.n, main.from.act), sr = work[srcKey];
        if (sr) {
          var sd = sr.SubmittedAt ? pcParseChunks_(sr, 'SubJson', 3) : pcParseChunks_(sr, 'DataJson', 3);
          var st2 = sd && !sd._unreadable && sd.f ? pfText_(sd.f[main.from.field || main.id], PF_TEXT_MAX) : '';
          if (st2 && st2 !== mainText) {
            var srcAct = (pcUnit_(s, main.from.week || u.n) || { activities: [] }).activities.filter(function (x) { return x.id === main.from.act; })[0];
            draft = { label: srcAct ? pfText_(srcAct.title, 200) : 'Rough draft', text: st2, at: pcIso_(sr.SubmittedAt || sr.UpdatedAt) };
          }
          var s2 = stats[srcKey] || {}; Object.keys(s2).forEach(function (b) { ms += Number(s2[b].ms) || 0; sittings += Number(s2[b].sittings) || 0; });
        }
      }
      if (main && mainText) {
        var ev = pfEarlyVersion_(classId, email, u.n, a.id, main.id, mainText);
        versions = ev.versions;
        if (!draft && ev.early) draft = { label: 'An early version', text: ev.early.text, at: ev.early.at };
      }
      var g = grades[key] || null, grade = null, comment = '', notes = [];
      if (g) {
        if (!g.excluded && g.score !== null && g.score !== undefined && pcActMax_(a)) grade = { score: Number(g.score), max: pcActMax_(a) };
        comment = pfText_(g.comment, 4000);
        notes = (g.notes || []).map(function (n) { return { q: pfText_(n.q, 300), note: pfText_(n.note, 1000) }; }).filter(function (n) { return n.note; }).slice(0, 12);
      }
      // 2026-12-01a: the student's own Score yourself, and (on the summative) their reflection, shown on the family page.
      // Own words first: the reflection boxes in this form, the unit's reflection activity (on the final), then Score yourself.
      var own = parts.filter(function (x) { return x.mine; });
      if (a.criteria === true || a.criteria === 'final') own = own.concat(pfReflectParts_(s, work, a));
      own = own.concat(pfSelfPart_(a, pfLatestSelf_(r, d)));
      parts = own.concat(parts.filter(function (x) { return !x.mine; }).slice(0, Math.max(0, 24 - own.length)));
      var title = pfText_(f.title || f.headline, 200);
      out.push({ key: classId + ':' + key, classLabel: classLabel, unit: pfULabel_(u), activity: pfText_(a.title, 200), icon: a.icon || '',
        title: title || pfText_(a.title, 200), at: pcIso_(r.SubmittedAt),
        main: mainText ? { label: pfText_(main.label, 300), text: mainText, poem: !!main.poem } : null,
        parts: parts.slice(0, 24), draft: draft, cover: pix.cover, pics: pix.pics,
        stats: { words: pfWords_(mainText), draftWords: draft ? pfWords_(draft.text) : 0, minutes: Math.round(ms / 60000), sittings: sittings, versions: versions },
        grade: grade, comment: comment, notes: notes });
    });
  });
  return out;
}
