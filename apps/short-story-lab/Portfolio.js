// ============================================================================
// 2026-12-01a: the student's own reflection and self-assessment ride on the pieces as mine:true parts (shown openly on the family page).
// Portfolio.gs -- one student's work in Short Story Lab, for the Portfolio app (2026-11-26a).
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads; nothing in the app calls it.
//
// Pieces: the student's short story (the turned-in Final Draft, with the rough draft and the revision before it,
// the teacher's notes on the rough draft, and the Final Draft rubric) and each turned-in story Written Response.
// Marks are what the student sees (studentPostedGrades_: in a Canvas-linked class only what was pushed).
// ============================================================================

var PORTFOLIO_API = 1;

function portfolioWork(email) {
  var e = norm_(email), pieces = [], name = '';
  if (!e) return { ok: true, api: PORTFOLIO_API, version: SHORTSTORY_APP_VERSION, pieces: [] };
  var classes = {}; sheetObjects_('CLASSES').forEach(function (c) { if (truthy_(c.active) || c.active === '' || c.active === undefined) classes[String(c.classId)] = c; });
  var seen = {};
  sheetObjects_('ENROLL').forEach(function (r) {
    if (norm_(r.studentEmail) !== e || !truthy_(r.active)) return;
    var id = String(r.classId), k = classes[id]; if (!k || seen[id]) return; seen[id] = true;
    if (!name) name = String(r.studentName || '').trim();
    var p = String(k.period || '').trim();
    var label = String(k.className || 'Class') + (p ? ' · ' + (/^\d+$/.test(p) ? 'Period ' + p : p) : '');
    try { pfSslClass_(id, e, label).forEach(function (x) { pieces.push(x); }); }
    catch (err) { pieces.push({ key: 'err:' + id, error: String(err && err.message || err), classLabel: label }); }
  });
  pieces.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return { ok: true, api: PORTFOLIO_API, version: SHORTSTORY_APP_VERSION, app: { name: 'Short Story Lab', icon: '📖', accent: '#3d4f7a' }, name: name || displayNameFromEmail_(e), pieces: pieces };
}
function portfolioOpenFile() { return false; }

