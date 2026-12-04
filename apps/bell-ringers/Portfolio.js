// ============================================================================
// Portfolio.gs -- one student's work in Bell Ringers, for the Portfolio app (2026-11-26a).
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads; nothing in the app calls it.
// One piece per bell ringer the student turned in (status 'submitted') with writing in it: the prompt's title,
// their response, the score and feedback the teacher gave. Drawings and pictures are left out.
// ============================================================================

var PORTFOLIO_API = 1;

function portfolioWork(email) {
  var e = brNormEmail_(email), out = { ok: true, api: PORTFOLIO_API, version: BR_BACKEND_VERSION, app: { name: 'Bell Ringers', icon: '🔔', accent: '#2c4a6b' }, name: '', pieces: [] };
  if (!e) return out;
  var ss = brDb_(), classes = {}, assigns = {};
  brRows_(ss, 'CLASSES').forEach(function (c) { classes[String(c.classId)] = c; });
  var mine = {};
  brRows_(ss, 'ENROLL').forEach(function (r) { if (brNormEmail_(r.studentEmail) === e && brBool_(r.active)) { mine[String(r.classId)] = true; if (!out.name) out.name = String(r.studentName || '').trim(); } });
  if (!Object.keys(mine).length) return out;
  brRows_(ss, 'ASSIGNMENTS').forEach(function (a) { assigns[String(a.assignmentId)] = a; });
  brRows_(ss, 'RESPONSES').forEach(function (r) {
    if (brNormEmail_(r.studentEmail) !== e || !mine[String(r.classId)] || String(r.status) !== 'submitted') return;
    var text = pfT_(r.text, 12000); if (!text) return;
    var a = assigns[String(r.assignmentId)] || {}, k = classes[String(r.classId)] || {}, p = String(k.period || '').trim();
    var proc = {}; try { proc = JSON.parse(String(r.processJson || '{}')) || {}; } catch (err) { proc = {}; }
    var hasScore = r.score !== '' && r.score !== null && r.score !== undefined && isFinite(Number(r.score)) && Number(a.pointsPossible) > 0;
    out.pieces.push({ key: String(r.classId) + ':' + String(r.assignmentId), classLabel: String(k.className || 'Class') + (p ? ' · Period ' + p : ''), unit: String(a.category || 'Bell Ringer'), activity: 'Bell Ringer', icon: '🔔',
      title: pfT_(a.title, 200) || 'Bell Ringer', at: pfIso_(r.submittedAt || r.updatedAt),
      main: { label: 'My response', text: text, poem: false }, parts: pfT_(a.prompt, 2000) ? [{ label: 'The prompt', text: pfT_(a.prompt, 2000) }] : [], draft: null,
      stats: { words: pfWords_(text), draftWords: 0, minutes: proc.activeMs ? Math.round(Number(proc.activeMs) / 60000) : 0, sittings: Number(proc.sessions) || 0, versions: 0 },
      grade: hasScore ? { score: Number(r.score), max: Number(a.pointsPossible) } : null, comment: pfT_(r.feedback, 3000), notes: [] });
  });
  out.pieces.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return out;
}
function portfolioOpenFile() { return false; }
function pfWords_(t) { var m = String(t || '').match(/[A-Za-z0-9À-ɏʻ'’-]+/g); return m ? m.length : 0; }
function pfT_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, n || 6000); }
function pfIso_(v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString(); }
