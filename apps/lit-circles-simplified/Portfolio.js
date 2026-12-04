// ============================================================================
// Portfolio.gs -- one student's work in Lit Circles, for the Portfolio app (2026-11-26a; 2026-11-30a fix; 2026-12-01a own words).
// The Portfolio project adds this app as a LIBRARY (Development mode, like the Marking Inbox) and calls
// portfolioWork(email). It only reads; nothing in the app calls it.
// Same file in Lit Circles, Hunger Games Lit Circles and Lit Circles (Simplified).
//
// Pieces, per week: the Step 1 submission the student turned in (journal, hybrid moments, or two reading
// strategies) and the Step 4 reflection. Marks and comments are what the student sees on their Feedback page
// (lcStudentTeacherFeedback_: only what was pushed to Canvas). Peer ratings are left out.
// ============================================================================

var PORTFOLIO_API = 1;
var PF_LC_STRATEGIES = {"summarizer":{"label":"Summarizer","fields":[["summary","Summary"],["keyPoint1","Key Point or Event 1 (Pg #)"],["keyPoint2","Key Point or Event 2 (Pg #)"],["keyPoint3","Key Point or Event 3 (Pg #)"],["keyPoint4","Key Point or Event 4 (Pg #)"],["keyPoint5","Key Point or Event 5 (Pg #)"],["keyPoint6","Key Point or Event 6 (Pg #)"],["keyPoint7","Key Point or Event 7 (Pg #)"]]},"researcher":{"label":"Researcher","fields":[["topic1","Research Area #1"],["findings1","What I found (Area #1)"],["topic2","Research Area #2"],["findings2","What I found (Area #2)"],["sourceLinks","Sources"],["reflection","Why this research helped me understand the book"]]},"connector":{"label":"Connector","fields":[["connection","Connection"]]},"questioner":{"label":"Questioner","fields":[["question","Question"]]},"literaryLuminary":{"label":"Literary Luminary","fields":[["pageNumber","Page Number"],["passage","Passage"],["whyMatters","Why it Matters"]]},"predictor":{"label":"Predictor","fields":[["prediction","Prediction"],["reason","Reasons for Prediction"],["whatHappened","What actually happened"]]},"inferences":{"label":"Making Inferences with Fiction","fields":[["summary","Summary"],["inference","I infer that…"]],"rows":["Dialogue between characters","Actions","Conflict / Problem","Setting","Inner Thoughts","Decisions"]},"illustrator":{"label":"Character Analysis","fields":[["character","Character name"],["scene1","Scene #1"],["reveals1","What this scene reveals"],["scene2","Scene #2"],["reveals2","What this scene reveals"],["scene3","Scene #3"],["reveals3","What this scene reveals"],["change","How this character changed"]]}};
var PF_LC_PATHWAY = { strategies: 'Two Reading Strategies', hybrid: 'Hybrid Reading', journal: 'Reader’s Journal' };
var PF_LC_QUESTIONS = { strengthFromFeedback: 'What my peers said I did well', growthFromFeedback: 'Peer feedback I will act on', selfCompare: 'Comparing their feedback with my own view',
  feedbackPattern: 'A pattern I notice about myself in discussions', growthOverTime: 'How I changed from Week 1 to Week 4', impactfulFeedback: 'The feedback that had the biggest impact', readingGrowth: 'How my reading work changed my understanding', eq: 'The Essential Question' };

function portfolioWork(email) {
  var e = normEmail_(email), out = { ok: true, api: PORTFOLIO_API, version: LC_APP_VERSION, app: { name: 'Lit Circles', icon: '📚', accent: '#2f5d50' }, name: '', pieces: [] };
  if (!e) return out;
  var classes = lcEnrollmentsForStudent_(e); if (!classes.length) return out;
  lcSheetObjects_(LC_PLATFORM_SHEETS.ENROLL).forEach(function (x) { if (normEmail_(x.StudentEmail) === e && !out.name) out.name = cellToText_(x.StudentName); });
  var label = '';
  lcSheetObjects_(LC_PLATFORM_SHEETS.CLASSES).forEach(function (c) { if (!label && classes.indexOf(String(c.ClassId)) >= 0) label = cellToText_(c.ClassName) + (String(c.Period || '').trim() ? ' · Period ' + String(c.Period).trim() : ''); });
  try { out.pieces = pfLcPieces_(e, label || 'Lit Circles'); }
  catch (err) { out.pieces = [{ key: 'err:lc', error: String(err && err.message || err), classLabel: label }]; }
  return out;
}
function portfolioOpenFile() { return false; }

