// Seed script: drops existing data and fills the DB with demo content.
// Run: npm run seed
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Author = require('../models/Author');
const Book = require('../models/Book');
const Borrowing = require('../models/Borrowing');

const AUTHORS = [
  { name: 'Fyodor Dostoevsky', country: 'Russia', birthYear: 1821, bio: 'Author of psychological novels.' },
  { name: 'George Orwell', country: 'United Kingdom', birthYear: 1903, bio: 'Novelist and essayist, known for dystopias.' },
  { name: 'J.R.R. Tolkien', country: 'United Kingdom', birthYear: 1892, bio: 'Father of modern fantasy.' },
  { name: 'Agatha Christie', country: 'United Kingdom', birthYear: 1890, bio: 'Queen of detective fiction.' },
  { name: 'Isaac Asimov', country: 'USA', birthYear: 1920, bio: 'Science fiction grandmaster.' },
  { name: 'Jane Austen', country: 'United Kingdom', birthYear: 1775, bio: 'Classic of English literature.' },
  { name: 'Gabriel Garcia Marquez', country: 'Colombia', birthYear: 1927, bio: 'Magical realism pioneer.' },
  { name: 'Abai Kunanbayev', country: 'Kazakhstan', birthYear: 1845, bio: 'Kazakh poet, composer and philosopher.' },
  { name: 'Haruki Murakami', country: 'Japan', birthYear: 1949, bio: 'Contemporary Japanese writer.' },
  { name: 'Mukhtar Auezov', country: 'Kazakhstan', birthYear: 1897, bio: 'Author of "The Path of Abai".' },
];

// [title, authorIndex, genres, year, copies, description]
const BOOKS = [
  ['Crime and Punishment', 0, ['Classic', 'Psychological'], 1866, 5, 'A poor student commits a murder and battles his conscience.'],
  ['The Brothers Karamazov', 0, ['Classic', 'Philosophy'], 1880, 3, 'A family drama about faith, doubt and morality.'],
  ['The Idiot', 0, ['Classic'], 1869, 3, 'Prince Myshkin returns to Russia and faces a corrupt society.'],
  ['1984', 1, ['Dystopia', 'Classic'], 1949, 6, 'Big Brother is watching you.'],
  ['Animal Farm', 1, ['Dystopia', 'Satire'], 1945, 4, 'All animals are equal, but some are more equal than others.'],
  ['The Hobbit', 2, ['Fantasy', 'Adventure'], 1937, 5, 'Bilbo Baggins goes on an unexpected journey.'],
  ['The Fellowship of the Ring', 2, ['Fantasy', 'Adventure'], 1954, 4, 'The first part of The Lord of the Rings.'],
  ['The Two Towers', 2, ['Fantasy', 'Adventure'], 1954, 4, 'The second part of The Lord of the Rings.'],
  ['The Return of the King', 2, ['Fantasy', 'Adventure'], 1955, 4, 'The final part of The Lord of the Rings.'],
  ['Murder on the Orient Express', 3, ['Detective', 'Mystery'], 1934, 5, 'Hercule Poirot investigates a murder on a train.'],
  ['And Then There Were None', 3, ['Detective', 'Thriller'], 1939, 5, 'Ten strangers are lured to an island.'],
  ['The ABC Murders', 3, ['Detective', 'Mystery'], 1936, 3, 'A serial killer works through the alphabet.'],
  ['Foundation', 4, ['Science Fiction'], 1951, 4, 'Psychohistory predicts the fall of the Galactic Empire.'],
  ['I, Robot', 4, ['Science Fiction'], 1950, 4, 'Nine stories about the Three Laws of Robotics.'],
  ['The End of Eternity', 4, ['Science Fiction'], 1955, 3, 'Time travel and the organization that controls history.'],
  ['Pride and Prejudice', 5, ['Classic', 'Romance'], 1813, 5, 'Elizabeth Bennet and Mr. Darcy.'],
  ['Emma', 5, ['Classic', 'Romance'], 1815, 3, 'A young woman plays matchmaker in her village.'],
  ['One Hundred Years of Solitude', 6, ['Classic', 'Magical Realism'], 1967, 4, 'The Buendia family saga in Macondo.'],
  ['Love in the Time of Cholera', 6, ['Romance', 'Magical Realism'], 1985, 3, 'A love that waits for more than fifty years.'],
  ['The Book of Words', 7, ['Philosophy', 'Classic'], 1902, 6, 'Abai\'s reflections on life, ethics and education.'],
  ['Norwegian Wood', 8, ['Contemporary', 'Romance'], 1987, 4, 'A nostalgic story of loss and sexuality in 1960s Tokyo.'],
  ['Kafka on the Shore', 8, ['Contemporary', 'Magical Realism'], 2002, 4, 'Two intertwined odysseys across Japan.'],
  ['1Q84', 8, ['Contemporary', 'Magical Realism'], 2009, 3, 'A parallel world with two moons.'],
  ['The Path of Abai', 9, ['Classic', 'Historical'], 1942, 5, 'An epic novel about the life of Abai Kunanbayev.'],
  ['Wuthering Heights Analysis', 5, ['Classic'], 1818, 2, 'Early literary criticism collection.'],
  ['Second Foundation', 4, ['Science Fiction'], 1953, 3, 'The search for the mysterious Second Foundation.'],
  ['Sputnik Sweetheart', 8, ['Contemporary'], 1999, 2, 'A story about love and disappearance.'],
  ['Poirot Investigates', 3, ['Detective', 'Short Stories'], 1924, 3, 'Eleven short cases of Hercule Poirot.'],
  ['White Nights', 0, ['Classic', 'Romance'], 1848, 3, 'Four nights of a dreamer in Saint Petersburg.'],
  ['Coming Up for Air', 1, ['Classic', 'Satire'], 1939, 2, 'A middle-aged man revisits his childhood town.'],
];

