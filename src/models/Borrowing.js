const mongoose = require('mongoose');

const borrowingSchema = new mongoose.Schema(
  {
    // Relations to two other collections
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    borrowedAt: { type: Date, default: Date.now },
    dueAt: { type: Date, required: true },
    returnedAt: { type: Date, default: null },
    status: { type: String, enum: ['active', 'overdue', 'returned'], default: 'active' },
  },
  { timestamps: true }
);

// Compound indexes for the most frequent queries:
// "my borrowings by status" and "who holds this book"
borrowingSchema.index({ user: 1, status: 1 });
borrowingSchema.index({ book: 1, status: 1 });
borrowingSchema.index({ borrowedAt: -1 });

module.exports = mongoose.model('Borrowing', borrowingSchema);
