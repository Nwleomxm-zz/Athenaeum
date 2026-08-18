/* ============================================================
   Athenaeum — API layer (replaces storage.js)
   Talks to the PHP/MySQL backend in /api instead of localStorage.
   Every call returns a Promise — callers must use await.
   ============================================================ */

async function apiGet(path) {
  const res = await fetch(path, { credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

async function apiPost(path, body) {
  const res = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

/* ---------------- Auth / Session ---------------- */
const Auth = {
  me: () => apiGet("api/auth.php?action=me").then((d) => d.user),
  login: (username, password) =>
    apiPost("api/auth.php?action=login", { username, password }).then((d) => d.user),
  register: (payload) => apiPost("api/auth.php?action=register", payload),
  logout: () => apiPost("api/auth.php?action=logout"),
};

/* ---------------- Categories ---------------- */
const Categories = {
  all: () => apiGet("api/categories.php?action=list").then((d) => d.categories),
  add: (name) => apiPost("api/categories.php?action=create", { name }),
  update: (id, name) => apiPost(`api/categories.php?action=update&id=${id}`, { name }),
  remove: (id) => apiPost(`api/categories.php?action=delete&id=${id}`),
};

/* ---------------- Books ---------------- */
const Books = {
  all: () => apiGet("api/books.php?action=list").then((d) => d.books),
  search: (term, categoryId) =>
    apiGet(
      `api/books.php?action=list&search=${encodeURIComponent(term || "")}&category=${encodeURIComponent(categoryId || "")}`
    ).then((d) => d.books),
  get: (id) => apiGet(`api/books.php?action=get&id=${id}`).then((d) => d.book),
  add: (book) => apiPost("api/books.php?action=create", book),
  update: (id, patch) => apiPost(`api/books.php?action=update&id=${id}`, patch),
  remove: (id) => apiPost(`api/books.php?action=delete&id=${id}`),
};

/* ---------------- Borrow Requests / Transactions ---------------- */
const Requests = {
  all: () => apiGet("api/transactions.php?action=all").then((d) => d.transactions),
  mine: () => apiGet("api/transactions.php?action=mine").then((d) => d.transactions),
  byStatus: (status) =>
    apiGet(`api/transactions.php?action=byStatus&status=${status}`).then((d) => d.transactions),
  add: (bookId) => apiPost("api/transactions.php?action=create", { bookId }),
  approve: (id) => apiPost(`api/transactions.php?action=approve&id=${id}`),
  reject: (id, reason) => apiPost(`api/transactions.php?action=reject&id=${id}`, { reason }),
  returnBook: (id) => apiPost(`api/transactions.php?action=return&id=${id}`),
};

/* ---------------- Students (admin only) ---------------- */
const Students = {
  all: () => apiGet("api/students.php").then((d) => d.students),
};
