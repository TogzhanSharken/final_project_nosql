const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Authentication: verifies the JWT and attaches the user to req.user
async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authenticated: no token provided' });
  }
  const token = header.slice(7);

  const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws -> errorHandler -> 401
  const user = await User.findById(decoded.id);
  if (!user) {
    return res.status(401).json({ message: 'User for this token no longer exists' });
  }
  req.user = user;
  next();
}

// Authorization: allows access only to the listed roles
function restrictTo(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient permissions' });
    }
    next();
  };
}

module.exports = { protect, restrictTo };
