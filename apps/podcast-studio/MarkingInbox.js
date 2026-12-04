// ============================================================================
// MarkingInbox.gs -- this app's "to grade" counts for the Marking Inbox (one page for every app).
//
// The Marking Inbox project adds this app as a LIBRARY (Development mode = this app's latest pushed
// code) and calls the functions below. Nothing here runs for students and nothing in the app calls it.
//
// Same file in Podcast Studio, Commercial & PSA Studio and Poetry Studio (the shared pc engine).
// The counts come from pcHubModel_, the function that draws the Grading card's tiles, so the inbox
// can never disagree with the dashboard. (Cross-app list 2026-11-12 · Marking Inbox.)
// api 2 (2026-11-12): each class says whether it is closed to new work (Closing.js), and
// markingInboxSetClosed closes or reopens every class the teacher owns in this app.
// ============================================================================

var MARKING_INBOX_API = 2;

/** Every class the signed-in teacher sees in their class switcher, with what is waiting in each. */
function markingInboxSummary() {
  var t = pcRequireTeacher_();
  // One read of each tab for all the classes (pcGradeData_ reads Work and Quiz whole for every class).
  // Only for this call: the original is put back before returning.
  var keep = pcReadColumns_, memo = {};
  pcReadColumns_ = function (sh, names) {
    var k = sh.getName() + '|' + names.join(',');
    if (!memo[k]) memo[k] = keep(sh, names);
    return memo[k];
  };
  try {
    var classes = pcTeacherClasses_(t).map(function (pc) {
      var k = pcClass_(pc.classId), settings = pcSettingsOf_(k);
      var row = { classId: pc.classId, className: pc.className, period: pc.period, teacherEmail: pc.teacherEmail, mine: pc.teacherEmail === t.email,
        toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
      if (settings._unreadable) { row.error = 'This class’s settings could not be read. Open the app to check it.'; return row; }
      row.closed = settings.closed && settings.closed.at ? { at: settings.closed.at, by: settings.closed.by || '' } : null;
      try {
        var hub = pcHubModel_(pc.classId, settings, pcStudyOf_(pc.classId));
        var roster = pcRoster_(pc.classId);
        row.students = roster.length;
        row.realStudents = roster.filter(function (s) { return !s.demo; }).length;
        row.toGrade = hub.needsGradingTotal; row.redos = hub.needsRegradeTotal;
        hub.groups.forEach(function (g) {
          g.items.forEach(function (it) {
            if (it.needsGrading > 0) row.items.push({ key: it.key, label: it.label || ((g.unitLabel ? g.unitLabel + ' · ' : '') + it.kindLabel), toGrade: it.needsGrading, redos: it.needsRegrade });
          });
        });
      } catch (e) { row.error = String(e && e.message || e); }
      return row;
    });
    return { ok: true, api: MARKING_INBOX_API, version: PC_APP_VERSION, teacher: t.email, countedAt: new Date().toISOString(), classes: classes };
  } finally {
    pcReadColumns_ = keep;
  }
}

/** The inbox's "Grade →": the app opens on this class next time (the same switch the class picker makes). */
function markingInboxOpenClass(classId) {
  return rememberTeacherClass({ classId: String(classId || '') });
}

/** The inbox's "Taking new work" switch: closes (or reopens) every class this teacher owns in this app.
 *  A co-teacher's class an admin can see is left alone. Returns the fresh summary. */
function markingInboxSetClosed(closed) {
  var t = pcRequireTeacher_(), on = closed === true;
  pcTeacherClasses_(t).forEach(function (pc) {
    if (pc.teacherEmail !== t.email) return;
    setClassClosed({ classId: pc.classId, closed: on });
  });
  PC_X_.classes = null;
  return markingInboxSummary();
}
