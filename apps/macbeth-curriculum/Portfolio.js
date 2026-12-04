// ============================================================================
// 2026-12-01a: the student's own reflection and self-assessment ride on the pieces as mine:true parts (shown openly on the family page).
// Portfolio.gs -- one student's work in the Macbeth Curriculum, for the Portfolio app (2026-11-26a; essay steps 2026-11-30a).
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads; nothing in the app calls it.
//
// Pieces: the Final Essay (introduction, body paragraphs, counterargument, conclusion, with the thesis and the
// rubric) once it is submitted, each essay step before it (thesis, body paragraphs, introduction, conclusion) once
// submitted or marked, and every scene's written response. Marks are the student's own grade summary
// (gradeSummaryForStudent_, what their Grades page shows); a self-score waiting for the teacher isn't a mark.
// ============================================================================

var PORTFOLIO_API = 1;

function portfolioWork(email) {
  var e = norm_(email), out = { ok: true, api: PORTFOLIO_API, version: MACBETH_APP_VERSION, app: { name: 'Macbeth', icon: '👑', accent: '#5a1a2e' }, name: '', pieces: [] };
  if (!e) return out;
  var classes = {}; sheetObjects_('CLASSES').forEach(function (c) { classes[String(c.classId)] = c; });
  var seen = {};
  sheetObjects_('ENROLL').forEach(function (r) {
    if (norm_(r.studentEmail) !== e || !truthy_(r.active)) return;
    var id = String(r.classId), k = classes[id]; if (!k || seen[id]) return; seen[id] = true;
    if (!out.name) out.name = String(r.studentName || '').trim();
    var p = String(k.period || '').trim(), label = String(k.className || 'Class') + (p ? ' · ' + (/^\d+$/.test(p) ? 'Period ' + p : p) : '');
    try { pfMbClass_(id, e, label).forEach(function (x) { out.pieces.push(x); }); }
    catch (err) { out.pieces.push({ key: 'err:' + id, error: String(err && err.message || err), classLabel: label }); }
  });
  if (!out.name) out.name = displayNameFromEmail_(e);
  out.pieces.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return out;
}
function portfolioOpenFile() { return false; }

