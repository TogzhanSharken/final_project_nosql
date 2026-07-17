const Author = require('../models/Author');
const Book = require('../models/Book');

// GET /api/authors
exports.getAuthors = async (req, res) => {
  const authors = await Author.find().sort('name');
  res.json({ results: authors.length, authors });
};

// GET /api/authors/:id — author + their books (relation across collections)
exports.getAuthor = async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ message: 'Author not found' });
  // Uses the compound index { author: 1, publishedYear: -1 }
  const books = await Book.find({ author: author._id, isDeleted: false })
    .select('title publishedYear avgRating genres')
    .sort('-publishedYear');
  res.json({ author, books });
};

// POST /api/authors (admin)
exports.createAuthor = async (req, res) => {
  const { name, country, birthYear, bio } = req.body;
  const author = await Author.create({ name, country, birthYear, bio });
  res.status(201).json({ author });
};

// PATCH /api/authors/:id (admin)
exports.updateAuthor = async (req, res) => {
  const author = await Author.findByIdAndUpdate(
    req.params.id,
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!author) return res.status(404).json({ message: 'Author not found' });
  res.json({ author });
};

// DELETE /api/authors/:id (admin) — blocked while the author still has books
exports.deleteAuthor = async (req, res) => {
  const booksCount = await Book.countDocuments({ author: req.params.id, isDeleted: false });
  if (booksCount > 0) {
    return res
      .status(409)
      .json({ message: `Cannot delete: author has ${booksCount} book(s) in the catalog` });
  }
  const author = await Author.findByIdAndDelete(req.params.id);
  if (!author) return res.status(404).json({ message: 'Author not found' });
  res.json({ message: 'Author deleted', id: author._id });
};
