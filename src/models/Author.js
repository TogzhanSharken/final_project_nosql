const mongoose = require('mongoose');

const authorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Author name is required'], trim: true },
    country: { type: String, trim: true },
    birthYear: { type: Number, min: 0, max: new Date().getFullYear() },
    bio: { type: String, maxlength: 2000 },
  },
  { timestamps: true }
);

authorSchema.index({ name: 1 });

module.exports = mongoose.model('Author', authorSchema);