function pfWords_(t) { var m = String(t || '').match(/[A-Za-z0-9À-ɏʻ'’-]+/g); return m ? m.length : 0; }
function pfT_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, n || 6000); }
function pfIso_(v) { if (!v) return ''; var d = v instanceof Date ? v : new Date(v); return isNaN(d.getTime()) ? '' : d.toISOString(); }

function pfMbClass_(classId, email, classLabel) {
  var st = getStudentWork_(classId, email).state || {};
  var posts = []; try { posts = discussPostsByEmail_(classId)[norm_(email)] || []; } catch (e) { posts = []; }
  var gs = gradeSummaryForStudent_(classId, email, st, null, { posts: posts }) || {};
  var out = [], es = gs.essay || {}, ft = es.finalTotal || {}, e = essayOf_(st);
  var finalText = pfT_(essayAssembledText_(e), 60000);
  if (finalText && ft.submitted) {
    var crit = es.criteria || {}, rows = [], comments = [];
    ESSAY_CRITERIA.forEach(function (c) {
      var x = crit[c] || {};
      if (!x.excluded && !x.pending && x.score !== null && x.score !== undefined) rows.push([c, x.score + ' / ' + ESSAY_CRITERION_MAX]);
      var cm = x.comment || ((e.criteria || {})[c] || {}).comment;
      if (cm && String(cm).trim()) comments.push(c + ': ' + pfT_(cm, 2000));
    });
    var parts = [];
    var thesis = pfT_(e.thesis, 2000); if (thesis) parts.push({ label: 'My thesis', text: thesis });
    if (rows.length) parts.push({ label: 'Final Essay rubric', cols: ['Criterion', 'Score'], rows: rows });
    // 2026-12-01a: the student's own self-assessment on the essay rubric, shown openly on the family page.
    var selfRows = ESSAY_CRITERIA.map(function (c) {
      var x = crit[c] || {}, ix = x.selfEvalIdx, why = pfT_(x.selfComment, 1500);
      var sc = ix !== undefined && ix !== null && ix !== '' && ESSAY_CRITERION_POINTS[Number(ix)] !== undefined ? ESSAY_CRITERION_POINTS[Number(ix)] + ' / ' + ESSAY_CRITERION_MAX : '';
      return sc || why ? [c, sc || '—', why] : null;
    }).filter(Boolean);
    if (selfRows.length) parts.unshift({ label: 'Self-assessment', cols: ['Criterion', 'Self-score', 'Why'], rows: selfRows, mine: true });
    var refl = pfT_(e.reflection, 6000); if (refl) parts.unshift({ label: 'Looking back on my essay', text: refl, mine: true });
    var body = pfT_(essayTextFor_(st, 'body'), 30000);
    out.push({ key: classId + ':essay', classLabel: classLabel, unit: 'Macbeth', activity: 'Final Essay', icon: '✒️',
      title: thesis && thesis.length <= 140 ? thesis : 'My Macbeth essay', at: pfIso_(ft.submittedAt),
      main: { label: 'The essay', text: finalText, poem: false }, parts: parts,
      draft: body && body.length < finalText.length * 0.95 ? { label: 'Body paragraphs, before the introduction and conclusion were added', text: body, at: '' } : null,
      stats: { words: pfWords_(finalText), draftWords: body ? pfWords_(body) : 0, minutes: 0, sittings: 0, versions: 0 },
      grade: ft.complete && ft.hasAnyResult && Number(ft.possible) > 0 ? { score: Number(ft.earned), max: Number(ft.possible) } : null,
      comment: comments.join('\n\n'), notes: [] });
  }
  // The essay's steps before the Final Essay (2026-11-30a): thesis, body paragraphs (with the counterargument),
  // introduction and conclusion, each once the student submitted it or the teacher marked it. The Thesis Discussion
  // is left out: it is a class discussion, and its posts sit beside classmates' replies.
  var steps = es.steps || {};
  ['thesis', 'body', 'intro', 'conclusion'].forEach(function (k) {
    var s = steps[k] || {}, marked = s.teacherScore !== null && s.teacherScore !== undefined;
    var text = pfT_(essayTextFor_(st, k), 30000); if (!text || !(s.submitted || marked)) return;
    var label = ESSAY_STEP_LABELS[k] || k;
    out.push({ key: classId + ':essay:' + k, classLabel: classLabel, unit: 'Macbeth essay', activity: label, icon: '✏️',
      title: k === 'thesis' ? 'My thesis' : 'My ' + label.toLowerCase(), at: pfIso_(s.submittedAt) || pfIso_(s.gradedAt) || '',
      main: { label: k === 'thesis' ? 'My thesis' : label, text: text, poem: false }, parts: [], draft: null,
      stats: { words: pfWords_(text), draftWords: 0, minutes: 0, sittings: 0, versions: 0 },
      grade: !s.excluded && s.score !== null && s.score !== undefined && Number(s.possible) > 0 ? { score: Number(s.score), max: Number(s.possible) } : null,
      comment: s.comment ? pfT_(s.comment, 3000) : '', notes: [] });
  });

  var dok = st.dok || {};
  Object.keys(SCENE_META).forEach(function (key) {
    var text = pfT_(dok[key], 20000); if (!text) return;
    var s = (gs.scenes || {})[key] || {}, d = s.dok || {};
    out.push({ key: classId + ':dok:' + key, classLabel: classLabel, unit: 'Act ' + SCENE_META[key].act, activity: 'Written Response', icon: '📜',
      title: 'Act ' + key.split('.')[0] + ', Scene ' + key.split('.')[1] + ': my written response', at: pfIso_(d.gradedAt) || '',
      main: { label: 'My response', text: text, poem: false }, parts: [], draft: null,
      stats: { words: pfWords_(text), draftWords: 0, minutes: 0, sittings: 0, versions: 0 },
      grade: !d.excluded && d.score !== null && d.score !== undefined ? { score: Number(d.score), max: DOK_POINTS } : null,
      comment: d.comment ? pfT_(d.comment, 3000) : '', notes: [] });
  });
  return out;
}
