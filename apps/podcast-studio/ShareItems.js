// ============================================================================
// Podcast Studio -- what the share page shows (2026-11-25d). The engine is Showcase.js (the same file in every app).
// One card per turned-in episode (crews share one card): the cover, the show and episode titles, the teaser and the
// episode link, makers as "First L.". Demo students' episodes are never shown.
// ============================================================================

var PC_SHARE_APP = {
  kind: 'media',
  name: 'Podcast Studio', icon: '🎙️', noun: 'episode', nouns: 'episodes', title: 'Podcast Showcase', accent: '#9a3b52',
  intro: 'Podcast episodes made by our students. Press an episode to listen or watch (it opens in a new tab).',
  note: 'Episode links play only if students shared them so anyone with the link can view (in Canva: Share → “Anyone with the link”).',
  schoolLink: true
};

/** The finished episodes as cards. o.art: the covers too (big; only when the page is built). */
function pcShareItems_(classId, o) {
  o = o || {};
  var eps = pcPartyEpisodes_(classId).filter(function (ep) { return !ep.demo; }), imgs = o.art && eps.length ? pcCoverImages_(classId) : {};
  var real = {}; pcRoster_(classId).forEach(function (s) { if (!s.demo) real[s.name] = true; });
  return eps.map(function (ep) {
    var link = pcShareUrl_(ep.link);
    return { id: ep.id, title: ep.show || ep.title || 'Untitled show', sub: ep.show && ep.title && ep.title !== ep.show ? ep.title : '',
      tagline: pcShareText_(ep.tagline, 200), text: pcShareText_(ep.notes, 600),
      by: (ep.names || []).filter(function (n) { return real[n]; }).map(pcShortName_),
      meta: ep.length ? [ep.length] : [],
      link: link ? { url: link, label: ep.medium === 'video' ? 'Watch the episode' : 'Listen to the episode' } : null,
      art: o.art ? pcPartyArt_(ep, imgs) : null };
  });
}

// ---------- the school-only showcase page inside the app (2026-11-19a links: ?showcase=<token>) ----------
// Kept so links sent to colleagues before the share page keep working. Same token as the share page.

var PC_SHOWCASE_OFF_MSG = 'This podcast showcase isn’t shared right now. Ask the teacher who sent the link.';
/** Episodes as a colleague sees them: no emails, demo students left out, makers as "First L." */
function pcShowcaseEpisodes_(classId) {
  var eps = pcPartyEpisodes_(classId).filter(function (ep) { return !ep.demo; });
  var imgs = eps.length ? pcCoverImages_(classId) : {};
  return eps.map(function (ep) {
    return { id: ep.id, show: ep.show, tagline: ep.tagline, title: ep.title, link: ep.link, medium: ep.medium, length: ep.length, notes: ep.notes,
      names: (ep.names || []).map(pcShortName_), art: pcPartyArt_(ep, imgs) };
  });
}
/** Anyone signed in at school with the link: the showcase's title and its classes (episodes come per class). */
function pcShowcaseOpen_(token) {
  if (!pcSessionEmail_()) throw new Error('Sign in with your school Google account to see this showcase.');
  var sc = pcShowcaseRead_(token);
  if (!sc) throw new Error('This showcase link doesn’t work any more. Ask the teacher who shared it for the new link.');
  if (!sc.on) throw new Error(PC_SHOWCASE_OFF_MSG);
  var allowed = {}; pcShowcaseClassesOf_(sc.owner).forEach(function (k) { allowed[String(k.ClassId)] = k; });
  var classes = (sc.classIds || []).map(function (id) { return allowed[String(id)]; }).filter(Boolean);
  if (!classes.length) throw new Error(PC_SHOWCASE_OFF_MSG);
  return { sc: sc, classes: classes };
}
function getShowcase(payload) {
  payload = payload || {}; var o = pcShowcaseOpen_(payload.token), u = pcUser_(o.sc.owner);
  return { ok: true, title: o.sc.title || PC_SHARE_APP.title, teacher: u ? pcCellText_(u.Name) : '',
    classes: o.classes.map(function (k) { return { classId: String(k.ClassId), label: pcShowcaseClassLabel_(k) }; }) };
}
function getShowcaseClass(payload) {
  payload = payload || {}; var o = pcShowcaseOpen_(payload.token), id = String(payload.classId || '');
  var k = o.classes.filter(function (x) { return String(x.ClassId) === id; })[0];
  if (!k) throw new Error('That class isn’t in this showcase.');
  var hidden = o.sc.hidden || {};
  return { ok: true, classId: id, label: pcShowcaseClassLabel_(k), episodes: pcShowcaseEpisodes_(id).filter(function (ep) { return !hidden[ep.id]; }) };
}
