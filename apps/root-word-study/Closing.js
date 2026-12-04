// ============================================================================
// Closing.gs -- "Closed to new work" (2026-11-12, from the Marking Inbox).
// Jaben: "allow the tile to no longer accept any submissions - create a toggle."
// Per class, a Script Property RW_CLOSED::<classId> = {at, by}. A student whose every active class is
// closed can still read their sentences and quiz results, but saving sentences, starting a quiz and
// answering a quiz are refused with RW_CLOSED_MSG_. ClosedGuard.html (added after the page by doGet)
// shows it. Teachers are never closed out. Nothing is deleted; opening it again restores everything.
// ============================================================================

var RW_CLOSED_PROP_ = 'RW_CLOSED::';
var RW_CLOSED_MSG_ = 'Your teacher has closed Root Word Study to new work, so this wasn’t saved. You can still read your sentences and quiz results.';

function rwClosedOf_(classId) {
  try {
    var v = PropertiesService.getScriptProperties().getProperty(RW_CLOSED_PROP_ + String(classId || ''));
    var o = v ? JSON.parse(v) : null;
    return o && o.at ? o : null;
  } catch (e) { return null; }
}
/** The student's closure, or null: closed only when EVERY active class they are in is closed. */
function rwStudentClosed_(email) {
  var classes = rwClassesForStudent_(email), first = null;
  if (!classes.length) return null;
  for (var i = 0; i < classes.length; i++) {
    var cl = rwClosedOf_(classes[i].ClassId || classes[i].classId); if (!cl) return null;
    if (!first) first = cl;
  }
  return first;
}
function rwAssertStudentOpen_(email) { if (rwStudentClosed_(email)) throw new Error(RW_CLOSED_MSG_); }

/** Teacher: close or reopen one class. payload: {classId, closed} */
function setRootClassClosed(payload) {
  payload = payload || {};
  var classId = String(payload.classId || ''), t = rwRequireClass_(classId), key = RW_CLOSED_PROP_ + classId, p = PropertiesService.getScriptProperties();
  if (payload.closed === true) { if (!rwClosedOf_(classId)) p.setProperty(key, JSON.stringify({ at: new Date().toISOString(), by: (t && t.teacher && t.teacher.email) || rwCurrentEmail_() })); }
  else p.deleteProperty(key);
  return { ok: true, classId: classId, closed: rwClosedOf_(classId) };
}

/** For ClosedGuard.html. */
function getClosedToWork() {
  var email = rwCurrentEmail_(); if (!email) return { ok: true, closed: false };
  var role = rwRoleOf_(email);
  if (role === 'teacher' || role === 'admin') {
    return { ok: true, closed: false, teacherClosed: rwPlatformRows_(RW_SHEETS.CLASSES).filter(function (c) { return rwTruth_(c.Active) && normalizeEmail_(c.TeacherEmail) === email; }).map(function (c) {
      var cl = rwClosedOf_(c.ClassId);
      return cl ? { name: rwText_(c.ClassName) + (rwText_(c.Period) ? ' · Period ' + rwText_(c.Period) : ''), at: cl.at } : null;
    }).filter(Boolean) };
  }
  var cl = rwStudentClosed_(email);
  return { ok: true, closed: !!cl, at: cl ? cl.at : '' };
}
