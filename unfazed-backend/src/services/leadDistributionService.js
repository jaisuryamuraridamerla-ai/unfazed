const Therapist = require('../models/Therapist');
const Lead = require('../models/Lead');
const entitlementService = require('./entitlementService');

const DAY = 24 * 3600 * 1000;

// Higher score = better match. Pure function (easy to test).
function scoreTherapist(therapist, lead, recentLeadCount) {
  const concern = (lead.concern || '').toLowerCase();
  const lang = (lead.language || '').toLowerCase();
  let score = 0;
  if (concern && therapist.specializations.some((s) => s.toLowerCase().includes(concern) || concern.includes(s.toLowerCase()))) score += 10;
  if (lang && therapist.languages.some((l) => l.toLowerCase() === lang)) score += 5;
  return score - recentLeadCount * 0.5; // spread leads fairly: fewer recent leads wins ties
}

// Assigns a directory enquiry to the best available therapist whose plan includes leads.
async function distribute(lead) {
  const candidates = await Therapist.find({ acceptingLeads: true });
  const eligible = [];
  for (const t of candidates) {
    const access = await entitlementService.canAccess(t._id, 'leads');
    if (access.allowed) eligible.push(t);
  }
  if (!eligible.length) {
    lead.status = 'unassigned';
    await lead.save();
    return null;
  }
  const since = new Date(Date.now() - 30 * DAY);
  let best = null;
  for (const t of eligible) {
    const recent = await Lead.countDocuments({ therapist_id: t._id, createdAt: { $gte: since } });
    const score = scoreTherapist(t, lead, recent);
    if (!best || score > best.score) best = { therapist: t, score };
  }
  lead.therapist_id = best.therapist._id;
  lead.assignedAt = new Date();
  await lead.save();
  return best.therapist;
}

module.exports = { distribute, scoreTherapist };
