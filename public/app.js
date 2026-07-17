// ---- Tiny API client ----
const API = '/api';

function getToken() { return localStorage.getItem('token'); }
function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

// ---- Helpers ----
const app = document.getElementById('app');

function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content;
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function stars(n) { return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)); }
function fmtDate(d) { return d ? new Date(d).toLocaleDateString() : '—'; }

let toastTimer;
function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

// ---- Auth UI ----
const modal = document.getElementById('auth-modal');
const authForm = document.getElementById('auth-form');
const authError = document.getElementById('auth-error');
let isRegister = false;

function refreshAuthUI() {
  const user = getUser();
  document.getElementById('user-name').textContent = user ? user.name : '';
  document.getElementById('btn-login').hidden = !!user;
  document.getElementById('btn-logout').hidden = !user;
  document.querySelector('[data-admin]').hidden = !(user && user.role === 'admin');
}

document.getElementById('btn-login').onclick = () => { authError.textContent = ''; modal.showModal(); };
document.getElementById('auth-close').onclick = () => modal.close();
document.getElementById('btn-logout').onclick = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  refreshAuthUI();
  location.hash = '#/';
  route();
};
document.getElementById('auth-toggle').onclick = (e) => {
  e.preventDefault();
  isRegister = !isRegister;
  document.getElementById('auth-title').textContent = isRegister ? 'Register' : 'Sign in';
  document.getElementById('auth-submit').textContent = isRegister ? 'Register' : 'Sign in';
  document.getElementById('auth-name-row').hidden = !isRegister;
  document.getElementById('auth-toggle').textContent = isRegister
    ? 'Already have an account? Sign in' : 'No account? Register';
};
authForm.onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(authForm);
  const body = { email: fd.get('email'), password: fd.get('password') };
  if (isRegister) body.name = fd.get('name');
  try {
    const data = await api(isRegister ? '/auth/register' : '/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    modal.close();
    authForm.reset();
    refreshAuthUI();
    route();
  } catch (err) {
    authError.textContent = err.message;
  }
};

// ---- Views ----

async function viewCatalog(params) {
  const q = new URLSearchParams(params);
  const page = Number(q.get('page')) || 1;
  const search = q.get('search') || '';
  const genre = q.get('genre') || '';

  app.innerHTML = '<p class="muted">Loading…</p>';
  const [{ books, pages, total }, genresStats] = await Promise.all([
    api(`/books?page=${page}&limit=12` +
      (search ? `&search=${encodeURIComponent(search)}` : '') +
      (genre ? `&genre=${encodeURIComponent(genre)}` : '') +
      '&sort=-avgRating'),
    api('/stats/genres'),
  ]);

  app.replaceChildren(h(`
    <div class="filters">
      <input type="search" id="f-search" placeholder="Search by title or description…" value="${esc(search)}" />
      <select id="f-genre">
        <option value="">All genres</option>
        ${genresStats.data.map((g) =>
          `<option value="${esc(g.genre)}" ${g.genre === genre ? 'selected' : ''}>${esc(g.genre)} (${g.booksCount})</option>`).join('')}
      </select>
      <button class="btn primary" id="f-apply">Apply</button>
    </div>
    <p class="muted">${total} book(s) found</p>
    <div class="grid" id="books"></div>
    <div class="pager" id="pager"></div>
  `));

  const grid = document.getElementById('books');
  for (const b of books) {
    const card = h(`
      <div class="card book-card">
        <h3>${esc(b.title)}</h3>
        <div class="author">${esc(b.author?.name || 'Unknown')} · ${b.publishedYear || ''}</div>
        <div class="rating">${stars(b.avgRating)} ${b.avgRating || '—'} <span class="muted">(${b.reviewsCount})</span></div>
        <div class="badges">${(b.genres || []).map((g) => `<span class="badge">${esc(g)}</span>`).join('')}</div>
        <div class="avail ${b.availableCopies > 0 ? 'ok' : 'no'}">
          ${b.availableCopies > 0 ? `${b.availableCopies} of ${b.totalCopies} available` : 'No copies available'}
        </div>
      </div>
    `);
    card.querySelector('.book-card').onclick = () => { location.hash = `#/book/${b._id}`; };
    grid.appendChild(card);
  }

  const pager = document.getElementById('pager');
  if (pages > 1) {
    for (let p = 1; p <= pages; p++) {
      const btn = document.createElement('button');
      btn.className = 'btn small' + (p === page ? ' primary' : '');
      btn.textContent = p;
      btn.onclick = () => navCatalog({ page: p, search, genre });
      pager.appendChild(btn);
    }
  }

  const apply = () => navCatalog({
    search: document.getElementById('f-search').value.trim(),
    genre: document.getElementById('f-genre').value,
  });
  document.getElementById('f-apply').onclick = apply;
  document.getElementById('f-search').onkeydown = (e) => { if (e.key === 'Enter') apply(); };
}

