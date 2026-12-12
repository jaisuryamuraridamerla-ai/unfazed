const Message = require('../models/Message');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const { verifyToken } = require('../middleware/authMiddleware');
const entitlementService = require('../services/entitlementService');

const room = (therapistId, clientId) => `chat:${therapistId}:${clientId}`;

module.exports = function registerChatSocket(io) {
  // Authenticate every socket with the same JWT the REST API uses
  io.use(async (socket, next) => {
    try {
      const decoded = verifyToken(socket.handshake.auth && socket.handshake.auth.token);
      if (decoded.role === 'therapist') {
        const t = await Therapist.findById(decoded.id).select('_id');
        if (!t) throw new Error('no user');
        socket.data = { role: 'therapist', therapistId: String(t._id) };
      } else {
        const c = await Client.findById(decoded.id).select('_id therapist_id');
        if (!c) throw new Error('no user');
        socket.data = { role: 'client', clientId: String(c._id), therapistId: String(c.therapist_id) };
      }
      next();
    } catch (e) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { role, therapistId, clientId } = socket.data;

    // Work out which conversation an event refers to. A client can ONLY ever
    // talk in their own thread; a therapist must own the client they name.
    async function resolveThread(payloadClientId) {
      if (role === 'client') return { therapistId, clientId };
      if (!payloadClientId) return null;
      const owns = await Client.exists({ _id: payloadClientId, therapist_id: therapistId });
      return owns ? { therapistId, clientId: String(payloadClientId) } : null;
    }

    socket.on('chat:join', async ({ clientId: cid } = {}, ack) => {
      const t = await resolveThread(cid);
      if (!t) return ack && ack({ ok: false, message: 'Not allowed' });
      const access = await entitlementService.canAccess(t.therapistId, 'chat');
      if (!access.allowed) return ack && ack({ ok: false, code: 'UPGRADE_REQUIRED', message: access.message });
      socket.join(room(t.therapistId, t.clientId));
      ack && ack({ ok: true });
    });

    socket.on('chat:send', async ({ clientId: cid, text } = {}, ack) => {
      try {
        const t = await resolveThread(cid);
        const body = String(text || '').trim();
        if (!t || !body) return ack && ack({ ok: false, message: 'Invalid message' });
        const access = await entitlementService.canAccess(t.therapistId, 'chat');
        if (!access.allowed) return ack && ack({ ok: false, code: 'UPGRADE_REQUIRED', message: access.message });

        const msg = await Message.create({
          therapist_id: t.therapistId,
          client_id: t.clientId,
          senderRole: role,
          text: body.slice(0, 4000),
        });
        io.to(room(t.therapistId, t.clientId)).emit('chat:message', msg);
        ack && ack({ ok: true, message: msg });
      } catch (e) {
        ack && ack({ ok: false, message: 'Could not send' });
      }
    });

    // Stretch goals: typing indicator + read receipts
    socket.on('chat:typing', async ({ clientId: cid, typing } = {}) => {
      const t = await resolveThread(cid);
      if (t) socket.to(room(t.therapistId, t.clientId)).emit('chat:typing', { role, typing: Boolean(typing) });
    });

    socket.on('chat:read', async ({ clientId: cid } = {}) => {
      const t = await resolveThread(cid);
      if (!t) return;
      const other = role === 'therapist' ? 'client' : 'therapist';
      await Message.updateMany(
        { therapist_id: t.therapistId, client_id: t.clientId, senderRole: other, readAt: null },
        { readAt: new Date() }
      );
      socket.to(room(t.therapistId, t.clientId)).emit('chat:read', { role, at: new Date().toISOString() });
    });
  });
};
