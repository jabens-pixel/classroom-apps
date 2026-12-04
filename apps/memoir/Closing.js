// ============================================================================
// Closing.gs -- "Closed to new work" (Memoir 2026-11-29a, from the Marking Inbox; same rule as Macbeth and
// Short Story Lab, 2026-11-12). Per class: settings.closed = { at, by }. While it is set, an enrolled student's
// writes for that class (saveStudentState, Lead Share posts and replies, turning in the poster, the AI helpers)
// are refused with CLOSED_MSG_; reading is unchanged. The page shows it with ClosedGuard.html (banner,
// read-only boxes). Teachers are never closed out. Nothing is deleted; opening it again puts everything back.
// The switch is on the Marking Inbox tile (markingInboxSetClosed in MarkingInbox.js).
// ============================================================================

const CLOSED_MSG_ = 'Your teacher has closed this unit, so it isn’t open for new work. You can still read your work and your teacher’s feedback. Your writing is still on this page and in this browser.';

function classClosed_(classId) {
  const k = getClass_(String(classId || ''));
  if (!k || !truthy_(k.active)) return null;
  const s = parseJson_(k.settingsJson, {}) || {};
  return s.closed && s.closed.at ? s.closed : null;
}
function assertClassOpen_(classId) { if (classClosed_(classId)) throw new Error(CLOSED_MSG_); }

/** Teacher: close or reopen one class. payload: {classId, closed} */
function setClassClosed(payload) {
  payload = payload || {};
  const classId = String(payload.classId || ''), on = payload.closed === true;
  const ctx = managedClass_(classId);
  const raw = ctx.klass.settingsJson;
  if (String(raw || '').trim() && parseJson_(raw, null) === null) throw new Error('This class’s settings could not be read, so nothing was changed.');
  // updateClassSettings_ re-reads the stored settings inside the lock and changes only `closed`.
  const settings = updateClassSettings_(classId, function (s) {
    if (on) { if (!(s.closed && s.closed.at)) s.closed = { at: new Date().toISOString(), by: norm_(ctx.me.email) }; }
    else delete s.closed;
  });
  return { ok: true, classId: classId, closed: settings.closed || null };
}

/** For ClosedGuard.html: a student is closed out when every class they are in is closed. A teacher gets their closed classes. */
function getClosedToWork() {
  const email = currentEmail_();
  if (!email) return { ok: true, closed: false };
  const role = roleFor_(email);
  if (role === 'teacher' || role === 'admin') {
    return { ok: true, closed: false, teacherClosed: getTeacherClasses_(email, false).map(function (c) {
      const cl = classClosed_(c.classId);
      return cl ? { name: String(c.className || '') + (String(c.period || '') ? ' · Period ' + c.period : ''), at: cl.at } : null;
    }).filter(Boolean) };
  }
  const classes = getStudentClasses_(email);
  if (!classes.length) return { ok: true, closed: false };
  let first = null;
  for (let i = 0; i < classes.length; i++) { const cl = classClosed_(classes[i].classId); if (!cl) return { ok: true, closed: false }; if (!first) first = cl; }
  return { ok: true, closed: true, at: first.at };
}