function navCatalog(params) {
  const q = new URLSearchParams();
  if (params.search) q.set('search', params.search);
  if (params.genre) q.set('genre', params.genre);
  if (params.page && params.page > 1) q.set('page', params.page);
  location.hash = '#/' + (q.toString() ? '?' + q.toString() : '');
}

async function viewBook(id) {
  app.innerHTML = '<p class="muted">Loading…</p>';
  const { book } = await api(`/books/${id}`);
  const user = getUser();
  const myReview = user && book.reviews.find((r) => r.user === user.id);

  app.replaceChildren(h(`
    <div class="detail">
      <div class="card">
        <h1>${esc(book.title)}</h1>
        <p class="meta">
          <a href="#/author/${book.author?._id}">${esc(book.author?.name || 'Unknown')}</a>
          · ${book.publishedYear || '—'} · ${(book.genres || []).join(', ')}
        </p>
        <p class="rating" style="margin:8px 0">${stars(book.avgRating)} ${book.avgRating} <span class="muted">(${book.reviewsCount} reviews)</span></p>
        <p>${esc(book.description || '')}</p>
        <p class="avail ${book.availableCopies > 0 ? 'ok' : 'no'}" style="margin:10px 0">
          ${book.availableCopies > 0 ? `${book.availableCopies} of ${book.totalCopies} copies available` : 'No copies available'}
        </p>
        <div class="row">
          <button class="btn primary" id="btn-borrow" ${!user || book.availableCopies === 0 ? 'disabled' : ''}>
            ${user ? 'Borrow this book' : 'Sign in to borrow'}
          </button>
        </div>
      </div>

      <div class="card">
        <h2 class="section-title" style="margin-top:0">Reviews</h2>
        <div class="reviews" id="reviews"></div>
        <div id="review-form-slot" style="margin-top:14px"></div>
      </div>
    </div>
  `));

  document.getElementById('btn-borrow')?.addEventListener('click', async () => {
    try {
      await api('/borrowings', { method: 'POST', body: JSON.stringify({ bookId: id }) });
      toast('Book borrowed! Due in 14 days.');
      viewBook(id);
    } catch (err) { toast(err.message); }
  });

  const reviewsEl = document.getElementById('reviews');
  if (!book.reviews.length) reviewsEl.innerHTML = '<p class="muted">No reviews yet.</p>';
  for (const r of [...book.reviews].reverse()) {
    const canDelete = user && (user.role === 'admin' || r.user === user.id);
    const el = h(`
      <div class="review">
        <span class="who">${esc(r.userName)}</span>
        <span class="rating">${stars(r.rating)}</span>
        <span class="when">${fmtDate(r.createdAt)}</span>
        ${canDelete ? '<button class="btn small ghost danger" style="float:right">Delete</button>' : ''}
        <p>${esc(r.comment || '')}</p>
      </div>
    `);
    if (canDelete) {
      el.querySelector('button').onclick = async () => {
        try {
          await api(`/books/${id}/reviews/${r._id}`, { method: 'DELETE' });
          toast('Review deleted');
          viewBook(id);
        } catch (err) { toast(err.message); }
      };
    }
    reviewsEl.appendChild(el);
  }

  const slot = document.getElementById('review-form-slot');
  if (user && !myReview) {
    slot.appendChild(h(`
      <form id="review-form">
        <label>Rating
          <select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${stars(n)} (${n})</option>`).join('')}</select>
        </label>
        <label>Comment <textarea name="comment" maxlength="1000" placeholder="Your impressions…"></textarea></label>
        <button class="btn primary">Post review</button>
      </form>
    `));
    document.getElementById('review-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api(`/books/${id}/reviews`, {
          method: 'POST',
          body: JSON.stringify({ rating: Number(fd.get('rating')), comment: fd.get('comment') }),
        });
        toast('Review posted');
        viewBook(id);
      } catch (err) { toast(err.message); }
    };
  } else if (user && myReview) {
    slot.innerHTML = '<p class="muted">You have already reviewed this book.</p>';
  } else {
    slot.innerHTML = '<p class="muted">Sign in to leave a review.</p>';
  }
}

async function viewAuthor(id) {
  app.innerHTML = '<p class="muted">Loading…</p>';
  const { author, books } = await api(`/authors/${id}`);
  app.replaceChildren(h(`
    <div class="card">
      <h1>${esc(author.name)}</h1>
      <p class="meta">${esc(author.country || '')} ${author.birthYear ? '· b. ' + author.birthYear : ''}</p>
      <p style="margin-top:8px">${esc(author.bio || '')}</p>
    </div>
    <h2 class="section-title">Books (${books.length})</h2>
    <div class="grid" id="books"></div>
  `));
  const grid = document.getElementById('books');
  for (const b of books) {
    const card = h(`
      <div class="card book-card">
        <h3>${esc(b.title)}</h3>
        <div class="rating">${stars(b.avgRating)} ${b.avgRating || '—'}</div>
        <div class="badges">${(b.genres || []).map((g) => `<span class="badge">${esc(g)}</span>`).join('')}</div>
      </div>
    `);
    card.querySelector('.book-card').onclick = () => { location.hash = `#/book/${b._id}`; };
    grid.appendChild(card);
  }
}

