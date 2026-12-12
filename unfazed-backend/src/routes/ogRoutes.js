// Social crawlers (WhatsApp, LinkedIn, Facebook) do not run JavaScript, so a
// React-only page cannot give them Open Graph tags. Share the /og/<slug> URL
// instead: it serves the tags and immediately redirects humans to the real page.
const router = require('express').Router();
const Therapist = require('../models/Therapist');
const h = require('../utils/asyncHandler');

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

router.get(
  '/:slug',
  h(async (req, res) => {
    const t = await Therapist.findOne({ slug: req.params.slug.toLowerCase() });
    const client = process.env.CLIENT_URL || 'http://localhost:5173';
    if (!t) return res.redirect(client);
    const url = `${client}/${t.slug}`;
    const title = `${t.name} - ${t.title}`;
    const desc = (t.bio || `Book a session with ${t.name}`).slice(0, 200);
    res.type('html').send(`<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${t.photoUrl ? `<meta property="og:image" content="${esc(t.photoUrl)}">` : ''}
<meta name="twitter:card" content="summary">
<meta http-equiv="refresh" content="0; url=${esc(url)}">
</head><body><a href="${esc(url)}">${esc(title)}</a></body></html>`);
  })
);

module.exports = router;
