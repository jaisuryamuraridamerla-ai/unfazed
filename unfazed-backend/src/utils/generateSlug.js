const RESERVED = ['api', 'login', 'register', 'dashboard', 'og', 'uploads', 'admin', 'portal', 'pricing', 'therapist', 'client'];

function slugify(input = '') {
  return String(input)
    .toLowerCase()
    .replace(/^dr\.?\s+/, 'dr-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function isValidSlug(slug) {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && slug.length >= 3 && slug.length <= 40 && !RESERVED.includes(slug);
}

// Lazy-required so this file can be unit-tested without a database
async function isSlugAvailable(slug, excludeId) {
  if (!isValidSlug(slug)) return false;
  const Therapist = require('../models/Therapist');
  const q = { slug };
  if (excludeId) q._id = { $ne: excludeId };
  return !(await Therapist.exists(q));
}

// "Dr. Sharma" -> dr-sharma, then dr-sharma-2, dr-sharma-3 ... until free
async function generateUniqueSlug(base, excludeId) {
  let root = slugify(base) || 'therapist';
  if (root.length < 3) root = `${root}-therapist`;
  if (RESERVED.includes(root)) root = `${root}-1`;
  let candidate = root;
  let n = 2;
  while (!(await isSlugAvailable(candidate, excludeId))) {
    candidate = `${root}-${n++}`;
  }
  return candidate;
}

module.exports = { slugify, isValidSlug, isSlugAvailable, generateUniqueSlug, RESERVED };
