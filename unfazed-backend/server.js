require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const registerChatSocket = require('./src/sockets/chatSocket');
const notificationService = require('./src/services/notificationService');
const { startScheduler } = require('./src/services/schedulerService');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await require('./src/services/entitlementService').ensureDefaultTiers(); // fills tiers if the collection is empty

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true },
  });
  app.set('io', io);
  registerChatSocket(io);

  notificationService.init();
  startScheduler();

  server.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
