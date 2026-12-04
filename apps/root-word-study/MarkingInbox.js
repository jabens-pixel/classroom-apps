// ============================================================================
// MarkingInbox.gs -- Root Word Study for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls these functions. Every
// Root Word quiz scores itself, so nothing ever waits for the teacher: the tile lists the classes, says
// so (note), and carries the "Taking new work" switch (Closing.js). api 2.
// ============================================================================

var MARKING_INBOX_API = 2;

function markingInboxSummary() {
  var t = rwRequireTeacher_();
  var classes = rwPlatformRows_(RW_SHEETS.CLASSES).filter(function (c) { return rwTruth_(c.Active) && (t.role === 'admin' || normalizeEmail_(c.TeacherEmail) === t.email); }).map(function (c) {
    var p = rwPublicClass_(c, false), row = { classId: p.classId, className: p.className, period: p.period, teacherEmail: p.teacherEmail, mine: p.teacherEmail === t.email,
      toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
    var cl = rwClosedOf_(p.classId); row.closed = cl ? { at: cl.at, by: cl.by || '' } : null;
    try { row.students = row.realStudents = rwEnrollments_(p.classId).length; } catch (e) { row.error = String(e && e.message || e); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: RW_APP_VERSION, teacher: t.email, countedAt: new Date().toISOString(), note: 'Quizzes score themselves', classes: classes };
}

/** Root Word Study has no "open on the last class" setting, so "Grade →" just opens the app. */
function markingInboxOpenClass(classId) { return { ok: true, classId: String(classId || '') }; }

function markingInboxSetClosed(closed) {
  var t = rwRequireTeacher_();
  rwPlatformRows_(RW_SHEETS.CLASSES).forEach(function (c) {
    if (rwTruth_(c.Active) && normalizeEmail_(c.TeacherEmail) === t.email) setRootClassClosed({ classId: String(c.ClassId), closed: closed === true });
  });
  return markingInboxSummary();
}
