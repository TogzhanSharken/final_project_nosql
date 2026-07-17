# 📚 Library API — MongoDB NoSQL Final Project

An online library web application with a RESTful API built on **Node.js + Express + Mongoose (MongoDB)**. Users can browse the catalog, search and filter books, leave reviews, borrow and return books. Admins manage the catalog and see library-wide statistics built on aggregation pipelines.

**Stack:** Node.js, Express 5, Mongoose 9, MongoDB (Atlas), JWT, bcrypt, vanilla HTML/CSS/JS frontend.

---

## Quick start

```bash
git clone <repo-url>
cd library-api
npm install

cp .env.example .env        # then put your MongoDB Atlas URI into .env

npm run seed                # fill the DB with demo data (10 authors, 30 books, 5 users)
npm run dev                 # start with nodemon (or: npm start)
```

Open **http://localhost:3000** — the frontend is served from `public/`.

Demo accounts created by the seed:

| Email | Password | Role |
|---|---|---|
| `admin@library.kz` | `admin123` | admin |
| `zhalgas@library.kz` | `user123` | user |

### .env

```
PORT=3000
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/library?retryWrites=true&w=majority
JWT_SECRET=<long random string>
JWT_EXPIRES_IN=7d
```

---

## Data model (4 collections)

```
users                    authors            books                        borrowings
─────                    ───────            ─────                        ──────────
name                     name               title                        user      ──▶ users
email  (unique)          country            author    ──▶ authors        book      ──▶ books
password (bcrypt hash)   birthYear          genres: [String]             borrowedAt
role: user|admin         bio                publishedYear                dueAt
profile: {               ─ createdAt        totalCopies                  returnedAt
  bio,                                      availableCopies              status: active|
  address: {city,street}                    reviews: [{   ← EMBEDDED       overdue|returned
}          ← EMBEDDED                         user ──▶ users
favorites: [──▶ books]                        userName, rating,
                                              comment, createdAt }]
                                            avgRating, reviewsCount  ← denormalized
                                            isDeleted  ← soft delete
```

- **Nested documents:** `users.profile.address`, `books.reviews[]` (one-to-few pattern — reviews live inside the book).
- **References across collections:** `books.author`, `borrowings.user/book`, `users.favorites`, `reviews.user`.
- **Denormalization:** `avgRating`/`reviewsCount` on books, `userName` inside reviews (no `$lookup` needed for display).

---

## How the course topics are covered

### 1. CRUD
Full CRUD for books and authors (`src/controllers/book.controller.js`, `author.controller.js`), create/read for borrowings and users, with pagination, filtering and sorting on `GET /api/books`.

### 2. Data schemas and modeling
Embedded sub-schemas (`profileSchema`, `reviewSchema`) plus `ObjectId` references between 4 collections, `populate()` for joins in find-queries and `$lookup` in aggregations. Mongoose validation everywhere (required, min/max, enum, match, custom validators).

### 3. Advanced update & delete
| Technique | Where |
|---|---|
| `$push` / `$pull` on embedded arrays | add/delete review (`book.controller.js`) |
| `arrayFilters` (`reviews.$[r]`) | edit **your own** review in-place |
| `$addToSet` | favorites without duplicates (`auth.controller.js`) |
| `$inc` with a guarded filter | atomic `availableCopies` decrement — no oversell under concurrency (`borrowing.controller.js`) |
| **Aggregation-pipeline update** | recompute `avgRating` with `$avg`/`$size` inside the update itself |
| `updateMany` | bulk-mark overdue loans |
| `deleteMany` | purge old returned borrowings |
| `bulkWrite` | seed script pushes 60+ reviews in one batch |
| Soft delete | `isDeleted: true` on books, hidden from all queries |
| Dot-notation nested update | `profile.address.city` in `PATCH /api/auth/me` |

### 4. Compound indexes & optimization
Defined in the models:

```js
// Book
{ author: 1, publishedYear: -1 }     // author page, sorted by year
{ genres: 1, avgRating: -1 }         // genre filter + rating sort
{ title: 'text', description: 'text' } // full-text search
// Borrowing
{ user: 1, status: 1 }               // "my active loans"
{ book: 1, status: 1 }
// User
{ email: 1 } unique
```

Demo endpoint **`GET /api/books/explain?genre=Fantasy`** returns the winning plan — it shows `IXSCAN` on the compound index with `totalDocsExamined` equal to the number of returned docs (instead of a `COLLSCAN` over the whole collection).

