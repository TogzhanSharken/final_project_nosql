const Book = require('../models/Book');

// Recompute denormalized rating fields with an aggregation-pipeline update —
// $avg/$size run inside the update itself, no extra read needed
function syncRatingStats(bookId) {
  return Book.findByIdAndUpdate(
    bookId,
    [
      {
        $set: {
          avgRating: { $round: [{ $ifNull: [{ $avg: '$reviews.rating' }, 0] }, 2] },
          reviewsCount: { $size: '$reviews' },
        },
      },
    ],
    { new: true, updatePipeline: true }
  );
}

// GET /api/books?search=&genre=&author=&year=&minRating=&sort=&page=&limit=
exports.getBooks = async (req, res) => {
  const { search, genre, author, year, minRating, sort = '-createdAt' } = req.query;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);

  const filter = { isDeleted: false };
  if (genre) filter.genres = genre; // matches inside the array
  if (author) filter.author = author;
  if (year) filter.publishedYear = Number(year);
  if (minRating) filter.avgRating = { $gte: Number(minRating) };
  if (search) filter.$text = { $search: search }; // uses the text index

  const [books, total] = await Promise.all([
    Book.find(filter)
      .populate('author', 'name country')
      .select('-reviews')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Book.countDocuments(filter),
  ]);

  res.json({ total, page, pages: Math.ceil(total / limit), results: books.length, books });
};

// GET /api/books/:id
exports.getBook = async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, isDeleted: false }).populate(
    'author',
    'name country birthYear'
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });
  res.json({ book });
};

// POST /api/books (admin)
exports.createBook = async (req, res) => {
  const { title, author, genres, publishedYear, description, totalCopies } = req.body;
  const book = await Book.create({
    title,
    author,
    genres,
    publishedYear,
    description,
    totalCopies,
    availableCopies: totalCopies,
  });
  res.status(201).json({ book });
};

// PATCH /api/books/:id (admin)
exports.updateBook = async (req, res) => {
  const allowed = ['title', 'author', 'genres', 'publishedYear', 'description', 'totalCopies'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }
  const book = await Book.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });
  res.json({ book });
};

// DELETE /api/books/:id (admin) — soft delete: the document is kept for history
exports.deleteBook = async (req, res) => {
  const book = await Book.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    { $set: { isDeleted: true } },
    { new: true }
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });
  res.json({ message: 'Book soft-deleted', id: book._id });
};

// ---- Reviews: operations on the embedded array ----

// POST /api/books/:id/reviews — $push a new embedded document
exports.addReview = async (req, res) => {
  const { rating, comment } = req.body;

  // One review per user per book
  const already = await Book.exists({ _id: req.params.id, 'reviews.user': req.user._id });
  if (already) {
    return res.status(409).json({ message: 'You have already reviewed this book' });
  }

  const book = await Book.findOneAndUpdate(
    { _id: req.params.id, isDeleted: false },
    {
      $push: {
        reviews: { user: req.user._id, userName: req.user.name, rating, comment },
      },
    },
    { new: true, runValidators: true }
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });

  const updated = await syncRatingStats(book._id);
  res.status(201).json({ reviews: updated.reviews, avgRating: updated.avgRating });
};

// PATCH /api/books/:id/reviews/:reviewId — edit one array element via arrayFilters
exports.updateReview = async (req, res) => {
  const { rating, comment } = req.body;
  const set = {};
  if (rating !== undefined) set['reviews.$[r].rating'] = rating;
  if (comment !== undefined) set['reviews.$[r].comment'] = comment;

  const book = await Book.findOneAndUpdate(
    { _id: req.params.id },
    { $set: set },
    {
      new: true,
      runValidators: true,
      // arrayFilters: match by review id AND owner — users can only edit their own review
      arrayFilters: [{ 'r._id': req.params.reviewId, 'r.user': req.user._id }],
    }
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });

  const updated = await syncRatingStats(book._id);
  res.json({ reviews: updated.reviews, avgRating: updated.avgRating });
};

// DELETE /api/books/:id/reviews/:reviewId — $pull the element out of the array
exports.deleteReview = async (req, res) => {
  // Admin can delete any review, a user only their own
  const pullCondition = { _id: req.params.reviewId };
  if (req.user.role !== 'admin') pullCondition.user = req.user._id;

  const book = await Book.findOneAndUpdate(
    { _id: req.params.id },
    { $pull: { reviews: pullCondition } },
    { new: true }
  );
  if (!book) return res.status(404).json({ message: 'Book not found' });

  const updated = await syncRatingStats(book._id);
  res.json({ reviews: updated.reviews, avgRating: updated.avgRating });
};

// GET /api/books/:id/explain — demo endpoint: shows that the compound index is used
exports.explainGenreQuery = async (req, res) => {
  const genre = req.query.genre || 'Fantasy';
  const stats = await Book.find({ genres: genre, isDeleted: false })
    .sort({ avgRating: -1 })
    .explain('executionStats');
  res.json({
    winningPlan: stats.queryPlanner.winningPlan,
    totalDocsExamined: stats.executionStats.totalDocsExamined,
    totalKeysExamined: stats.executionStats.totalKeysExamined,
    executionTimeMillis: stats.executionStats.executionTimeMillis,
  });
};