/** A Step 4 reflection row as text parts (null when unreadable). */
function pfLcReflParts_(r) {
  var joined = String(r.Answers || '');
  ['Answers2', 'Answers3', 'Answers4', 'Answers5'].forEach(function (k) { if (r[k]) joined += String(r[k]).replace(/^\u200b/, ''); });
  var a = lcReflectionAnswers_(joined); if (a.unreadable) return null;
  var parts = Object.keys(a.answers).map(function (k) { var t = pfT_(a.answers[k], 6000); return t ? { label: PF_LC_QUESTIONS[k] || k.replace(/([a-z])([A-Z])/g, '$1 $2'), text: t } : null; }).filter(Boolean);
  var goal = pfT_(r.Goal, 2000); if (goal) parts.push({ label: 'My goal', text: goal });
  return parts;
}
/** A discussion self-assessment row (ratings 5/4/3/1) as a table part, or null. */
function pfLcSelf_(r) {
  var rows = [['Participation', r.Participation], ['Leadership', r.Leadership], ['Active Engagement', r.ActiveEngagement]].filter(function (x) { return String(x[1] || '').trim(); })
    .map(function (x) { return [x[0], String(x[1]).trim() + ' / 5']; });
  return rows.length ? { label: 'Discussion self-assessment', cols: ['Criterion', 'Self-score'], rows: rows, mine: true } : null;
}
function pfWords_(t) { var m = String(t || '').match(/[A-Za-z0-9À-ɏʻ'’-]+/g); return m ? m.length : 0; }
function pfT_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\r\n?/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim().slice(0, n || 6000); }
/** Rich-text journal HTML as plain text with its paragraphs. */
function pfPlain_(html, n) {
  var s = String(html == null ? '' : html);
  if (!/[<&]/.test(s)) return pfT_(s, n);
  s = s.replace(/<\s*(br)\s*\/?>/gi, '\n').replace(/<\/\s*(p|div|li|h[1-6]|blockquote)\s*>/gi, '\n\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '’').replace(/&amp;/g, '&');
  return pfT_(s.replace(/[ \t]+\n/g, '\n'), n);
}
function pfMins_(c) { return c && c.activeMs ? Math.round(Number(c.activeMs) / 60000) : 0; }

function pfLcPieces_(email, classLabel) {
  // 2026-11-30a: Groups is a student tab, not a platform tab. lcSheetObjects_ looks up platform headers, so on a
  // fresh run (no tab cached yet) it threw and every student got no Lit Circle pieces.
  var books = {}; lcAllRows_(groupsSheet_()).forEach(function (g) { books[String(g.GroupId)] = cellToText_(g.BookTitle); });
  var fb = {}; try { fb = lcStudentTeacherFeedback_(email) || {}; } catch (e) { fb = {}; }
  var fbOf = function (w, stage) { return (fb[w] || []).filter(function (x) { return x.stage === stage; })[0] || null; };
  var clocks = {}, wsh = getSheet_(SHEET_NAMES.WSTATS, LC_SHEET_HEADERS.WritingStats);
  lcReadRows_(wsh, lcFindRowNumbers_(wsh, 'Email', email)).forEach(function (r) { clocks[String(r.GroupId) + '|' + Number(r.Week)] = lcWsParse_(r).clocks; });
  var backups = {}, bsh = getSheet_(SHEET_NAMES.BACKUP, LC_SHEET_HEADERS.WorkBackups);
  lcReadRows_(bsh, lcFindRowNumbers_(bsh, 'Email', email)).forEach(function (r) { var k = String(r.GroupId) + '|' + Number(r.Week); backups[k] = (backups[k] || 0) + 1; });
  var out = [];
  // 2026-12-01a: the week's discussion self-assessment and Step 4 reflection ride on the week's pieces (mine:true, shown openly).
  var selfBy = {}, ssh = selfAssessSheet_();
  lcReadRows_(ssh, lcFindRowNumbers_(ssh, 'Email', email)).forEach(function (r) { var p = pfLcSelf_(r); if (p) selfBy[String(r.GroupId) + '|' + Number(r.Week)] = p; });
  var rsh = getSheet_(SHEET_NAMES.REFLECT, LC_SHEET_HEADERS.Reflections), reflRows = lcReadRows_(rsh, lcFindRowNumbers_(rsh, 'Email', email)), reflBy = {};
  reflRows.forEach(function (r) { if (!r.SubmittedAt) return; var ps = pfLcReflParts_(r); if (ps && ps.length) reflBy[String(r.GroupId) + '|' + Number(r.Week)] = ps; });
  var sh = getSheet_(SHEET_NAMES.WORK, LC_SHEET_HEADERS.WeeklyWork);
  lcReadRows_(sh, lcFindRowNumbers_(sh, 'Email', email)).forEach(function (r) {
    if (!r.SubmittedAt || !r.PrepType) return;
    var w = Number(r.Week), gid = String(r.GroupId), d = lcParseDataRec_(r); if (!d || d._unreadable) return;
    var type = String(r.PrepType), book = books[gid] || 'Our book', parts = [], main = null;
    if (type === 'journal') main = { label: 'My reader’s journal', text: pfPlain_(d.journalText, 30000) };
    else if (type === 'hybrid') (d.hybridMoments || []).forEach(function (m, i) { var t = pfPlain_(m, 8000); if (t) parts.push({ label: 'Moment ' + (i + 1), text: t }); });
    else {
      var choices = String(r.Choices || '').split(/[,|]/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (!choices.length) choices = Object.keys(d).filter(function (k) { return PF_LC_STRATEGIES[k]; });
      choices.forEach(function (k) {
        var def = PF_LC_STRATEGIES[k] || { label: k, fields: [] }, v = d[k] || {};
        if (Array.isArray(v.items)) {
          var cols = def.fields.map(function (f) { return f[1]; }), rows = v.items.map(function (it, i) {
            var cells = def.fields.map(function (f) { return pfT_(it && it[f[0]], 1500); });
            return cells.some(Boolean) ? (def.rows ? [def.rows[i] || '#' + (i + 1)].concat(cells) : cells) : null;
          }).filter(Boolean);
          if (rows.length) parts.push({ label: def.label, cols: def.rows ? [''].concat(cols) : cols, rows: rows });
        } else {
          def.fields.forEach(function (f) { var t = pfT_(v[f[0]], 6000); if (t) parts.push({ label: def.label + ' · ' + f[1], text: t }); });
          if (pfT_(v.helped)) parts.push({ label: def.label + ' · How this helped me', text: pfT_(v.helped) });
        }
      });
    }
    if (!main) { parts.forEach(function (p) { if (p.text && (!main || p.text.length > main.text.length)) main = p; }); parts = parts.filter(function (p) { return p !== main; }); }
    if ((!main || !main.text) && !parts.length) return;
    var own = (reflBy[gid + '|' + w] || []).map(function (p) { return { label: p.label, text: p.text, mine: true }; }).slice(0, 8).concat(selfBy[gid + '|' + w] ? [selfBy[gid + '|' + w]] : []);
    parts = own.concat(parts.slice(0, 24 - own.length));
    var g = fbOf(w, 'submission'), c = (clocks[gid + '|' + w] || {}).s1;
    out.push({ key: gid + ':w' + w + '_submission', classLabel: classLabel, unit: book + ' · Week ' + w, activity: 'Lit Circle Submission', icon: '📚',
      title: book + ': ' + (PF_LC_PATHWAY[type] || 'Submission') + ', Week ' + w, at: lcIsoValue_(r.SubmittedAt),
      main: main && main.text ? { label: main.label, text: main.text, poem: false } : null, parts: parts.slice(0, 24), draft: null,
      stats: { words: pfWords_((main ? main.text : '') + ' ' + parts.map(function (p) { return p.text || (p.rows || []).join(' '); }).join(' ')), draftWords: 0, minutes: pfMins_(c), sittings: c ? Number(c.sessions) || 0 : 0, versions: backups[gid + '|' + w] || 0 },
      grade: g && g.score !== undefined ? { score: g.score, max: g.max } : null, comment: g && g.comment ? pfT_(g.comment, 4000) : '', notes: [] });
  });
  reflRows.forEach(function (r) {
    if (!r.SubmittedAt) return;
    var w = Number(r.Week), gid = String(r.GroupId);
    var parts = pfLcReflParts_(r); if (!parts || !parts.length) return;
    var main = null; parts.forEach(function (p) { if (!main || p.text.length > main.text.length) main = p; });
    var g = fbOf(w, 'reflection'), c = (clocks[gid + '|' + w] || {}).s4, book = books[gid] || 'Our book';
    out.push({ key: gid + ':w' + w + '_reflection', classLabel: classLabel, unit: book + ' · Week ' + w, activity: 'Reflection', icon: '🪞',
      title: (w === 4 ? 'Looking back on ' : 'Reflection on ') + book + (w === 4 ? '' : ', Week ' + w), at: lcIsoValue_(r.SubmittedAt),
      main: { label: main.label, text: main.text, poem: false }, parts: (selfBy[gid + '|' + w] ? [selfBy[gid + '|' + w]] : []).concat(parts.filter(function (p) { return p !== main; })), draft: null,
      stats: { words: pfWords_(parts.map(function (p) { return p.text; }).join(' ')), draftWords: 0, minutes: pfMins_(c), sittings: c ? Number(c.sessions) || 0 : 0, versions: 0 },
      grade: g && g.score !== undefined ? { score: g.score, max: g.max } : null, comment: g && g.comment ? pfT_(g.comment, 4000) : '', notes: [] });
  });
  out.sort(function (a, b) { return String(b.at || '') < String(a.at || '') ? -1 : 1; });
  return out;
}