async function viewMy() {
  if (!getUser()) { location.hash = '#/'; return; }
  app.innerHTML = '<p class="muted">Loading…</p>';
  const { borrowings } = await api('/borrowings/my');
  app.replaceChildren(h(`
    <h1 class="section-title" style="margin-top:0">My books</h1>
    <table>
      <thead><tr><th>Book</th><th>Borrowed</th><th>Due</th><th>Status</th><th></th></tr></thead>
      <tbody id="rows"></tbody>
    </table>
  `));
  const rows = document.getElementById('rows');
  if (!borrowings.length) rows.innerHTML = '<tr><td colspan="5" class="muted">Nothing borrowed yet.</td></tr>';
  for (const b of borrowings) {
    const tr = h(`
      <tr>
        <td><a href="#/book/${b.book?._id}">${esc(b.book?.title || '(deleted)')}</a></td>
        <td>${fmtDate(b.borrowedAt)}</td>
        <td>${fmtDate(b.dueAt)}</td>
        <td><span class="status ${b.status}">${b.status}</span></td>
        <td>${b.status !== 'returned' ? '<button class="btn small">Return</button>' : ''}</td>
      </tr>
    `);
    tr.querySelector('button')?.addEventListener('click', async () => {
      try {
        await api(`/borrowings/${b._id}/return`, { method: 'PATCH' });
        toast('Book returned');
        viewMy();
      } catch (err) { toast(err.message); }
    });
    rows.appendChild(tr);
  }
}

async function viewStats() {
  app.innerHTML = '<p class="muted">Loading…</p>';
  const [top, borrowed, genres] = await Promise.all([
    api('/stats/top-rated?limit=5'),
    api('/stats/most-borrowed?limit=5'),
    api('/stats/genres'),
  ]);
  app.replaceChildren(h(`
    <h1 class="section-title" style="margin-top:0">Library statistics <span class="muted" style="font-size:14px">(MongoDB aggregation pipelines)</span></h1>
    <h2 class="section-title">⭐ Top rated</h2>
    <table><thead><tr><th>Book</th><th>Author</th><th>Rating</th><th>Reviews</th></tr></thead><tbody>
      ${top.data.map((b) => `<tr><td>${esc(b.title)}</td><td>${esc(b.author?.name)}</td><td class="rating">${b.avgRating}</td><td>${b.reviewsCount}</td></tr>`).join('')}
    </tbody></table>
    <h2 class="section-title">🔥 Most borrowed</h2>
    <table><thead><tr><th>Book</th><th>Genres</th><th>Times borrowed</th></tr></thead><tbody>
      ${borrowed.data.map((b) => `<tr><td>${esc(b.title)}</td><td>${(b.genres || []).join(', ')}</td><td>${b.borrowCount}</td></tr>`).join('')}
    </tbody></table>
    <h2 class="section-title">📚 Genres</h2>
    <table><thead><tr><th>Genre</th><th>Books</th><th>Avg rating</th><th>Total copies</th></tr></thead><tbody>
      ${genres.data.map((g) => `<tr><td>${esc(g.genre)}</td><td>${g.booksCount}</td><td>${g.avgRating}</td><td>${g.totalCopies}</td></tr>`).join('')}
    </tbody></table>
  `));
}

