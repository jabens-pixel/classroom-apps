// ============================================================================
// Closing.gs -- "Closed to new work" (2026-11-12, from the Marking Inbox).
// Jaben: "allow the tile to no longer accept any submissions - create a toggle."
// Per class: settings.closed = { at, by }. While it is set, an enrolled student's writes for that class
// (saveStudentState, thesis posts and replies, ticking a teacher's note) are refused with CLOSED_MSG_;
// reading is unchanged. The page shows it with ClosedGuard.html (banner, read-only boxes).
// Teachers are never closed out. Nothing is deleted; opening it again puts everything back.
// Same file in Macbeth Curriculum and Short Story Lab.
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
  const me = requireTeacher_();
  payload = payload || {};
  const classId = String(payload.classId || ''), on = payload.closed === true;
  const klass = getClass_(classId);
  if (!klass) throw new Error('Class not found.');
  if (me.role !== 'admin' && norm_(klass.teacherEmail) !== norm_(me.email)) throw new Error('You do not manage this class.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = db_().getSheetByName('CLASSES');
    const values = sh.getDataRange().getValues(), headers = values[0];
    const col = headers.indexOf('settingsJson'), rowIndex = values.findIndex((r, i) => i > 0 && r[headers.indexOf('classId')] === classId);
    if (rowIndex < 1) throw new Error('Class not found.');
    const raw = values[rowIndex][col], s = parseJson_(raw, null);
    if (s === null && String(raw || '').trim()) throw new Error('This class’s settings could not be read, so nothing was changed.');
    const settings = s || {};
    if (on) { if (!(settings.closed && settings.closed.at)) settings.closed = { at: new Date().toISOString(), by: norm_(me.email) }; }
    else delete settings.closed;
    sh.getRange(rowIndex + 1, col + 1).setValue(JSON.stringify(settings));
    sh.getRange(rowIndex + 1, headers.indexOf('updatedAt') + 1).setValue(new Date().toISOString());
    return { ok: true, classId: classId, closed: settings.closed || null };
  } finally {
    lock.releaseLock();
  }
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
