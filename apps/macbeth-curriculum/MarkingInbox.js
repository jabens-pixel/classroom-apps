// ============================================================================
// MarkingInbox.gs -- Macbeth's "to grade" counts for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls these functions. Nothing
// here runs for students. Counts come from getGradingHubSummary, the function the Grading card's tiles
// are drawn from, so the inbox can't disagree with the dashboard. api 2: closed per class + switch.
// ============================================================================

const MARKING_INBOX_API = 2;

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
      row.toGrade = Number(hub.needsGradingTotal || 0); row.redos = Number(hub.needsRegradeTotal || 0);
      (hub.acts || []).forEach(function (a) { if (!a.allExcluded && a.needsGrading) row.items.push({ key: 'act:' + a.act, label: 'The Play · ' + a.label, toGrade: a.needsGrading, redos: a.needsRegrade || 0 }); });
      (hub.essay || []).forEach(function (e) { if (!e.allExcluded && e.needsGrading) row.items.push({ key: 'essay:' + e.key, label: 'The Essay · ' + e.label, toGrade: e.needsGrading, redos: e.needsRegrade || 0 }); });
    } catch (err) { row.error = String(err && err.message || err); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: MACBETH_APP_VERSION, teacher: email, countedAt: new Date().toISOString(), classes: classes };
}

/** Macbeth has no "open on the last class" setting, so "Grade →" just opens the app. */
function markingInboxOpenClass(classId) { return { ok: true, classId: String(classId || '') }; }

function markingInboxSetClosed(closed) {
  const me = requireTeacher_();
  getTeacherClasses_(norm_(me.email), false).forEach(function (c) { setClassClosed({ classId: c.classId, closed: closed === true }); });
  return markingInboxSummary();
}
