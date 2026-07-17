const Borrowing = require('../models/Borrowing');
const Book = require('../models/Book');

const LOAN_DAYS = 14;
const MAX_ACTIVE_LOANS = 5;

// POST /api/borrowings  { bookId }
exports.borrowBook = async (req, res) => {
  const { bookId } = req.body;
  if (!bookId) return res.status(400).json({ message: 'bookId is required' });

  const activeCount = await Borrowing.countDocuments({
    user: req.user._id,
    status: { $in: ['active', 'overdue'] },
  });
  if (activeCount >= MAX_ACTIVE_LOANS) {
    return res.status(409).json({ message: `Loan limit reached (${MAX_ACTIVE_LOANS} books)` });
  }

  const alreadyHolding = await Borrowing.exists({
    user: req.user._id,
    book: bookId,
    status: { $in: ['active', 'overdue'] },
  });
  if (alreadyHolding) {
    return res.status(409).json({ message: 'You already have this book on loan' });
  }

  // Atomic decrement: the filter availableCopies > 0 plus $inc guarantees
  // no oversubscription even under concurrent requests
  const book = await Book.findOneAndUpdate(
    { _id: bookId, isDeleted: false, availableCopies: { $gt: 0 } },
    { $inc: { availableCopies: -1 } },
    { new: true }
  );
  if (!book) {
    return res.status(409).json({ message: 'Book is not available (no free copies)' });
  }

  const borrowing = await Borrowing.create({
    user: req.user._id,
    book: book._id,
    dueAt: new Date(Date.now() + LOAN_DAYS * 24 * 60 * 60 * 1000),
  });
  res.status(201).json({ borrowing });
};

// PATCH /api/borrowings/:id/return
exports.returnBook = async (req, res) => {
  const filter = { _id: req.params.id, status: { $in: ['active', 'overdue'] } };
  // A user can return only their own loan; admin — any
  if (req.user.role !== 'admin') filter.user = req.user._id;

  const borrowing = await Borrowing.findOneAndUpdate(
    filter,
    { $set: { status: 'returned', returnedAt: new Date() } },
    { new: true }
  );
  if (!borrowing) {
    return res.status(404).json({ message: 'Active borrowing not found' });
  }

  await Book.updateOne({ _id: borrowing.book }, { $inc: { availableCopies: 1 } });
  res.json({ borrowing });
};

// GET /api/borrowings/my — uses the compound index { user: 1, status: 1 }
exports.myBorrowings = async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const borrowings = await Borrowing.find(filter)
    .populate('book', 'title author avgRating')
    .sort('-borrowedAt');
  res.json({ results: borrowings.length, borrowings });
};

// GET /api/borrowings (admin)
exports.allBorrowings = async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const borrowings = await Borrowing.find(filter)
    .populate('user', 'name email')
    .populate('book', 'title')
    .sort('-borrowedAt')
    .limit(200);
  res.json({ results: borrowings.length, borrowings });
};

// PATCH /api/borrowings/mark-overdue (admin) — bulk update with updateMany
exports.markOverdue = async (req, res) => {
  const result = await Borrowing.updateMany(
    { status: 'active', dueAt: { $lt: new Date() } },
    { $set: { status: 'overdue' } }
  );
  res.json({ matched: result.matchedCount, modified: result.modifiedCount });
};

// DELETE /api/borrowings/cleanup (admin) — bulk delete with deleteMany:
// purge "returned" records older than N days (default 365)
exports.cleanupReturned = async (req, res) => {
  const days = Number(req.query.olderThanDays) || 365;
  const threshold = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const result = await Borrowing.deleteMany({
    status: 'returned',
    returnedAt: { $lt: threshold },
  });
  res.json({ deleted: result.deletedCount });
};
