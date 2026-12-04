// ============================================================================
// Portfolio.gs -- one student's work in Root Word Study, for the Portfolio app (2026-11-26a).
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads; nothing in the app calls it.
// One piece per week the student finished a quiz: their best score (the one that counts) and the roots of that
// week, so a family sees what they learned.
// ============================================================================

var PORTFOLIO_API = 1;

function portfolioWork(email) {
  var e = String(email || '').trim().toLowerCase(), out = { ok: true, api: PORTFOLIO_API, version: RW_APP_VERSION, app: { name: 'Root Word Study', icon: '🌱', accent: '#3f6b2f' }, name: '', pieces: [] };
  if (!e) return out;
  var esh = rwPlatformSheet_(RW_SHEETS.ENROLL), classes = {};
  rwFindRows_(esh, 'StudentEmail', e).forEach(function (n) { var r = rwReadRow_(esh, n); if (rwTruth_(r.Active)) { classes[String(r.ClassId)] = true; if (!out.name) out.name = String(r.StudentName || '').trim(); } });
  if (!Object.keys(classes).length) return out;
  rwWeeks_().forEach(function (week) {
    var st = rwAttemptStats_(rwAttemptRows_(e, week.id)); if (!st.best) return;
    var max = Number(st.best.MaxScore) || 0, roots = rwAllRoots_(week).map(function (r) { return [String(r.display || r.root || ''), String(r.meaning || '')]; }).filter(function (x) { return x[0]; });
    out.pieces.push({ key: 'rw:' + week.id, classLabel: 'Root Word Study', unit: week.label, activity: 'Weekly quiz', icon: '🌱',
      title: week.label + ': ' + (week.subtitle || 'Roots'), at: pfIso_(st.best.SubmittedAt),
      main: null, parts: roots.length ? [{ label: 'The roots I learned', cols: ['Root', 'Meaning'], rows: roots.slice(0, 40) }] : [], draft: null,
      stats: { words: 0, draftWords: 0, minutes: 0, sittings: 0, versions: st.submitted.length },
      grade: max ? { score: st.bestScore, max: max } : null, comment: '', notes: [] });
  });
  out.pieces.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return out;
}
function portfolioOpenFile() { return false; }
function pfIso_(v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString(); }
