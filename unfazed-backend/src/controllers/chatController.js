const Message = require('../models/Message');
const Client = require('../models/Client');
const h = require('../utils/asyncHandler');

// Therapist: list of clients with last message + unread count
exports.threads = h(async (req, res) => {
  const clients = await Client.find({ therapist_id: req.therapist._id }).select('name email').lean();
  const threads = await Promise.all(
    clients.map(async (c) => {
      const [last, unread] = await Promise.all([
        Message.findOne({ therapist_id: req.therapist._id, client_id: c._id }).sort({ createdAt: -1 }).lean(),
        Message.countDocuments({ therapist_id: req.therapist._id, client_id: c._id, senderRole: 'client', readAt: null }),
      ]);
      return { client: c, last, unread };
    })
  );
  threads.sort((a, b) => (b.last ? +new Date(b.last.createdAt) : 0) - (a.last ? +new Date(a.last.createdAt) : 0));
  res.json({ threads });
});

exports.therapistMessages = h(async (req, res) => {
  if (!(await Client.exists({ _id: req.params.clientId, therapist_id: req.therapist._id }))) {
    return res.status(404).json({ message: 'Client not found' });
  }
  const messages = await Message.find({ therapist_id: req.therapist._id, client_id: req.params.clientId }).sort({ createdAt: 1 }).limit(500);
  res.json({ messages });
});

exports.clientMessages = h(async (req, res) => {
  const messages = await Message.find({ therapist_id: req.client.therapist_id, client_id: req.client._id }).sort({ createdAt: 1 }).limit(500);
  res.json({ messages });
});
