/* ============================================================
   Athenaeum — Student portal logic (student.html)
   ============================================================ */

(async function () {
  /* ---------------- Auth guard ---------------- */
  let me;
  try {
    me = await Auth.me();
  } catch (e) {
    me = null;
  }
  if (!me || me.role !== "student") {
    window.location.href = "index.html";
    return;
  }
  document.getElementById("who-name").textContent = me.fullname;
  document.getElementById("welcome-heading").textContent = `Welcome back, ${me.fullname.split(" ")[0]}`;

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

  /* ---------------- Mobile nav ---------------- */
  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  /* ---------------- View switching ---------------- */
  const navItems = document.querySelectorAll(".nav-item");
  const views = document.querySelectorAll(".view");
  function setActiveView(name) {
    navItems.forEach((n) => n.classList.toggle("active", n.dataset.view === name));
    views.forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
    document.getElementById("sidebar").classList.remove("open");
    renderAll();
  }
  navItems.forEach((item) => item.addEventListener("click", () => setActiveView(item.dataset.view)));
  document.querySelectorAll("[data-goto]").forEach((btn) =>
    btn.addEventListener("click", () => setActiveView(btn.dataset.goto))
  );

  function fmtDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  function statusBadge(status) {
    const labels = { pending: "Pending", borrowed: "Borrowed", returned: "Returned", rejected: "Rejected" };
    return `<span class="badge badge-${status}">${labels[status] || status}</span>`;
  }

  /* ---------------- Local snapshot of server data ---------------- */
  let DATA = { categories: [], books: [], myRequests: [] };
  function categoryName(id) {
    return DATA.categories.find((c) => c.id === id)?.name || "Uncategorized";
  }
  function hasActiveRequest(bookId) {
    const bid = Number(bookId);
    return DATA.myRequests.some(
      (r) => Number(r.bookId) === bid && (r.status === "pending" || r.status === "borrowed")
    );
  }

  async function loadData() {
    const [categories, books, myRequests] = await Promise.all([
      Categories.all(),
      Books.all(),
      Requests.mine(),
    ]);
    DATA = { categories, books, myRequests };
  }

  /* ============================================================
     CATALOG CARD RENDERER (shared by dashboard + search)
     ============================================================ */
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

  function bookCardHTML(b) {
    const isAvailable = b.available > 0;
    return `<div class="catalog-card">
      <span class="stamp ${isAvailable ? "avail" : "out"}">${isAvailable ? "Available" : "Checked Out"}</span>
      <div class="card-body">
        <div class="cover-thumb">${bookCoverSVG(b)}</div>
        <div class="card-info">
          <span class="cat-tag">${categoryName(b.category)}</span>
          <h4>${b.title}</h4>
          <div class="author">by ${b.author}</div>
        </div>
      </div>
      <div class="meta-line"><span>${b.year}</span><span>${b.available}/${b.quantity} free</span></div>
      <div class="card-actions">
        <button class="btn btn-outline btn-sm btn-block" data-view-book="${b.id}">View Details</button>
      </div>
    </div>`;
  }

  function attachCardHandlers(container) {
    container.querySelectorAll("[data-view-book]").forEach((btn) =>
      btn.addEventListener("click", () => openDetailModal(btn.dataset.viewBook))
    );
  }

  /* ============================================================
     DASHBOARD
     ============================================================ */
  function renderDashboard() {
    const currentlyBorrowed = DATA.myRequests.filter((r) => r.status === "borrowed").length;
    const pending = DATA.myRequests.filter((r) => r.status === "pending").length;
    const historyCount = DATA.myRequests.length;
    const availableTitles = DATA.books.filter((b) => b.available > 0).length;

    const stats = [
      { label: "Books Available to Borrow", num: availableTitles, cls: "" },
      { label: "Currently Borrowed", num: currentlyBorrowed, cls: "accent" },
      { label: "Pending Requests", num: pending, cls: pending > 0 ? "warn" : "" },
      { label: "Total Requests Made", num: historyCount, cls: "" },
    ];
    document.getElementById("stat-grid").innerHTML = stats
      .map(
        (s) => `<div class="stat-card ${s.cls}"><div class="num">${s.num}</div><div class="label">${s.label}</div></div>`
      )
      .join("");

    const recent = [...DATA.books].slice(0, 6);
    const grid = document.getElementById("recent-books-grid");
    grid.innerHTML = recent.length
      ? recent.map(bookCardHTML).join("")
      : `<p>No books in the catalog yet.</p>`;
    attachCardHandlers(grid);
  }

  /* ============================================================
     SEARCH
     ============================================================ */
  function renderSearchCategoryOptions() {
    const sel = document.getElementById("search-category");
    const current = sel.value;
    sel.innerHTML =
      `<option value="">All categories</option>` +
      DATA.categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
    sel.value = current;
  }

  async function renderSearch() {
    renderSearchCategoryOptions();
    const term = document.getElementById("search-input").value;
    const cat = document.getElementById("search-category").value;
    const results = await Books.search(term, cat);
    const grid = document.getElementById("search-grid");
    grid.innerHTML = results.length
      ? results.map(bookCardHTML).join("")
      : `<p>No books match your search. Try a different title, author, or category.</p>`;
    attachCardHandlers(grid);
  }
  document.getElementById("search-input").addEventListener("input", renderSearch);
  document.getElementById("search-category").addEventListener("change", renderSearch);

  /* ============================================================
     BOOK DETAIL MODAL + BORROW REQUEST
     ============================================================ */
  const detailBackdrop = document.getElementById("detail-modal-backdrop");
  const detailError = document.getElementById("detail-error");
  let activeBookId = null;

  async function openDetailModal(bookId) {
    let b;
    try {
      b = await Books.get(bookId);
    } catch (e) {
      toast("This book no longer exists.", true);
      return;
    }
    activeBookId = bookId;
    detailError.classList.remove("show");
    document.getElementById("detail-cover").innerHTML = bookCoverSVG(b);
    document.getElementById("detail-cat").textContent = categoryName(b.category);
    document.getElementById("detail-title").textContent = b.title;
    document.getElementById("detail-author").textContent = `by ${b.author}`;
    document.getElementById("detail-isbn").textContent = b.isbn;
    document.getElementById("detail-publisher").textContent = b.publisher;
    document.getElementById("detail-year").textContent = b.year;
    document.getElementById("detail-available").textContent = `${b.available} of ${b.quantity}`;

    const borrowBtn = document.getElementById("detail-borrow-btn");
    const alreadyActive = hasActiveRequest(b.id);
    if (b.available <= 0) {
      borrowBtn.disabled = true;
      borrowBtn.textContent = "No Copies Available";
    } else if (alreadyActive) {
      borrowBtn.disabled = true;
      borrowBtn.textContent = "Request Already Active";
    } else {
      borrowBtn.disabled = false;
      borrowBtn.textContent = "Submit Borrow Request";
    }
    detailBackdrop.classList.add("active");
  }
  function closeDetailModal() {
    detailBackdrop.classList.remove("active");
    activeBookId = null;
  }
  document.getElementById("detail-modal-close").addEventListener("click", closeDetailModal);
  document.getElementById("detail-close-btn").addEventListener("click", closeDetailModal);
  detailBackdrop.addEventListener("click", (e) => {
    if (e.target === detailBackdrop) closeDetailModal();
  });

  document.getElementById("detail-borrow-btn").addEventListener("click", async () => {
    if (!activeBookId) return;
    try {
      await Requests.add(activeBookId);
      toast("Borrow request submitted. Awaiting librarian approval.");
      closeDetailModal();
      await renderAll();
    } catch (err) {
      detailError.textContent = err.message;
      detailError.classList.add("show");
    }
  });

  /* ============================================================
     CURRENTLY BORROWED
     ============================================================ */
  function renderBorrowed() {
    const body = document.getElementById("borrowed-body");
    const list = DATA.myRequests.filter((r) => r.status === "borrowed");
    body.innerHTML = list.length
      ? list
          .map((r) => {
            const b = DATA.books.find((bk) => bk.id === r.bookId);
            return `<tr>
              <td class="cell-title">${r.bookTitle || "Deleted Book"}</td>
              <td>${b ? categoryName(b.category) : "—"}</td>
              <td>${fmtDate(r.approveDate)}</td>
              <td>${statusBadge(r.status)}</td>
            </tr>`;
          })
          .join("")
      : `<tr class="empty-row"><td colspan="4">You have no books checked out right now.</td></tr>`;
  }

  /* ============================================================
     PENDING REQUESTS
     ============================================================ */
  function renderPending() {
    const body = document.getElementById("pending-body");
    const list = DATA.myRequests.filter((r) => r.status === "pending");
    body.innerHTML = list.length
      ? list
          .map(
            (r) => `<tr>
              <td class="cell-title">${r.bookTitle || "Deleted Book"}</td>
              <td>${fmtDate(r.requestDate)}</td>
              <td>${statusBadge(r.status)}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="3">No pending requests.</td></tr>`;
  }

  /* ============================================================
     HISTORY
     ============================================================ */
  function renderHistory() {
    const body = document.getElementById("history-body");
    const list = [...DATA.myRequests].sort((a, b) => new Date(b.requestDate) - new Date(a.requestDate));
    body.innerHTML = list.length
      ? list
          .map(
            (r) => `<tr>
              <td class="cell-title">${r.bookTitle || "Deleted Book"}</td>
              <td>${fmtDate(r.requestDate)}</td>
              <td>${fmtDate(r.approveDate)}</td>
              <td>${fmtDate(r.returnDate)}</td>
              <td>${statusBadge(r.status)}</td>
            </tr>`
          )
          .join("")
      : `<tr class="empty-row"><td colspan="5">You haven't made any borrow requests yet.</td></tr>`;
  }

  /* ---------------- Render everything ---------------- */
  async function renderAll() {
    await loadData();
    renderDashboard();
    await renderSearch();
    renderBorrowed();
    renderPending();
    renderHistory();
  }

  renderAll();
})();
