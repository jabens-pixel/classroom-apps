// ============================================================================
// MarkingInbox.gs -- Memoir's "to grade" counts for the Marking Inbox (one page for every app).
// The Marking Inbox loads this app as a LIBRARY (Development mode) and calls these functions. Nothing
// here runs for students; the summary writes nothing (only the switch does). Counts come from getGradingHubSummary, the function the
// Grading card's tiles are drawn from, so the inbox can't disagree with the dashboard: a piece left out
// for the whole class counts 0 (as on the card), redos are the card's "↻" count.
// api 2 (2026-11-29a): each class row has `closed`, and markingInboxSetClosed is the tile's "Taking new work" switch (Closing.js).
// ============================================================================

const MARKING_INBOX_API = 2;

function markingInboxSummary() {
  const me = requireTeacher_(), email = norm_(me.email);
  const classes = getTeacherClasses_(email, me.role === 'admin').map(function (c) {
    const row = { classId: c.classId, className: String(c.className || ''), period: String(c.period || ''), teacherEmail: norm_(c.teacherEmail), mine: norm_(c.teacherEmail) === email,
      toGrade: 0, redos: 0, students: 0, realStudents: 0, items: [], closed: null, error: '' };
    try {
      const st = parseJson_(c.settingsJson, {}) || {};
      row.closed = st.closed && st.closed.at ? { at: st.closed.at, by: st.closed.by || '' } : null;
      const hub = getGradingHubSummary({ classId: c.classId });
      row.students = row.realStudents = Number(hub.totalStudents || 0);
      row.toGrade = Number(hub.needsGradingTotal || 0); row.redos = Number(hub.needsRegradeTotal || 0);
      (hub.drafting || []).concat(hub.finished || []).forEach(function (t) {
        if (t && !t.allExcluded && t.needsGrading) row.items.push({ key: 'memoir:' + t.key, label: t.label || MEMOIR_GRADE_LABELS[t.key] || t.key, toGrade: Number(t.needsGrading), redos: Number(t.needsRegrade || 0) });
      });
    } catch (err) { row.error = String(err && err.message || err); }
    return row;
  });
  return { ok: true, api: MARKING_INBOX_API, version: MEMOIR_APP_VERSION, teacher: email, countedAt: new Date().toISOString(), classes: classes };
}

/** Memoir keeps the teacher's last class in the browser, so "Grade →" just opens the app. */
function markingInboxOpenClass(classId) { requireTeacher_(); return { ok: true, classId: String(classId || '') }; }

/** The tile's "Taking new work" switch: closes (true) or reopens every class this teacher owns in Memoir. */
function markingInboxSetClosed(closed) {
  const me = requireTeacher_();
  getTeacherClasses_(norm_(me.email), false).forEach(function (c) { setClassClosed({ classId: c.classId, closed: closed === true }); });
  return markingInboxSummary();
}
