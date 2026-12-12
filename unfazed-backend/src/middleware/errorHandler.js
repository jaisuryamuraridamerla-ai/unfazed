// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  if (err.code === 'UPGRADE_REQUIRED') {
    // The frontend turns this into the upgrade-prompt modal
    return res.status(403).json({
      message: err.message,
      code: 'UPGRADE_REQUIRED',
      feature: err.details.featureKey,
      reason: err.details.reason,
      limit: err.details.limit ?? null,
      current: err.details.current ?? null,
      upgradeTo: err.details.upgradeTo || null,
    });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.name === 'CastError') return res.status(400).json({ message: `Invalid ${err.path}` });
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value', fields: Object.keys(err.keyPattern || {}) });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong' : err.message, code: err.code });
};
