const Book = require('../models/Book');
const Borrowing = require('../models/Borrowing');
const User = require('../models/User');

// 1. GET /api/stats/top-rated
// $match -> $unwind reviews -> $group avg -> $sort/$limit -> $lookup author
exports.topRatedBooks = async (req, res) => {
  const limit = Number(req.query.limit) || 5;
  const data = await Book.aggregate([
    { $match: { isDeleted: false, reviewsCount: { $gt: 0 } } },
    { $unwind: '$reviews' },
    {
      $group: {
        _id: '$_id',
        title: { $first: '$title' },
        author: { $first: '$author' },
        avgRating: { $avg: '$reviews.rating' },
        reviewsCount: { $sum: 1 },
      },
    },
    { $sort: { avgRating: -1, reviewsCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'authors',
        localField: 'author',
        foreignField: '_id',
        as: 'author',
      },
    },
    { $unwind: '$author' },
    {
      $project: {
        title: 1,
        avgRating: { $round: ['$avgRating', 2] },
        reviewsCount: 1,
        'author.name': 1,
      },
    },
  ]);
  res.json({ data });
};

// 2. GET /api/stats/most-borrowed
// $group borrowings by book -> $lookup into books -> $project
exports.mostBorrowedBooks = async (req, res) => {
  const limit = Number(req.query.limit) || 5;
  const data = await Borrowing.aggregate([
    { $group: { _id: '$book', borrowCount: { $sum: 1 } } },
    { $sort: { borrowCount: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: 'books',
        localField: '_id',
        foreignField: '_id',
        as: 'book',
      },
    },
    { $unwind: '$book' },
    {
      $project: {
        _id: 0,
        bookId: '$_id',
        title: '$book.title',
        genres: '$book.genres',
        borrowCount: 1,
        avgRating: '$book.avgRating',
      },
    },
  ]);
  res.json({ data });
};

// 3. GET /api/stats/genres
// $unwind the genres array -> $group with count and average rating
exports.genreStats = async (req, res) => {
  const data = await Book.aggregate([
    { $match: { isDeleted: false } },
    { $unwind: '$genres' },
    {
      $group: {
        _id: '$genres',
        booksCount: { $sum: 1 },
        avgRating: { $avg: '$avgRating' },
        totalCopies: { $sum: '$totalCopies' },
      },
    },
    {
      $project: {
        _id: 0,
        genre: '$_id',
        booksCount: 1,
        avgRating: { $round: ['$avgRating', 2] },
        totalCopies: 1,
      },
    },
    { $sort: { booksCount: -1 } },
  ]);
  res.json({ data });
};

// 4. GET /api/stats/user-activity (admin)
// $facet runs several sub-pipelines in one pass: top readers + overall summary
exports.userActivity = async (req, res) => {
  const [data] = await Borrowing.aggregate([
    {
      $facet: {
        topReaders: [
          { $group: { _id: '$user', borrowings: { $sum: 1 } } },
          { $sort: { borrowings: -1 } },
          { $limit: 5 },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: '$user' },
          { $project: { _id: 0, name: '$user.name', email: '$user.email', borrowings: 1 } },
        ],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        summary: [
          {
            $group: {
              _id: null,
              totalBorrowings: { $sum: 1 },
              uniqueReaders: { $addToSet: '$user' },
            },
          },
          {
            $project: {
              _id: 0,
              totalBorrowings: 1,
              uniqueReaders: { $size: '$uniqueReaders' },
            },
          },
        ],
      },
    },
  ]);
  const totalUsers = await User.countDocuments();
  res.json({ ...data, totalUsers });
};

// 5. GET /api/stats/monthly
// Borrowing dynamics by month: $group by $dateToString
exports.monthlyBorrowings = async (req, res) => {
  const data = await Borrowing.aggregate([
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m', date: '$borrowedAt' } },
        borrowings: { $sum: 1 },
        returned: {
          $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] },
        },
      },
    },
    { $project: { _id: 0, month: '$_id', borrowings: 1, returned: 1 } },
    { $sort: { month: 1 } },
  ]);
  res.json({ data });
};