const USERS = [
  { name: 'Admin', email: 'admin@library.kz', password: 'admin123', role: 'admin', profile: { bio: 'Library administrator', address: { city: 'Almaty', street: 'Abay Ave 1' } } },
  { name: 'Zhalgas', email: 'zhalgas@library.kz', password: 'user123', role: 'user', profile: { bio: 'Loves sci-fi', address: { city: 'Astana', street: 'Turan 5' } } },
  { name: 'Aliya', email: 'aliya@library.kz', password: 'user123', role: 'user', profile: { bio: 'Romance reader', address: { city: 'Almaty', street: 'Dostyk 77' } } },
  { name: 'Daniyar', email: 'daniyar@library.kz', password: 'user123', role: 'user', profile: { bio: 'Detective fan', address: { city: 'Shymkent', street: 'Baitursynov 12' } } },
  { name: 'Aigerim', email: 'aigerim@library.kz', password: 'user123', role: 'user', profile: { bio: 'Classic literature', address: { city: 'Karaganda', street: 'Bukhar-Zhyrau 30' } } },
];

const COMMENTS = [
  'Amazing book, could not put it down!',
  'A bit slow in the middle, but the ending is worth it.',
  'Not my cup of tea.',
  'A masterpiece. Will definitely re-read.',
  'Good, but overhyped.',
  'The characters feel so alive.',
  'Read it in one evening.',
];

// Deterministic pseudo-random so the seed is reproducible
let seedState = 42;
function rand() {
  seedState = (seedState * 1103515245 + 12345) % 2147483648;
  return seedState / 2147483648;
}
function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

async function seed() {
  await connectDB();

  console.log('Clearing collections...');
  await Promise.all([
    User.deleteMany({}),
    Author.deleteMany({}),
    Book.deleteMany({}),
    Borrowing.deleteMany({}),
  ]);

  console.log('Inserting authors (insertMany)...');
  const authors = await Author.insertMany(AUTHORS);

  console.log('Inserting books (insertMany)...');
  const books = await Book.insertMany(
    BOOKS.map(([title, ai, genres, publishedYear, totalCopies, description]) => ({
      title,
      author: authors[ai]._id,
      genres,
      publishedYear,
      description,
      totalCopies,
      availableCopies: totalCopies,
    }))
  );

  console.log('Inserting users (with bcrypt-hashed passwords)...');
  const users = await User.create(USERS); // .create() triggers the pre-save hash hook

  console.log('Adding reviews via bulkWrite ($push)...');
  const reviewOps = [];
  for (const book of books) {
    const reviewers = users.slice(1).filter(() => rand() > 0.45);
    for (const reviewer of reviewers) {
      reviewOps.push({
        updateOne: {
          filter: { _id: book._id },
          update: {
            $push: {
              reviews: {
                user: reviewer._id,
                userName: reviewer.name,
                rating: 3 + Math.floor(rand() * 3), // 3..5
                comment: pick(COMMENTS),
                createdAt: new Date(Date.now() - Math.floor(rand() * 180) * 86400000),
              },
            },
          },
        },
      });
    }
  }
  const bulkResult = await Book.bulkWrite(reviewOps);
  console.log(`  bulkWrite: ${bulkResult.modifiedCount} review pushes`);

  console.log('Recomputing avgRating/reviewsCount (pipeline update via updateMany)...');
  await Book.updateMany(
    {},
    [
      {
        $set: {
          avgRating: { $round: [{ $ifNull: [{ $avg: '$reviews.rating' }, 0] }, 2] },
          reviewsCount: { $size: '$reviews' },
        },
      },
    ],
    { updatePipeline: true }
  );

  console.log('Creating borrowings...');
  const borrowings = [];
  for (const user of users.slice(1)) {
    const sample = [...books].sort(() => rand() - 0.5).slice(0, 6);
    for (const book of sample) {
      const daysAgo = Math.floor(rand() * 300);
      const borrowedAt = new Date(Date.now() - daysAgo * 86400000);
      const dueAt = new Date(borrowedAt.getTime() + 14 * 86400000);
      const isReturned = daysAgo > 20 ? rand() > 0.15 : rand() > 0.6;
      borrowings.push({
        user: user._id,
        book: book._id,
        borrowedAt,
        dueAt,
        returnedAt: isReturned
          ? new Date(borrowedAt.getTime() + Math.floor(rand() * 14 + 1) * 86400000)
          : null,
        status: isReturned ? 'returned' : dueAt < new Date() ? 'overdue' : 'active',
      });
    }
  }
  await Borrowing.insertMany(borrowings);

  console.log('Decrementing availableCopies for active/overdue loans...');
  const activeLoans = borrowings.filter((b) => b.status !== 'returned');
  const decOps = activeLoans.map((b) => ({
    updateOne: {
      filter: { _id: b.book, availableCopies: { $gt: 0 } },
      update: { $inc: { availableCopies: -1 } },
    },
  }));
  if (decOps.length) await Book.bulkWrite(decOps);

  await Book.syncIndexes();
  await User.syncIndexes();
  await Borrowing.syncIndexes();
  await Author.syncIndexes();

  console.log('\nSeed complete:');
  console.log(`  authors:    ${await Author.countDocuments()}`);
  console.log(`  books:      ${await Book.countDocuments()}`);
  console.log(`  users:      ${await User.countDocuments()}`);
  console.log(`  borrowings: ${await Borrowing.countDocuments()}`);
  console.log('\nLogins:');
  console.log('  admin@library.kz / admin123 (admin)');
  console.log('  zhalgas@library.kz / user123 (user)');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
