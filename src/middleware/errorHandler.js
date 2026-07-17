// Central error handler: converts Mongoose/JWT errors into clean JSON responses
function errorHandler(err, req, res, next) {
  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: 'Validation failed', errors });
  }
  // Invalid ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid value for "${err.path}": ${err.value}` });
  }
  // Duplicate key (unique index violation)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {}).join(', ');
    return res.status(409).json({ message: `Duplicate value for unique field: ${field}` });
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  const status = err.statusCode || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: err.message || 'Internal server error' });
}

module.exports = errorHandler;
