const mongoose = require('mongoose');
const Payment = require('../models/Payment');
const Session = require('../models/Session');
const Client = require('../models/Client');
const h = require('../utils/asyncHandler');
const entitlementService = require('../services/entitlementService');

const monthsAgo = (n) => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - n);
  return d;
};

// Every number below is computed by MongoDB aggregation pipelines, not in the browser.
exports.overview = h(async (req, res) => {
  const therapistId = new mongoose.Types.ObjectId(req.therapist._id);
  const advanced = (await entitlementService.canAccess(therapistId, 'analytics:advanced')).allowed;
  const months = advanced ? 12 : 3; // depth comes from the plan
  const since = monthsAgo(months - 1);
  const tz = req.therapist.timezone;

  const [revenueTrend, activeClients, attendance] = await Promise.all([
    Payment.aggregate([
      { $match: { therapist_id: therapistId, status: 'paid', paidAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paidAt', timezone: tz } },
          gross: { $sum: '$amount' },
          net: { $sum: '$net_amount' },
          fees: { $sum: '$platform_fee' },
          payments: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, month: '$_id', gross: 1, net: 1, fees: 1, payments: 1 } },
    ]),
    Client.aggregate([
      { $match: { therapist_id: therapistId, status: 'active' } },
      { $count: 'count' },
    ]),
    Session.aggregate([
      { $match: { therapist_id: therapistId, status: { $in: ['completed', 'no_show'] }, start: { $gte: since } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const completed = (attendance.find((a) => a._id === 'completed') || {}).count || 0;
  const noShow = (attendance.find((a) => a._id === 'no_show') || {}).count || 0;
  const heldTotal = completed + noShow;

  const result = {
    depth: advanced ? 'advanced' : 'basic',
    months,
    revenueTrend,
    activeClients: activeClients[0] ? activeClients[0].count : 0,
    sessions: { completed, noShow, noShowRate: heldTotal ? Math.round((noShow / heldTotal) * 1000) / 10 : 0 },
    totals: {
      revenue: revenueTrend.reduce((s, r) => s + r.gross, 0),
      net: revenueTrend.reduce((s, r) => s + r.net, 0),
    },
    advanced: null,
  };

  if (advanced) {
    const [byService, noShowTrend, retention] = await Promise.all([
      Payment.aggregate([
        { $match: { therapist_id: therapistId, status: 'paid', paidAt: { $gte: since } } },
        { $group: { _id: '$kind', revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $project: { _id: 0, kind: '$_id', revenue: 1, count: 1 } },
      ]),
      Session.aggregate([
        { $match: { therapist_id: therapistId, status: { $in: ['completed', 'no_show'] }, start: { $gte: since } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$start', timezone: tz } },
            total: { $sum: 1 },
            noShows: { $sum: { $cond: [{ $eq: ['$status', 'no_show'] }, 1, 0] } },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: '$_id', total: 1, noShows: 1, rate: { $round: [{ $multiply: [{ $divide: ['$noShows', '$total'] }, 100] }, 1] } } },
      ]),
      Session.aggregate([
        { $match: { therapist_id: therapistId, status: 'completed' } },
        { $group: { _id: '$client_id', sessions: { $sum: 1 } } },
        { $group: { _id: null, clients: { $sum: 1 }, returning: { $sum: { $cond: [{ $gt: ['$sessions', 1] }, 1, 0] } }, avgSessions: { $avg: '$sessions' } } },
        { $project: { _id: 0, clients: 1, returning: 1, avgSessions: { $round: ['$avgSessions', 1] } } },
      ]),
    ]);
    result.advanced = { byService, noShowTrend, retention: retention[0] || { clients: 0, returning: 0, avgSessions: 0 } };
  }
  res.json(result);
});