function pfWords_(t) { var m = String(t || '').match(/[A-Za-z0-9À-ɏʻ'’-]+/g); return m ? m.length : 0; }
function pfIso_(v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString(); }
function pfMins_(p) { return p ? Math.round((Number(p.activeMs) || 0) / 60000) : 0; }

function pfSslClass_(classId, email, classLabel) {
  var st = workState_(studentWorkRow_(classId, email)) || {};
  var klass = getClass_(classId);
  var settings = Object.assign(defaultClassSettings_(), parseJson_(klass ? klass.settingsJson : '', {}));
  var gs = {}; try { gs = studentPostedGrades_(classId, email, gradeSummaryForStudent_(classId, email, st), settings) || {}; } catch (e) { gs = {}; }
  var out = [], w = st.writing || {};
  var finalText = shText_(w.finalText, 60000);
  if (finalText && explicitSubmission_(st, 'finalDraft', 'finalDraft')) {
    var parts = sslStoryTitle_(finalText), draft = shText_(w.draftText, 60000), rev = shText_(w.revisionText, 60000);
    var crit = gs.storyRubric || {}, tot = gs.rubricTotal || {}, comments = [];
    var labels = { plot: 'Plot', character: 'Character', setting: 'Setting', theme: 'Theme' };
    var critRows = STORY_RUBRIC_CRITERIA.map(function (k) {
      var c = crit[k] || {};
      if (c.comment && String(c.comment).trim() && c.visible !== false && !c.notReturned) comments.push((labels[k] || k) + ': ' + shText_(c.comment, 1500));
      return c.visible && !c.excluded && !c.pending && !c.notReturned && c.score !== null && c.score !== undefined ? [labels[k] || k, c.score + ' / ' + (c.possible || STORY_RUBRIC_MAX)] : null;
    }).filter(Boolean);
    var grade = tot.hasAnyResult && !tot.pending && !tot.notReturned && Number(tot.possible) > 0 ? { score: Number(tot.earned), max: Number(tot.possible) } : null;
    var notes = []; try { notes = draftNotesFor_(classId, email).map(function (n) { return { q: shText_(n.quote, 300), note: shText_(n.comment, 1000) }; }).filter(function (n) { return n.note; }).slice(0, 12); } catch (e) {}
    var pr = (w.process || {}), mins = pfMins_(pr.drafting) + pfMins_(pr.revision) + pfMins_(pr.finalDraft);
    var extra = [];
    if (rev && rev !== parts.text && rev !== finalText && rev !== draft) extra.push({ label: 'Revision', text: rev });
    if (critRows.length) extra.push({ label: 'Final Draft rubric', cols: ['Criterion', 'Score'], rows: critRows });
    // 2026-12-01a: the student's own reflection and Final Draft self-assessment, shown openly on the family page.
    var selfRows = STORY_RUBRIC_CRITERIA.map(function (k) {
      var ix = finalSelfIdx_(w, k), pts = STORY_RUBRIC_POINTS[k] || [], why = shText_((w.finalSelfComments || {})[k], 1500);
      var sc = ix !== undefined && ix !== null && ix !== '' && pts[Number(ix)] !== undefined ? pts[Number(ix)] + ' / ' + STORY_RUBRIC_MAX : '';
      return sc || why ? [labels[k] || k, sc || '—', why] : null;
    }).filter(Boolean);
    if (selfRows.length) extra.unshift({ label: 'Self-assessment', cols: ['Criterion', 'Self-score', 'Why'], rows: selfRows, mine: true });
    var refl = shText_(w.finalReflection, 6000);
    if (refl) extra.unshift({ label: 'The craft move I’m most proud of', text: refl, mine: true });
    out.push({ key: classId + ':finalDraft', classLabel: classLabel, unit: 'Writing Workshop', activity: 'Final Draft', icon: '✍️',
      title: parts.title || 'My short story', at: pfIso_(submittedAtFor_(st, 'finalDraft', 'finalDraft')) || pfIso_(((st.submissions || {})['finalDraft:finalDraft'] || {}).submittedAt),
      main: { label: 'The story', text: parts.text, poem: false }, parts: extra,
      draft: draft && draft !== finalText ? { label: 'Rough draft', text: draft, at: pfIso_(submittedAtFor_(st, 'stage', 'drafting')) } : null,
      stats: { words: pfWords_(parts.text), draftWords: pfWords_(draft), minutes: mins, sittings: 0, versions: [draft, rev, finalText].filter(Boolean).length },
      grade: grade, comment: comments.join('\n\n'), notes: notes, notesOn: 'Rough draft' });
  }
  STORY_ORDER.forEach(function (id) {
    var text = shText_((st.dok || {})[id], 20000);
    if (!text || !explicitSubmission_(st, 'story', id)) return;
    var s = (gs.stories || {})[id] || {}, d = s.dok || {};
    var ok = s.visible && !s.notReturned && !s.excusedInCanvas && !d.excluded && d.score !== null && d.score !== undefined;
    var p = writingProcessFor_(st, 'dok:' + id);
    out.push({ key: classId + ':dok:' + id, classLabel: classLabel, unit: STORY_LABELS[id] || id, activity: 'Written Response', icon: '📝',
      title: 'Written Response: ' + (STORY_LABELS[id] || id), at: pfIso_(submittedAtFor_(st, 'story', id)),
      main: { label: 'My response', text: text, poem: false }, parts: [], draft: null,
      stats: { words: pfWords_(text), draftWords: 0, minutes: pfMins_(p), sittings: 0, versions: 0 },
      grade: ok ? { score: Number(d.score), max: DOK_POINTS } : null, comment: ok || (d.comment && !s.notReturned) ? shText_(d.comment, 3000) : '', notes: [] });
  });
  return out;
}
