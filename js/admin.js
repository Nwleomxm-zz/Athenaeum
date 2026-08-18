/* ============================================================
   Athenaeum — Admin / Librarian console logic (admin.html)
   ============================================================ */

(async function () {
  /* ---------------- Auth guard ---------------- */
  let session;
  try {
    session = await Auth.me();
  } catch (e) {
    session = null;
  }
  if (!session || session.role !== "admin") {
    window.location.href = "index.html";
    return;
  }
  document.getElementById("who-name").textContent = session.fullname || session.username;

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await Auth.logout();
    window.location.href = "index.html";
  });

  /* ---------------- Toast ---------------- */
  let toastTimer;
  function toast(message, isError) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.classList.toggle("error", !!isError);
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function toastCaught(err) {
    toast(err.message || "Something went wrong.", true);
  }

  /* ---------------- Mobile nav ---------------- */
  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  /* ---------------- View / nav switching ---------------- */
  const navItems = document.querySelectorAll(".nav-item");
  const views = document.querySelectorAll(".view");
  function setActiveView(name) {
    navItems.forEach((n) => n.classList.toggle("active", n.dataset.view === name));
    views.forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
    document.getElementById("sidebar").classList.remove("open");
    renderAll();
  }
  navItems.forEach((item) => {
    item.addEventListener("click", () => setActiveView(item.dataset.view));
  });

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  function statusBadge(status) {
    const labels = { pending: "Pending", borrowed: "Borrowed", returned: "Returned", rejected: "Rejected" };
    return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
  }
  const COVER_PALETTE = [
    { bg: "#1f3a2e", ink: "#eadfc4" },
    { bg: "#a9762f", ink: "#f2ecdd" },
    { bg: "#a63d2f", ink: "#f2ecdd" },
    { bg: "#3d6b4a", ink: "#eadfc4" },
    { bg: "#4d5750", ink: "#f2ecdd" },
    { bg: "#8f6323", ink: "#f2ecdd" },
  ];
  function bookCoverSVG(book) {
    let hash = 0;
    for (let i = 0; i < book.title.length; i++) hash = (hash * 31 + book.title.charCodeAt(i)) >>> 0;
    const palette = COVER_PALETTE[hash % COVER_PALETTE.length];
    const initial = book.title.trim().charAt(0).toUpperCase() || "?";
    return `<svg viewBox="0 0 54 74" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cover illustration for ${book.title}">
      <rect width="54" height="74" fill="${palette.bg}"/>
      <rect x="4" y="4" width="46" height="66" fill="none" stroke="${palette.ink}" stroke-opacity="0.4" stroke-width="1"/>
      <text x="27" y="42" font-family="Fraunces, Georgia, serif" font-size="24" font-weight="600" fill="${palette.ink}" text-anchor="middle">${initial}</text>
      <line x1="10" y1="55" x2="44" y2="55" stroke="${palette.ink}" stroke-opacity="0.35" stroke-width="1.4"/>
      <line x1="10" y1="60.5" x2="36" y2="60.5" stroke="${palette.ink}" stroke-opacity="0.35" stroke-width="1.4"/>
    </svg>`;
  }

  /* ---------------- Local snapshot of server data ---------------- */
  let DATA = { categories: [], books: [], requests: [], students: [] };

  function categoryName(id) {
    return DATA.categories.find((c) => c.id === id)?.name || "Uncategorized";
  }
  function bookById(id) {
    return DATA.books.find((b) => b.id === Number(id));
  }
  function studentName(id) {
    const s = DATA.students.find((s) => s.id === Number(id));
    return s ? s.fullname : "Unknown Student";
  }
  function bookTitle(id) {
    const b = bookById(id);
    return b ? b.title : "Deleted Book";
  }
  function filterBooks(term, categoryId) {
    const t = (term || "").trim().toLowerCase();
    return DATA.books.filter((b) => {
      const matchesTerm =
        !t ||
        b.title.toLowerCase().includes(t) ||
        b.author.toLowerCase().includes(t) ||
        categoryName(b.category).toLowerCase().includes(t);
      const matchesCat = !categoryId || b.category === Number(categoryId);
      return matchesTerm && matchesCat;
    });
  }

  async function loadData() {
    const [categories, books, requests, students] = await Promise.all([
      Categories.all(),
      Books.all(),
      Requests.all(),
      Students.all(),
    ]);
    DATA = { categories, books, requests, students };
  }

  /* ============================================================
     DASHBOARD
     ============================================================ */
  function renderDashboard() {
    const totalBooks = DATA.books.reduce((sum, b) => sum + b.quantity, 0);
    const availableBooks = DATA.books.reduce((sum, b) => sum + b.available, 0);
    const borrowedBooks = totalBooks - availableBooks;
    const students = DATA.students.length;
    const pending = DATA.requests.filter((r) => r.status === "pending").length;

    const stats = [
      { label: "Total Books", num: totalBooks, cls: "" },
      { label: "Available Books", num: availableBooks, cls: "" },
      { label: "Borrowed Books", num: borrowedBooks, cls: "accent" },
      { label: "Registered Students", num: students, cls: "" },
      { label: "Pending Requests", num: pending, cls: pending > 0 ? "warn" : "" },
    ];
    document.getElementById("stat-grid").innerHTML = stats
      .map(
        (s) => `<div class="stat-card ${s.cls}"><div class="num">${s.num}</div><div class="label">${s.label}</div></div>`
      )
      .join("");

    const recent = [...DATA.requests]
      .sort(
        (a, b) =>
          new Date(b.approveDate || b.returnDate || b.requestDate) -
          new Date(a.approveDate || a.returnDate || a.requestDate)
      )
      .slice(0, 8);
    const body = document.getElementById("recent-tx-body");
    body.innerHTML = recent.length
      ? recent
          .map(
            (r) => `<tr>
              <td>${studentName(r.studentId)}</td>
              <td>${bookTitle(r.bookId)}</td>
              <td>${statusBadge(r.status)}</td>
              <td>${fmtDate(r.approveDate || r.returnDate || r.requestDate)}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="4">No transactions yet.</td></tr>`;
  }

  /* ============================================================
     BOOKS
     ============================================================ */
  function categoryOptionsHTML(selectedId) {
    return DATA.categories
      .map((c) => `<option value="${c.id}" ${c.id === selectedId ? "selected" : ""}>${c.name}</option>`)
      .join("");
  }

  function renderBookFilterCategory() {
    const sel = document.getElementById("book-filter-category");
    const current = sel.value;
    sel.innerHTML = `<option value="">All categories</option>` + categoryOptionsHTML();
    sel.value = current;
  }

  function renderBooks() {
    renderBookFilterCategory();
    const term = document.getElementById("book-search").value;
    const catFilter = document.getElementById("book-filter-category").value;
    const list = filterBooks(term, catFilter);
    const body = document.getElementById("books-body");
    body.innerHTML = list.length
      ? list
          .map(
            (b) => `<tr>
              <td>
                <div style="display:flex; align-items:center; gap:0.7em;">
                  <div class="cover-thumb" style="flex:0 0 34px; width:34px; height:46px; border-radius:3px; overflow:hidden; box-shadow:1px 2px 4px rgba(35,40,35,0.25);">${bookCoverSVG(b)}</div>
                  <div><div class="cell-title">${b.title}</div><div class="cell-sub">${b.isbn}</div></div>
                </div>
              </td>
              <td>${b.author}</td>
              <td>${b.isbn}</td>
              <td>${categoryName(b.category)}</td>
              <td>${b.year}</td>
              <td>${b.quantity}</td>
              <td>${b.available > 0 ? `<span class="badge badge-available">${b.available} free</span>` : `<span class="badge badge-out">Out</span>`}</td>
              <td class="row-actions">
                <button class="btn btn-outline btn-sm" data-edit-book="${b.id}">Edit</button>
                <button class="btn btn-danger btn-sm" data-delete-book="${b.id}">Delete</button>
              </td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="8">No books match your search.</td></tr>`;

    body.querySelectorAll("[data-edit-book]").forEach((btn) =>
      btn.addEventListener("click", () => openBookModal(btn.dataset.editBook))
    );
    body.querySelectorAll("[data-delete-book]").forEach((btn) =>
      btn.addEventListener("click", () => deleteBook(btn.dataset.deleteBook))
    );
  }

  document.getElementById("book-search").addEventListener("input", renderBooks);
  document.getElementById("book-filter-category").addEventListener("change", renderBooks);

  const bookModalBackdrop = document.getElementById("book-modal-backdrop");
  const bookForm = document.getElementById("book-form");
  const bookFormError = document.getElementById("book-form-error");

  function openBookModal(bookId) {
    bookFormError.classList.remove("show");
    document.getElementById("book-category").innerHTML = categoryOptionsHTML();
    if (bookId) {
      const b = bookById(bookId);
      document.getElementById("book-modal-title").textContent = "Edit Book";
      document.getElementById("book-id").value = b.id;
      document.getElementById("book-title").value = b.title;
      document.getElementById("book-author").value = b.author;
      document.getElementById("book-isbn").value = b.isbn;
      document.getElementById("book-category").value = b.category;
      document.getElementById("book-publisher").value = b.publisher;
      document.getElementById("book-year").value = b.year;
      document.getElementById("book-quantity").value = b.quantity;
    } else {
      document.getElementById("book-modal-title").textContent = "Add Book";
      bookForm.reset();
      document.getElementById("book-id").value = "";
    }
    bookModalBackdrop.classList.add("active");
  }
  function closeBookModal() {
    bookModalBackdrop.classList.remove("active");
  }
  document.getElementById("add-book-btn").addEventListener("click", () => {
    if (!DATA.categories.length) {
      toast("Please add a category before adding books.", true);
      setActiveView("categories");
      return;
    }
    openBookModal(null);
  });
  document.getElementById("book-modal-close").addEventListener("click", closeBookModal);
  document.getElementById("book-cancel-btn").addEventListener("click", closeBookModal);
  bookModalBackdrop.addEventListener("click", (e) => {
    if (e.target === bookModalBackdrop) closeBookModal();
  });

  bookForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("book-id").value;
    const quantity = Number(document.getElementById("book-quantity").value);
    const payload = {
      title: document.getElementById("book-title").value.trim(),
      author: document.getElementById("book-author").value.trim(),
      isbn: document.getElementById("book-isbn").value.trim(),
      category: document.getElementById("book-category").value,
      publisher: document.getElementById("book-publisher").value.trim(),
      year: Number(document.getElementById("book-year").value),
      quantity,
    };
    if (quantity < 0) {
      bookFormError.textContent = "Quantity cannot be negative.";
      bookFormError.classList.add("show");
      return;
    }

    try {
      if (id) {
        await Books.update(id, payload);
        toast("Book updated.");
      } else {
        await Books.add(payload);
        toast("Book added to the catalog.");
      }
      closeBookModal();
      await renderAll();
    } catch (err) {
      bookFormError.textContent = err.message;
      bookFormError.classList.add("show");
    }
  });

  async function deleteBook(id) {
    const b = bookById(id);
    if (!b) return;
    if (!confirm(`Delete "${b.title}" from the catalog? This cannot be undone.`)) return;
    try {
      await Books.remove(id);
      toast("Book removed.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  }

  /* ============================================================
     CATEGORIES
     ============================================================ */
  function renderCategories() {
    const body = document.getElementById("categories-body");
    body.innerHTML = DATA.categories.length
      ? DATA.categories
          .map((c) => {
            const count = DATA.books.filter((b) => b.category === c.id).length;
            return `<tr>
              <td class="cell-title">${c.name}</td>
              <td>${count} book${count === 1 ? "" : "s"}</td>
              <td class="row-actions">
                <button class="btn btn-outline btn-sm" data-edit-cat="${c.id}">Edit</button>
                <button class="btn btn-danger btn-sm" data-delete-cat="${c.id}">Delete</button>
              </td>
            </tr>`;
          })
          .join("")
      : `<tr class="empty-row"><td colspan="3">No categories yet. Add one above.</td></tr>`;

    body.querySelectorAll("[data-edit-cat]").forEach((btn) =>
      btn.addEventListener("click", () => openCategoryModal(btn.dataset.editCat))
    );
    body.querySelectorAll("[data-delete-cat]").forEach((btn) =>
      btn.addEventListener("click", () => deleteCategory(btn.dataset.deleteCat))
    );
  }

  document.getElementById("category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("new-category-name");
    const name = input.value.trim();
    if (!name) return;
    try {
      await Categories.add(name);
      input.value = "";
      toast("Category added.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  });

  const catModalBackdrop = document.getElementById("category-modal-backdrop");
  function openCategoryModal(id) {
    const c = DATA.categories.find((c) => c.id === Number(id));
    if (!c) return;
    document.getElementById("category-edit-id").value = c.id;
    document.getElementById("category-edit-name").value = c.name;
    catModalBackdrop.classList.add("active");
  }
  function closeCategoryModal() {
    catModalBackdrop.classList.remove("active");
  }
  document.getElementById("category-modal-close").addEventListener("click", closeCategoryModal);
  document.getElementById("category-edit-cancel").addEventListener("click", closeCategoryModal);
  catModalBackdrop.addEventListener("click", (e) => {
    if (e.target === catModalBackdrop) closeCategoryModal();
  });
  document.getElementById("category-edit-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("category-edit-id").value;
    const name = document.getElementById("category-edit-name").value.trim();
    if (!name) return;
    try {
      await Categories.update(id, name);
      toast("Category updated.");
      closeCategoryModal();
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  });

  async function deleteCategory(id) {
    if (!confirm("Delete this category?")) return;
    try {
      await Categories.remove(id);
      toast("Category deleted.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  }

  /* ============================================================
     PENDING REQUESTS
     ============================================================ */
  function renderRequests() {
    const body = document.getElementById("requests-body");
    const pending = DATA.requests
      .filter((r) => r.status === "pending")
      .sort((a, b) => new Date(a.requestDate) - new Date(b.requestDate));
    body.innerHTML = pending.length
      ? pending
          .map((r) => {
            const book = bookById(r.bookId);
            const available = book ? book.available : 0;
            return `<tr>
              <td>${studentName(r.studentId)}</td>
              <td>${bookTitle(r.bookId)}</td>
              <td>${fmtDate(r.requestDate)}</td>
              <td>${available}</td>
              <td class="row-actions">
                <button class="btn btn-primary btn-sm" data-approve="${r.id}" ${available <= 0 ? "disabled" : ""}>Approve</button>
                <button class="btn btn-danger btn-sm" data-reject="${r.id}">Reject</button>
              </td>
            </tr>`;
          })
          .join("")
      : `<tr class="empty-row"><td colspan="5">No pending requests. All caught up.</td></tr>`;

    body.querySelectorAll("[data-approve]").forEach((btn) =>
      btn.addEventListener("click", () => approveRequest(btn.dataset.approve))
    );
    body.querySelectorAll("[data-reject]").forEach((btn) =>
      btn.addEventListener("click", () => rejectRequest(btn.dataset.reject))
    );
  }

  async function approveRequest(id) {
    try {
      await Requests.approve(id);
      toast("Request approved. Book marked as borrowed.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  }

  async function rejectRequest(id) {
    try {
      await Requests.reject(id);
      toast("Request rejected.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  }

  /* ============================================================
     CONFIRM RETURNS
     ============================================================ */
  function renderReturns() {
    const body = document.getElementById("returns-body");
    const borrowed = DATA.requests
      .filter((r) => r.status === "borrowed")
      .sort((a, b) => new Date(a.approveDate) - new Date(b.approveDate));
    body.innerHTML = borrowed.length
      ? borrowed
          .map(
            (r) => `<tr>
              <td>${studentName(r.studentId)}</td>
              <td>${bookTitle(r.bookId)}</td>
              <td>${fmtDate(r.approveDate)}</td>
              <td class="row-actions">
                <button class="btn btn-brass btn-sm" data-return="${r.id}">Confirm Return</button>
              </td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="4">No books currently on loan.</td></tr>`;

    body.querySelectorAll("[data-return]").forEach((btn) =>
      btn.addEventListener("click", () => confirmReturn(btn.dataset.return))
    );
  }

  async function confirmReturn(id) {
    try {
      await Requests.returnBook(id);
      toast("Return confirmed. Copy is available again.");
      await renderAll();
    } catch (err) {
      toastCaught(err);
    }
  }

  /* ============================================================
     STUDENTS
     ============================================================ */
  function renderStudents() {
    const body = document.getElementById("students-body");
    body.innerHTML = DATA.students.length
      ? DATA.students
          .map(
            (s) => `<tr>
              <td class="cell-title">${s.fullname}</td>
              <td>${s.studentId}</td>
              <td>${s.email}</td>
              <td>${s.username}</td>
              <td>${s.activeBorrows}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="5">No students have registered yet.</td></tr>`;
  }

  /* ============================================================
     REPORTS
     ============================================================ */
  function renderReports() {
    const totalQty = DATA.books.reduce((s, b) => s + b.quantity, 0);
    const totalAvail = DATA.books.reduce((s, b) => s + b.available, 0);
    document.getElementById("inventory-summary").innerHTML = `
      <span><strong>${DATA.books.length}</strong> titles</span>
      <span><strong>${totalQty}</strong> total copies</span>
      <span><strong>${totalAvail}</strong> available</span>
      <span><strong>${totalQty - totalAvail}</strong> on loan</span>
    `;
    document.getElementById("inventory-report-body").innerHTML = DATA.books.length
      ? DATA.books
          .map(
            (b) => `<tr>
              <td class="cell-title">${b.title}</td>
              <td>${categoryName(b.category)}</td>
              <td>${b.quantity}</td>
              <td>${b.available}</td>
              <td>${b.quantity - b.available}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="5">No books in catalog.</td></tr>`;

    const borrowed = DATA.requests.filter((r) => r.status === "borrowed" || r.status === "returned");
    document.getElementById("borrowed-report-body").innerHTML = borrowed.length
      ? borrowed
          .sort((a, b) => new Date(b.approveDate) - new Date(a.approveDate))
          .map(
            (r) => `<tr>
              <td>${studentName(r.studentId)}</td>
              <td>${bookTitle(r.bookId)}</td>
              <td>${fmtDate(r.approveDate)}</td>
              <td>${statusBadge(r.status)}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="4">No borrow records yet.</td></tr>`;

    const returned = DATA.requests.filter((r) => r.status === "returned");
    document.getElementById("returned-report-body").innerHTML = returned.length
      ? returned
          .sort((a, b) => new Date(b.returnDate) - new Date(a.returnDate))
          .map(
            (r) => `<tr>
              <td>${studentName(r.studentId)}</td>
              <td>${bookTitle(r.bookId)}</td>
              <td>${fmtDate(r.returnDate)}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="3">No returns recorded yet.</td></tr>`;
  }

  document.getElementById("print-report-btn").addEventListener("click", () => window.print());

  /* ---------------- Render everything ---------------- */
  async function renderAll() {
    await loadData();
    renderDashboard();
    renderBooks();
    renderCategories();
    renderRequests();
    renderReturns();
    renderStudents();
    renderReports();
  }

  renderAll();
})();
