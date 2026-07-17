const jwt = require('jsonwebtoken');
const User = require('../models/User');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function toPublic(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    profile: user.profile,
    favorites: user.favorites,
  };
}

// POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password, profile } = req.body;
  // role is intentionally NOT taken from the body — nobody can self-register as admin
  const user = await User.create({ name, email, password, profile });
  res.status(201).json({ token: signToken(user), user: toPublic(user) });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  res.json({ token: signToken(user), user: toPublic(user) });
};

// GET /api/auth/me
exports.me = async (req, res) => {
  res.json({ user: toPublic(req.user) });
};

// PATCH /api/auth/me — update own name/profile (nested document update)
exports.updateMe = async (req, res) => {
  const updates = {};
  if (req.body.name) updates.name = req.body.name;
  // Dot notation updates individual nested fields without replacing the whole subdocument
  if (req.body.profile?.bio !== undefined) updates['profile.bio'] = req.body.profile.bio;
  if (req.body.profile?.address?.city !== undefined)
    updates['profile.address.city'] = req.body.profile.address.city;
  if (req.body.profile?.address?.street !== undefined)
    updates['profile.address.street'] = req.body.profile.address.street;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  res.json({ user: toPublic(user) });
};

// POST /api/auth/favorites/:bookId — $addToSet keeps the array free of duplicates
exports.addFavorite = async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $addToSet: { favorites: req.params.bookId } },
    { new: true }
  );
  res.json({ favorites: user.favorites });
};

// DELETE /api/auth/favorites/:bookId — $pull removes the element from the array
exports.removeFavorite = async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $pull: { favorites: req.params.bookId } },
    { new: true }
  );
  res.json({ favorites: user.favorites });
};
