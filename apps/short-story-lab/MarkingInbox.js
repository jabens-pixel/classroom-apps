// ============================================================================
// MarkingInbox.gs -- The Short Story's "to grade" counts for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls these functions. Nothing
// here runs for students. Counts come from getGradingHubSummary and are added up exactly the way the
// Grading Hub's tiles show them (story tiles: tileCounts; the writing journey: each row unless it is
// left out for the class). The Short Story doesn't count redos separately (a resubmission is "to mark").
// api 2: closed per class + switch.
// ============================================================================

const MARKING_INBOX_API = 2;
const MI_SSL_PREWRITING_ = ['zombie', 'setting', 'character', 'whatif', 'pov'];
const MI_SSL_DISCUSSIONS_ = ['whatif', 'moviepitch'];
const MI_SSL_WRITING_ = ['drafting', 'revision', 'finalDraft'];

function markingInboxSummary() {
  const me = requireTeacher_(), email = norm_(me.email);
  const classes = getTeacherClasses_(email, me.role === 'admin').map(function (c) {
    const row = { classId: c.classId, className: String(c.className || ''), period: String(c.period || ''), teacherEmail: norm_(c.teacherEmail), mine: norm_(c.teacherEmail) === email,
      toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
    try {
      const s = parseJson_(c.settingsJson, {}) || {};
      row.closed = s.closed && s.closed.at ? { at: s.closed.at, by: s.closed.by || '' } : null;
      const hub = getGradingHubSummary({ classId: c.classId });
      row.students = row.realStudents = Number(hub.totalStudents || 0);
      const add = function (key, label, n) { n = Number(n || 0); if (n > 0) { row.items.push({ key: key, label: label, toGrade: n, redos: 0 }); row.toGrade += n; } };
      (hub.reading || []).forEach(function (r) { add('story:' + r.id, (STORY_LABELS[r.id] || r.id), r.tileCounts ? r.tileCounts.needsGrading : (r.allExcluded ? 0 : r.needsGrading)); });
      const find = function (list, key) { return (list || []).filter(function (x) { return x.key === key; })[0] || {}; };
      MI_SSL_PREWRITING_.forEach(function (k) { const r = find(hub.prewritingActivities, 'pre:' + k); add('pre:' + k, 'Prewriting · ' + (r.label || k), r.allExcluded ? 0 : r.needsGrading); });
      MI_SSL_DISCUSSIONS_.forEach(function (k) { const r = find(hub.discussion, k); add('disc:' + k, r.label || DISCUSSION_LABELS[k] || k, r.allExcluded ? 0 : r.needsGrading); });
      MI_SSL_WRITING_.forEach(function (k) { const r = find(hub.writing, k); add('writing:' + k, 'Writing · ' + (r.label || WRITING_ASSIGN_LABELS[k] || k), r.allExcluded ? 0 : r.needsGrading); });
    } catch (err) { row.error = String(err && err.message || err); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: SHORTSTORY_APP_VERSION, teacher: email, countedAt: new Date().toISOString(), classes: classes };
}

function markingInboxOpenClass(classId) { return rememberTeacherClass({ classId: String(classId || '') }); }

function markingInboxSetClosed(closed) {
  const me = requireTeacher_();
  getTeacherClasses_(norm_(me.email), false).forEach(function (c) { setClassClosed({ classId: c.classId, closed: closed === true }); });
  return markingInboxSummary();
}
