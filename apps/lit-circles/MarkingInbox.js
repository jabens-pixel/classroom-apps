// ============================================================================
// MarkingInbox.gs -- this app's "to grade" counts for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls the functions below.
// Nothing here runs for students. Counts come from getLiteratureGradingHub, the function the Grading
// card draws its tiles from, so the inbox can't disagree with the dashboard. api 2: + closed per class
// and markingInboxSetClosed (Closing.js). Same file in the three Lit Circles apps.
// ============================================================================

var MARKING_INBOX_API = 2;

function markingInboxSummary() {
  var t = lcRequireTeacher_();
  var rows = lcSheetObjects_(LC_PLATFORM_SHEETS.CLASSES).filter(function (c) { return lcTruth_(c.Active) && (t.role === 'admin' || normEmail_(c.TeacherEmail) === t.email); });
  var classes = rows.map(function (c) {
    var pc = lcPublicClass_(c), id = pc.classId;
    var row = { classId: id, className: pc.className, period: pc.period, teacherEmail: pc.teacherEmail, mine: pc.teacherEmail === t.email,
      toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
    row.closed = pc.settings.closed && pc.settings.closed.at ? { at: pc.settings.closed.at, by: pc.settings.closed.by || '' } : null;
    try {
      var hub = getLiteratureGradingHub({ classId: id });
      var en = lcEnrollments_(id);
      row.students = en.length;
      row.realStudents = en.filter(function (e) { return !lcIsDemoEmail_(e.StudentEmail); }).length;
      row.toGrade = Number(hub.needsGradingTotal || 0); row.redos = Number(hub.needsRegradeTotal || 0);
      (hub.weeks || []).forEach(function (w) {
        if (w.allExcluded) return;
        LC_STAGES.forEach(function (st) {
          var meta = LC_STAGE_META[st], s = (w.stages || {})[st];
          if (!meta || !meta.teacher || !s || s.allExcluded || !s.toGrade) return;
          row.items.push({ key: lcItemKey_(w.week, st), label: 'Week ' + w.week + ' · ' + meta.title, toGrade: s.toGrade, redos: s.redo || 0 });
        });
      });
    } catch (e) { row.error = String(e && e.message || e); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: LC_APP_VERSION, teacher: t.email, countedAt: new Date().toISOString(), classes: classes };
}

function markingInboxOpenClass(classId) {
  return rememberLiteratureTeacherClass({ classId: String(classId || '') });
}

function markingInboxSetClosed(closed) {
  var t = lcRequireTeacher_();
  lcSheetObjects_(LC_PLATFORM_SHEETS.CLASSES).forEach(function (c) {
    if (!lcTruth_(c.Active) || normEmail_(c.TeacherEmail) !== t.email) return;
    setLiteratureClassClosed({ classId: String(c.ClassId), closed: closed === true });
  });
  LC_X_.classes = null;
  return markingInboxSummary();
}
