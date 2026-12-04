// ============================================================================
// Closing.gs -- "Closed to new work" (2026-11-12, from the Marking Inbox).
// Jaben: "allow the tile to no longer accept any submissions - create a toggle."
// Per class: settings.closed = { at, by } (kept by lcNormalizeClassSettings_). A student whose every
// active class is closed can still read everything, but lcActingEmail_ refuses every write
// (write === true) with LC_CLOSED_MSG. keepWorkCopy ('keep') and the student's own name ('name') still
// work, so unsaved typing can reach the backups and a new student is never stuck on the name prompt.
// Teachers (their own view, demo students) are never closed out. ClosedGuard.html shows it on the page.
// Same file in Lit Circles, Hunger Games Lit Circles and Lit Circles (Simplified).
// ============================================================================

var LC_CLOSED_MSG = 'Your teacher has closed Lit Circles to new work, so this wasn’t saved. You can still read your work and your teacher’s feedback. Nothing has been deleted.';

function lcClosedOf_(classRow) {
  if (!classRow || !lcTruth_(classRow.Active)) return null;
  var s = lcNormalizeClassSettings_(classRow.SettingsJson);
  return s.closed && s.closed.at ? s.closed : null;
}
/** The student's closure, or null. Closed only when EVERY active class they are in is closed. */
function lcStudentClosed_(email) {
  var ids = lcEnrollmentsForStudent_(email), first = null, any = false;
  for (var i = 0; i < ids.length; i++) {
    var c = lcClass_(ids[i]); if (!c || !lcTruth_(c.Active)) continue;
    any = true;
    var cl = lcClosedOf_(c); if (!cl) return null;
    if (!first) first = cl;
  }
  return any ? first : null;
}
/** Teacher: close or reopen one class. payload: {classId, closed} */
function setLiteratureClassClosed(payload) {
  payload = payload || {}; var id = String(payload.classId || ''), t = lcRequireClass_(id), on = payload.closed === true;
  var s = lcMutateClassSettings_(id, function (st) {
    if (on) { if (!(st.closed && st.closed.at)) st.closed = { at: new Date().toISOString(), by: t.email }; }
    else delete st.closed;
  });
  return { ok: true, classId: id, closed: s.closed || null };
}
/** For ClosedGuard.html: is the signed-in student closed out? (A teacher gets the closed classes they own.) */
function getClosedToWork() {
  var email = lcCurrentEmail_(); if (!email) return { ok: true, closed: false };
  var u = lcUser_(email);
  if (u && String(u.Status) === 'active' && ['teacher', 'admin'].indexOf(String(u.Role)) >= 0) {
    var mine = lcSheetObjects_(LC_PLATFORM_SHEETS.CLASSES).filter(function (c) { return lcTruth_(c.Active) && normEmail_(c.TeacherEmail) === email; });
    return { ok: true, closed: false, teacherClosed: mine.map(function (c) { var cl = lcClosedOf_(c); return cl ? { name: String(c.ClassName || '') + (cellToText_(c.Period) ? ' · Period ' + cellToText_(c.Period) : ''), at: cl.at } : null; }).filter(Boolean) };
  }
  var cl = lcStudentClosed_(email);
  return { ok: true, closed: !!cl, at: cl ? cl.at : '' };
}
