// ============================================================================
// Closing.gs -- "Closed to new work" (2026-11-12, from the Marking Inbox).
// Jaben: "allow the tile to no longer accept any submissions - create a toggle."
// Per class, a Script Property BR_CLOSED::<classId> = {at, by} (Bell Ringers classes have no settings
// column, and this keeps the sheet untouched). While it is set, a student's draft saves, submissions and
// image uploads for that class are refused with BR_CLOSED_MSG_; reading is unchanged. The page shows it
// with ClosedGuard.html (added after Index by doGet). Teachers are never closed out. Nothing is deleted.
// ============================================================================

const BR_CLOSED_PROP_ = 'BR_CLOSED::';
const BR_CLOSED_MSG_ = 'Your teacher has closed Bell Ringers to new work, so this wasn’t saved. You can still read your work and your teacher’s feedback. Your writing is still on this page.';

function brClosedOf_(classId) {
  try {
    const v = PropertiesService.getScriptProperties().getProperty(BR_CLOSED_PROP_ + String(classId || ''));
    const o = v ? JSON.parse(v) : null;
    return o && o.at ? o : null;
  } catch (e) { return null; }
}
function brAssertOpen_(classId) { if (brClosedOf_(classId)) throw new Error(BR_CLOSED_MSG_); }

/** Teacher: close or reopen one class. payload: {classId, closed} */
function setBrClassClosed(payload) {
  payload = payload || {};
  const ss = brDb_(), teacher = brRequireTeacher_(ss), cls = brOwnedClass_(ss, payload.classId, teacher), key = BR_CLOSED_PROP_ + cls.classId;
  const p = PropertiesService.getScriptProperties();
  if (payload.closed === true) { if (!brClosedOf_(cls.classId)) p.setProperty(key, JSON.stringify({ at: new Date().toISOString(), by: teacher.email })); }
  else p.deleteProperty(key);
  return brSafe_({ ok: true, classId: cls.classId, closed: brClosedOf_(cls.classId) });
}

/** For ClosedGuard.html. A student is closed out when every class they are in is closed; a teacher gets their closed classes. */
function getClosedToWork() {
  let email = '';
  try { email = brRequireEmail_(); } catch (e) { return { ok: true, closed: false }; }
  const ss = brDb_();
  let teacher = null;
  try { teacher = brRequireTeacher_(ss); } catch (e) { teacher = null; }
  if (teacher) {
    return { ok: true, closed: false, teacherClosed: brTeacherClasses_(ss, teacher.email, false).map(function (c) {
      const cl = brClosedOf_(c.classId);
      return cl ? { name: String(c.className || '') + (c.period ? ' · Period ' + c.period : ''), at: cl.at } : null;
    }).filter(Boolean) };
  }
  const classes = brStudentClasses_(ss, email);
  if (!classes.length) return { ok: true, closed: false };
  let first = null;
  for (let i = 0; i < classes.length; i++) { const cl = brClosedOf_(classes[i].classId); if (!cl) return { ok: true, closed: false }; if (!first) first = cl; }
  return { ok: true, closed: true, at: first.at };
}