### 5. Aggregation pipelines (`src/controllers/stats.controller.js`)
1. **`/api/stats/top-rated`** — `$match → $unwind reviews → $group ($avg) → $sort/$limit → $lookup authors → $project`
2. **`/api/stats/most-borrowed`** — `$group by book → $lookup books → $project`
3. **`/api/stats/genres`** — `$unwind genres → $group (count, avg, sum)`
4. **`/api/stats/user-activity`** — **`$facet`**: three sub-pipelines in one pass (top readers with `$lookup` users, counts by status, summary with `$addToSet`/`$size`)
5. **`/api/stats/monthly`** — `$group by $dateToString('%Y-%m') → $cond` for returned counts

### 6. Authentication, authorization & security
- Passwords hashed with **bcrypt** (pre-save hook, `select: false` — hash never leaves the DB by default).
- **JWT** authentication (`protect` middleware) + **role-based authorization** (`restrictTo('admin')`).
- Users can edit/delete only **their own** reviews and return only their own loans; role is never accepted from the request body.
- `helmet` (security headers), `express-rate-limit` (300 req / 15 min), CORS, request body size limit, secrets in `.env` (git-ignored).
- Central error handler maps Mongoose/JWT errors to proper HTTP codes (400/401/403/404/409).

---

## API reference

`🔒` — requires `Authorization: Bearer <token>`, `👑` — admin only.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register, returns JWT |
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` 🔒 | Current user |
| PATCH | `/api/auth/me` 🔒 | Update name / nested profile |
| POST/DELETE | `/api/auth/favorites/:bookId` 🔒 | Add/remove favorite (`$addToSet`/`$pull`) |
| GET | `/api/books` | Catalog: `?search=&genre=&author=&year=&minRating=&sort=&page=&limit=` |
| GET | `/api/books/:id` | Book with reviews (+populated author) |
| GET | `/api/books/explain?genre=` | `explain()` demo — index usage |
| POST | `/api/books` 👑 | Create book |
| PATCH | `/api/books/:id` 👑 | Update book |
| DELETE | `/api/books/:id` 👑 | Soft delete |
| POST | `/api/books/:id/reviews` 🔒 | Add review (`$push`) |
| PATCH | `/api/books/:id/reviews/:reviewId` 🔒 | Edit own review (`arrayFilters`) |
| DELETE | `/api/books/:id/reviews/:reviewId` 🔒 | Delete review (`$pull`) |
| GET | `/api/authors` / `/api/authors/:id` | Authors; detail includes their books |
| POST/PATCH/DELETE | `/api/authors...` 👑 | Manage authors (delete blocked while books exist) |
| POST | `/api/borrowings` 🔒 | Borrow a book (atomic `$inc`, limit 5 active) |
| PATCH | `/api/borrowings/:id/return` 🔒 | Return a book |
| GET | `/api/borrowings/my` 🔒 | My loans (`?status=`) |
| GET | `/api/borrowings` 👑 | All loans |
| PATCH | `/api/borrowings/mark-overdue` 👑 | `updateMany` on expired loans |
| DELETE | `/api/borrowings/cleanup?olderThanDays=` 👑 | `deleteMany` old returned |
| GET | `/api/stats/top-rated` `/most-borrowed` `/genres` | Public aggregations |
| GET | `/api/stats/user-activity` `/monthly` 👑 | Admin aggregations |

### Example

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"zhalgas@library.kz","password":"user123"}' | jq -r .token)

curl -s "http://localhost:3000/api/books?genre=Fantasy&sort=-avgRating" | jq
curl -s -X POST http://localhost:3000/api/borrowings \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"bookId":"<id>"}' | jq
```

---

## Deployment (MongoDB Atlas)

1. Create a free **M0 cluster** at [cloud.mongodb.com](https://cloud.mongodb.com), add a DB user and allow your IP (or `0.0.0.0/0` for a demo).
2. Copy the connection string into `MONGODB_URI` in `.env` (database name `library`).
3. `npm run seed` — the demo data goes straight to Atlas; indexes are built by `syncIndexes()`.
4. Host the API on Render / Railway / Fly.io: set the same env vars, start command `npm start`.

## Project structure

```
src/
  server.js            entry point
  app.js               express app, middleware, routes
  config/db.js         mongoose connection
  models/              User, Author, Book, Borrowing (schemas + indexes)
  controllers/         auth, book, author, borrowing, stats
  routes/              route definitions per resource
  middleware/          auth (JWT protect/restrictTo), errorHandler
  seed/seed.js         demo data (insertMany, bulkWrite, pipeline updates)
public/                frontend (SPA, vanilla JS + hash router)
```
