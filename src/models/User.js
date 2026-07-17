const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Nested (embedded) sub-schemas — no separate collection is created for these
const addressSchema = new mongoose.Schema(
  {
    city: { type: String, trim: true },
    street: { type: String, trim: true },
  },
  { _id: false }
);

const profileSchema = new mongoose.Schema(
  {
    bio: { type: String, maxlength: 500 },
    address: addressSchema,
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    // select: false — the hash is never returned by queries unless explicitly requested
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    profile: profileSchema,
    // Relation: references to documents in the "books" collection
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Book' }],
  },
  { timestamps: true }
);

// Hash the password with bcrypt before saving (encryption/securing requirement)
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
