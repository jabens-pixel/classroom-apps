// StudentButton.js — 2026-12-03a. The same file in Lit Circles, Hunger Games Lit Circles and Lit Circles (Simplified).
//
// The teacher's Student button (top bar) opens the student page of the class open on the dashboard straight
// away, under the teacher's own account: no sign-in form, join code, name or group setup (as in
// Commercial & PSA Studio).
//
// How: the teacher gets a practice group of their own for that class ("TEACHER-PREVIEW-<classId>"), made the
// first time and reused after that. It reads the book most of the class reads (and that group's weekly
// reading), or "Your class's book" until a group has set one up. The teacher is never enrolled, so the
// practice group and anything typed in it never reach the roster, grading tiles, gradebook, Canvas,
// the share page or the portfolio (all of them start from the class enrolment list). Real students never see it.
// One class at a time: opening another class's Student view moves the teacher to that class's practice
// group, so findGroupByEmail_ always finds the right one; work typed in each class's practice group is kept.
// A group the teacher set up by hand before this release is left alone and is the one they see.

var LC_PREVIEW_PREFIX = 'TEACHER-PREVIEW-';
var LC_PREVIEW_BOOK = 'Your class’s book';

/** Teacher only. payload: {classId}. Returns the same state getState returns, plus teacherPreview. */
function openLiteratureStudentViewForTeacher(payload) {
  payload = payload || {};
  var t = lcRequireTeacher_(), classId = String(payload.classId || '');
  if (!classId || !lcTeacherOwnsClass_(classId, t)) throw new Error('Class not found or access denied.');
  withLock_(function () { lcTeacherPreviewGroup_(t.email, classId); });
  lcInvalidateGroups_();
  var s = getState(t.email);
  s.teacherPreview = { classId: classId };
  return s;
}

function lcIsPreviewGroupId_(gid) { return String(gid || '').indexOf(LC_PREVIEW_PREFIX) === 0; }

/** The book (and weekly reading) most of this class's real students read; demo groups only when there are no others. */
function lcClassMainBook_(classId) {
  var enrolled = {}, demo = {};
  lcEnrollments_(classId).forEach(function (e) { var em = normEmail_(e.StudentEmail); if (lcIsDemoEmail_(em)) demo[em] = true; else enrolled[em] = true; });
  function pick(wanted) {
    var tally = {}, best = null;
    lcGroupRows_().forEach(function (gr) {
      if (lcIsPreviewGroupId_(gr.values[0])) return;
      var g = rowToGroup_(gr.values), n = g.memberEmails.filter(function (m) { return wanted[normEmail_(m)]; }).length;
      if (!n || !String(g.bookTitle || '').trim()) return;
      var k = lcBookKey_(g.bookTitle);
      if (!tally[k]) tally[k] = { n: 0, group: g };
      tally[k].n += n;
      // the reading schedule from the group of that book that filled in the most weeks
      var filled = g.weekReading.filter(function (r) { return String(r || '').trim(); }).length;
      if (filled > tally[k].group.weekReading.filter(function (r) { return String(r || '').trim(); }).length) tally[k].group = g;
    });
    Object.keys(tally).forEach(function (k) { if (!best || tally[k].n > best.n) best = tally[k]; });
    return best ? { title: String(best.group.bookTitle), reading: best.group.weekReading.slice(0, 4) } : null;
  }
  return pick(enrolled) || pick(demo) || { title: LC_PREVIEW_BOOK, reading: ['', '', '', ''] };
}

/** Puts the teacher in this class's practice group (made the first time). Call inside withLock_. */
function lcTeacherPreviewGroup_(email, classId) {
  email = normEmail_(email);
  lcInvalidateGroups_();
  var gid = LC_PREVIEW_PREFIX + classId, mine = findGroupByEmail_(email);
  if (mine && !lcIsPreviewGroupId_(mine.groupId)) return mine; // set up by hand: theirs to keep

  // Out of every other class's practice group (their work there is kept), so this one is found.
  lcGroupRows_().forEach(function (gr) {
    var id = String(gr.values[0]);
    if (!lcIsPreviewGroupId_(id) || id === gid) return;
    if (rowToGroup_(gr.values).memberEmails.some(function (m) { return normEmail_(m) === email; })) lcRemoveStudentFromGroup_(id, email);
  });
  lcInvalidateGroups_();

  var rec = lcGroupRowById_(gid), book = null;
  if (!rec) {
    book = lcClassMainBook_(classId);
    var sh = groupsSheet_(), row = sh.getLastRow() + 1, r = book.reading;
    sh.getRange(row, 2).setNumberFormat('@'); sh.getRange(row, 4, 1, 4).setNumberFormat('@');
    sh.getRange(row, 1, 1, 8).setValues([[gid, book.title, email, String(r[0] || ''), String(r[1] || ''), String(r[2] || ''), String(r[3] || ''), new Date()]]);
    lcInvalidateGroups_();
    return lcGroupRowById_(gid).group;
  }
  if (rec.group.memberEmails.map(normEmail_).join(',') !== email) lcSetGroupMembersById_(gid, [email]);
  // Made before anyone in the class had a book: take the class's book now that there is one.
  if (String(rec.values[1]).replace(/^'/, '') === LC_PREVIEW_BOOK) { // the cell itself (Hunger Games maps every title to one of its books)
    book = lcClassMainBook_(classId);
    if (book.title !== LC_PREVIEW_BOOK) {
      var r2 = book.reading;
      rec.sheet.getRange(rec.row, 2).setNumberFormat('@'); rec.sheet.getRange(rec.row, 4, 1, 4).setNumberFormat('@');
      rec.sheet.getRange(rec.row, 2).setValue(book.title);
      rec.sheet.getRange(rec.row, 4, 1, 4).setValues([[String(r2[0] || ''), String(r2[1] || ''), String(r2[2] || ''), String(r2[3] || '')]]);
    }
  }
  lcInvalidateGroups_();
  return lcGroupRowById_(gid).group;
}
