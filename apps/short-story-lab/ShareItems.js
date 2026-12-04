// ============================================================================
// Short Story Lab -- what the share page shows (2026-11-25e). The engine is SharePage.js (the same file in
// Design Thinking); the page itself is the public Share Page web app (AppScripts/share-page).
// One card per turned-in Final Draft: the student's story, by "First L.". A story has no title box, so a short
// first line that reads like a title (no full stop, followed by more lines) is used as the title; otherwise the
// card is called "A story by Ava L.". Drafts, revision notes, self-evaluations and grades are never shown.
// ============================================================================

var SHARE_ADAPTER = {
  app: { name: 'Short Story Lab', icon: '📖', noun: 'story', nouns: 'stories', title: 'Our Short Stories', accent: '#3d4f7a', kind: 'reading',
    intro: 'Short stories written by our students after a unit of reading and studying the craft of published short stories.',
    note: 'Only Final Drafts that were turned in are shown.' },
  teacher: function () { var t = requireTeacher_(); return { email: t.email, name: t.name || '', admin: t.role === 'admin' }; },
  classes: function (email, admin) {
    return getTeacherClasses_(email, admin).map(function (c) {
      var p = String(c.period || '').trim();
      return { id: String(c.classId), label: String(c.className || 'Class') + (p ? ' · ' + (/^\d+$/.test(p) ? 'Period ' + p : p) : '') };
    });
  },
  db: function () { return db_(); },
  items: function (classId, o) {
    var names = {}, order = [];
    sheetObjects_('ENROLL').forEach(function (r) {
      if (String(r.classId) !== String(classId) || !truthy_(r.active)) return;
      var e = norm_(r.studentEmail); if (names[e]) return;
      names[e] = String(r.studentName || '').trim() || displayNameFromEmail_(e); order.push(e);
    });
    var stories = {};
    sheetObjects_('WORK').forEach(function (row) {
      var e = norm_(row.studentEmail);
      if (String(row.classId) !== String(classId) || !names[e]) return;
      var st = workState_(row), w = (st && st.writing) || {}, text = shText_(w.finalText, 60000);
      if (!text || !explicitSubmission_(st, 'finalDraft', 'finalDraft')) return;
      stories[e] = text;
    });
    return order.filter(function (e) { return stories[e]; }).sort(function (a, b) { return names[a].localeCompare(names[b]); }).map(function (e) {
      var short = shShortName_(names[e]), parts = sslStoryTitle_(stories[e]);
      return { id: shMd5_(classId + '|' + e + '|story').slice(0, 10), title: parts.title || 'A story by ' + short, by: [short],
        text: parts.text, textKind: 'prose' };
    });
  }
};
/** {title, text}: a first line of at most 80 characters, without a full stop at the end, with more lines after it. */
function sslStoryTitle_(text) {
  var lines = String(text || '').split('\n'), first = String(lines[0] || '').trim(), rest = lines.slice(1).join('\n').trim();
  if (first && rest && first.length <= 80 && !/[.!?,;:"”’]$/.test(first) && first.split(/\s+/).length <= 12) return { title: first.replace(/^#+\s*/, ''), text: rest };
  return { title: '', text: String(text || '').trim() };
}
