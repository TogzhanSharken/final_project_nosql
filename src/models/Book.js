const mongoose = require('mongoose');

// Embedded document: reviews live inside the book document (one-to-few pattern)
const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true }, // denormalized for display without $lookup
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    // Relation: reference to the "authors" collection
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true },
    genres: {
      type: [String],
      validate: [(v) => v.length > 0, 'At least one genre is required'],
    },
    publishedYear: { type: Number, min: 0, max: new Date().getFullYear() },
    description: { type: String, maxlength: 3000 },
    totalCopies: { type: Number, required: true, min: 0, default: 1 },
    availableCopies: { type: Number, required: true, min: 0, default: 1 },
    reviews: [reviewSchema],
    // Denormalized rating stats, kept in sync on review add/edit/delete
    avgRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0 },
    // Soft delete: the document stays in the collection but is hidden from queries
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Compound indexes (order matters: equality field first, then sort field)
bookSchema.index({ author: 1, publishedYear: -1 });
bookSchema.index({ genres: 1, avgRating: -1 });
// Text index for full-text search across title and description
bookSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Book', bookSchema);