async function viewAdmin() {
  const user = getUser();
  if (!user || user.role !== 'admin') { location.hash = '#/'; return; }
  app.innerHTML = '<p class="muted">Loading…</p>';

  const [activity, monthly, { authors }, allBorrowings] = await Promise.all([
    api('/stats/user-activity'),
    api('/stats/monthly'),
    api('/authors'),
    api('/borrowings?status=active'),
  ]);

  const summary = activity.summary[0] || { totalBorrowings: 0, uniqueReaders: 0 };
  app.replaceChildren(h(`
    <h1 class="section-title" style="margin-top:0">Admin panel</h1>
    <div class="stat-cards">
      <div class="card"><div class="num">${summary.totalBorrowings}</div><div class="lbl">Total borrowings</div></div>
      <div class="card"><div class="num">${summary.uniqueReaders}</div><div class="lbl">Unique readers</div></div>
      <div class="card"><div class="num">${activity.totalUsers}</div><div class="lbl">Registered users</div></div>
      <div class="card"><div class="num">${allBorrowings.results}</div><div class="lbl">Active loans</div></div>
    </div>

    <div class="row" style="margin: 12px 0 20px">
      <button class="btn" id="btn-overdue">Mark overdue (updateMany)</button>
      <button class="btn danger" id="btn-cleanup">Cleanup old returned (deleteMany)</button>
    </div>

    <h2 class="section-title">Top readers ($facet)</h2>
    <table><thead><tr><th>Name</th><th>Email</th><th>Borrowings</th></tr></thead><tbody>
      ${activity.topReaders.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.email)}</td><td>${r.borrowings}</td></tr>`).join('')}
    </tbody></table>

    <h2 class="section-title">Borrowings by month ($dateToString)</h2>
    <table><thead><tr><th>Month</th><th>Borrowings</th><th>Returned</th></tr></thead><tbody>
      ${monthly.data.map((m) => `<tr><td>${m.month}</td><td>${m.borrowings}</td><td>${m.returned}</td></tr>`).join('')}
    </tbody></table>

    <h2 class="section-title">Add data</h2>
    <div class="admin-forms">
      <form class="card" id="form-author">
        <h3 style="margin-bottom:10px">New author</h3>
        <label>Name <input name="name" required /></label>
        <label>Country <input name="country" /></label>
        <label>Birth year <input name="birthYear" type="number" /></label>
        <label>Bio <textarea name="bio"></textarea></label>
        <button class="btn primary">Create author</button>
      </form>
      <form class="card" id="form-book">
        <h3 style="margin-bottom:10px">New book</h3>
        <label>Title <input name="title" required /></label>
        <label>Author
          <select name="author">${authors.map((a) => `<option value="${a._id}">${esc(a.name)}</option>`).join('')}</select>
        </label>
        <label>Genres (comma-separated) <input name="genres" required placeholder="Fantasy, Adventure" /></label>
        <label>Published year <input name="publishedYear" type="number" /></label>
        <label>Total copies <input name="totalCopies" type="number" value="3" min="0" /></label>
        <label>Description <textarea name="description"></textarea></label>
        <button class="btn primary">Create book</button>
      </form>
    </div>
  `));

  document.getElementById('btn-overdue').onclick = async () => {
    try {
      const r = await api('/borrowings/mark-overdue', { method: 'PATCH' });
      toast(`Marked overdue: ${r.modified}`);
    } catch (err) { toast(err.message); }
  };
  document.getElementById('btn-cleanup').onclick = async () => {
    try {
      const r = await api('/borrowings/cleanup?olderThanDays=365', { method: 'DELETE' });
      toast(`Deleted old records: ${r.deleted}`);
    } catch (err) { toast(err.message); }
  };
  document.getElementById('form-author').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/authors', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'), country: fd.get('country'),
          birthYear: fd.get('birthYear') ? Number(fd.get('birthYear')) : undefined,
          bio: fd.get('bio'),
        }),
      });
      toast('Author created');
      e.target.reset();
      viewAdmin();
    } catch (err) { toast(err.message); }
  };
  document.getElementById('form-book').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/books', {
        method: 'POST',
        body: JSON.stringify({
          title: fd.get('title'),
          author: fd.get('author'),
          genres: fd.get('genres').split(',').map((s) => s.trim()).filter(Boolean),
          publishedYear: fd.get('publishedYear') ? Number(fd.get('publishedYear')) : undefined,
          totalCopies: Number(fd.get('totalCopies')) || 1,
          description: fd.get('description'),
        }),
      });
      toast('Book created');
      e.target.reset();
    } catch (err) { toast(err.message); }
  };
}

// ---- Router ----
async function route() {
  const hash = location.hash || '#/';
  const [path, query] = hash.slice(1).split('?');
  try {
    if (path === '/' || path === '') await viewCatalog(query || '');
    else if (path.startsWith('/book/')) await viewBook(path.split('/')[2]);
    else if (path.startsWith('/author/')) await viewAuthor(path.split('/')[2]);
    else if (path === '/my') await viewMy();
    else if (path === '/stats') await viewStats();
    else if (path === '/admin') await viewAdmin();
    else app.innerHTML = '<p class="muted">Page not found.</p>';
  } catch (err) {
    app.innerHTML = `<p class="error">${esc(err.message)}</p>`;
  }
}

window.addEventListener('hashchange', route);
refreshAuthUI();
route();
