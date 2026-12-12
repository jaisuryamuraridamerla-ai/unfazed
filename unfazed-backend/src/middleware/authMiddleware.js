const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
}

function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

// protect()               -> any logged-in user
// protect('therapist')    -> therapists only
// protect('client')       -> portal clients only
const protect = (...roles) => async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: 'Not authenticated' });

    const decoded = verifyToken(token);
    if (roles.length && !roles.includes(decoded.role)) return res.status(403).json({ message: 'Forbidden for this role' });

    if (decoded.role === 'therapist') {
      const therapist = await Therapist.findById(decoded.id);
      if (!therapist) return res.status(401).json({ message: 'Account no longer exists' });
      req.therapist = therapist;
    } else if (decoded.role === 'client') {
      const client = await Client.findById(decoded.id);
      if (!client) return res.status(401).json({ message: 'Account no longer exists' });
      req.client = client;
    } else {
      return res.status(401).json({ message: 'Invalid token' });
    }
    req.auth = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

module.exports = { protect, signToken, verifyToken };
