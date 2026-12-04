// ============================================================================
// MarkingInbox.gs -- Bell Ringers' "to grade" counts for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls these functions. Nothing
// here runs for students. Counts come from getBrAssessmentHub, the function the dashboard's tiles are
// drawn from, so the inbox can't disagree with the dashboard. api 2: closed per class + switch.
// ============================================================================

const MARKING_INBOX_API = 2;

function markingInboxSummary() {
  const ss = brDb_(), t = brRequireTeacher_(ss);
  const classes = brTeacherClasses_(ss, t.email, !!t.isAdmin).map(function (c) {
    const row = { classId: c.classId, className: String(c.className || ''), period: String(c.period || ''), teacherEmail: brNormEmail_(c.teacherEmail), mine: brNormEmail_(c.teacherEmail) === t.email,
      toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
    const cl = brClosedOf_(c.classId); row.closed = cl ? { at: cl.at, by: cl.by || '' } : null;
    try {
      const hub = getBrAssessmentHub({ classId: c.classId });
      row.students = (hub.students || []).length;
      row.realStudents = (hub.students || []).filter(function (s) { return !brIsTrialEmail_(s.email); }).length;
      row.toGrade = Number(hub.needsGradingTotal || 0); row.redos = Number(hub.needsRegradeTotal || 0);
      (hub.assignments || []).forEach(function (a) { if (!a.noGrade && a.needsGrading) row.items.push({ key: a.assignmentId, label: a.title || a.category || 'Bell ringer', toGrade: a.needsGrading, redos: a.needsRegrade || 0 }); });
    } catch (e) { row.error = String(e && e.message || e); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: BR_BACKEND_VERSION, teacher: t.email, countedAt: new Date().toISOString(), classes: classes };
}

/** Bell Ringers remembers the last class in each teacher's own browser account settings, which the inbox can't reach, so "Grade →" just opens the app. */
function markingInboxOpenClass(classId) { return { ok: true, classId: String(classId || '') }; }

function markingInboxSetClosed(closed) {
  const ss = brDb_(), t = brRequireTeacher_(ss);
  brTeacherClasses_(ss, t.email, false).forEach(function (c) { setBrClassClosed({ classId: c.classId, closed: closed === true }); });
  return markingInboxSummary();
}
