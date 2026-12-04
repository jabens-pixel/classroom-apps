// ============================================================================
// Closing.gs -- "Closed to new work": a class stops taking submissions (2026-11-12).
//
// Jaben: "allow the tile to no longer accept any submissions - create a toggle."
// Per class: settings.closed = { at, by }. While it is set, an enrolled student's pages are
// read-only (pcActing_ returns readOnly + closed): they can open and read their work and the
// teacher's feedback, but saveWork, quizzes, posts, notes and every other student write is refused
// with PC_CLOSED_MSG. Nothing is deleted; opening it again puts everything back as it was.
// keepWorkCopy still works (pcActing_ mode 'keep'), so a tab that was open at the moment of closing
// can still put unsaved typing into the backups. Teachers (their own Student view, demo students)
// are never closed out. Switched from the dashboard (Release & Resources) or the Marking Inbox.
// Same file in Podcast Studio, Commercial & PSA Studio and Poetry Studio.
// ============================================================================

var PC_CLOSED_MSG = 'Your teacher has closed this unit, so it isn’t open for new work. You can still read your work and your teacher’s feedback. Anything you typed that didn’t save is kept on this device.';

/** True when the class is closed to new work. Unreadable settings never close anyone out. */
function pcClosed_(klass) {
  var s = pcSettingsOf_(klass);
  return !!(s && !s._unreadable && s.closed && s.closed.at);
}

/** Teacher: close or reopen one class. payload: {classId, closed: true|false} */
function setClassClosed(payload) {
  payload = payload || {};
  var ctx = pcTeacherClass_(String(payload.classId || '')), on = payload.closed === true;
  var s = pcUpdateSettings_(ctx.klass.ClassId, function (st) {
    if (on) { if (!(st.closed && st.closed.at)) st.closed = { at: new Date().toISOString(), by: ctx.teacher.email }; }
    else delete st.closed;
  });
  return { ok: true, classId: String(ctx.klass.ClassId), closed: s.closed || null };
}
