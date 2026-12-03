const app = {
  uploadedCoverDataUrl: "",
  regAvatarDataUrl: "",
  editAvatarDataUrl: "",
  favOnlyFilter: false,

  init() {
    const savedTheme = localStorage.getItem("elib_theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);
    // Pastikan akun admin default selalu ada
    try {
      if (typeof StorageService !== "undefined" && StorageService.ensureDefaultAdmin) {
        StorageService.ensureDefaultAdmin();
      }
    } catch (_) {}
    this.setupSecretAdminTriggers();
    this.setupAndroidFloatBar();
    this.setupDismissibleOverlays();
    this.updateAuthUI();
    this.checkUrlAccess();
    this.refreshAll();
  },

  setupAndroidFloatBar() {
    const isMobile = window.matchMedia("(max-width: 768px)").matches || /Android/i.test(navigator.userAgent);
    const dismissed = sessionStorage.getItem("android_float_dismissed") === "1";
    const bar = document.getElementById("androidFloatBar");
    const reopen = document.getElementById("androidFloatReopen");
    if (!bar || !reopen) return;

    if (isMobile && !dismissed) {
      bar.classList.remove("hidden");
      reopen.classList.add("hidden");
    } else if (isMobile && dismissed) {
      bar.classList.add("hidden");
      reopen.classList.remove("hidden");
    } else {
      bar.classList.add("hidden");
      reopen.classList.add("hidden");
    }
  },

  hideAndroidFloatBar() {
    sessionStorage.setItem("android_float_dismissed", "1");
    const bar = document.getElementById("androidFloatBar");
    const reopen = document.getElementById("androidFloatReopen");
    if (bar) bar.classList.add("hidden");
    if (reopen) reopen.classList.remove("hidden");
  },

  showAndroidFloatBar() {
    sessionStorage.removeItem("android_float_dismissed");
    const bar = document.getElementById("androidFloatBar");
    const reopen = document.getElementById("androidFloatReopen");
    if (reopen) reopen.classList.add("hidden");
    if (bar) bar.classList.remove("hidden");
  },

  setupDismissibleOverlays() {
    document.querySelectorAll(".modal").forEach((modal) => {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          this.closeModals();
        }
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeModals();
      }
    });
  },

  // Pintu masuk rahasia untuk Admin:
  // 1. Tekan Ctrl + Shift + L di halaman mana saja
  // 2. Atau buka URL dengan ?portal=admin (contoh: https://web-anda.netlify.app/?portal=admin)
  setupSecretAdminTriggers() {
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "L" || e.key === "l")) {
        e.preventDefault();
        this.openSecretAdminModal();
      }
    });
  },

  checkUrlAccess() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("portal") === "admin") {
      window.history.replaceState({}, document.title, window.location.pathname);
      if (this.isAdmin()) {
        this.navigate("admin");
      } else {
        this.openSecretAdminModal();
      }
    }
  },

  async syncFromCloud() {
    if (!window.cloudStore) return;
    const cloudBooks = await window.cloudStore.fetchBooks();
    if (cloudBooks && cloudBooks.length > 0) {
      StorageService.saveBooks(cloudBooks);
      this.refreshAll();
    }
  },

  refreshAll() {
    this.populateCategorySelects();
    this.updateFavBadge();
    this.renderBooks();
    this.renderFavorites();
    this.renderDashboard();
    if (this.isAdmin()) {
      this.renderAdmin();
    }
  },

  updateFavBadge() {
    const favs = StorageService.getFavorites();
    const books = StorageService.getBooks();
    const validCount = favs.filter(id => books.some(b => b.id === id)).length;
    const badge = document.getElementById("favNavBadge");
    if (badge) badge.textContent = validCount;
  },

  toggleFavOnlyFilter() {
    this.favOnlyFilter = !this.favOnlyFilter;
    const btn = document.getElementById("favOnlyBtn");
    if (btn) {
      btn.classList.toggle("active", this.favOnlyFilter);
      btn.textContent = this.favOnlyFilter ? "★ Hanya Pilihan" : "☆ Hanya Pilihan";
    }
    this.renderBooks();
  },

  toggleFavorite(bookId, event) {
    if (event) event.stopPropagation();
    StorageService.toggleFavorite(bookId);
    this.refreshAll();
    const detailView = document.getElementById("view-detail");
    if (detailView && detailView.classList.contains("active")) {
      this.showDetail(bookId);
    }
  },

  navigate(viewName) {
    if (viewName === "admin" && !this.isAdmin()) {
      viewName = "library";
    }

    document.querySelectorAll(".view-section").forEach(el => el.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach(el => el.classList.remove("active"));

    const target = document.getElementById(`view-${viewName}`);
    if (target) {
      target.classList.remove("hidden");
      target.classList.add("active");
    }

    const navBtn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
    if (navBtn) navBtn.classList.add("active");
    this.refreshAll();
  },

  toggleTheme() {
    const curr = document.documentElement.getAttribute("data-theme");
    const next = curr === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("elib_theme", next);
  },

  // MODAL AUTH TERPISAH (MASUK vs DAFTAR)
  openAuthModal(mode = "login") {
    this.regAvatarDataUrl = "";
    const prevImg = document.getElementById("regAvatarPreview");
    const prevPh = document.getElementById("regAvatarPlaceholder");
    if (prevImg) { prevImg.src = ""; prevImg.classList.add("hidden"); }
    if (prevPh) prevPh.classList.remove("hidden");
    const regForm = document.getElementById("registerForm");
    if (regForm) regForm.reset();
    this.switchAuthTab(mode);
    document.getElementById("authModal").classList.remove("hidden");
  },

  compressAvatarImage(file, callback) {
    if (!file) {
      callback("");
      return;
    }
    const readerFile = new FileReader();
    readerFile.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const size = 180;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        callback(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = ev.target.result;
    };
    readerFile.readAsDataURL(file);
  },

  previewRegAvatar(e) {
    const file = e.target.files && e.target.files[0];
    const prevImg = document.getElementById("regAvatarPreview");
    const prevPh = document.getElementById("regAvatarPlaceholder");
    this.compressAvatarImage(file, (dataUrl) => {
      this.regAvatarDataUrl = dataUrl;
      if (dataUrl && prevImg && prevPh) {
        prevImg.src = dataUrl;
        prevImg.classList.remove("hidden");
        prevPh.classList.add("hidden");
      } else if (prevImg && prevPh) {
        prevImg.src = "";
        prevImg.classList.add("hidden");
        prevPh.classList.remove("hidden");
      }
    });
  },

  openProfileModal() {
    const user = StorageService.getUser();
    if (!user || user.role === "admin") return;
    this.editAvatarDataUrl = user.avatar || "";
    document.getElementById("editProfileFullname").value = user.fullname || user.username;
    document.getElementById("editProfileUsername").value = user.username;
    const msgEl = document.getElementById("profileSaveMsg");
    if (msgEl) msgEl.classList.add("hidden");

    const prevImg = document.getElementById("editAvatarPreview");
    const prevPh = document.getElementById("editAvatarPlaceholder");
    if (this.editAvatarDataUrl) {
      prevImg.src = this.editAvatarDataUrl;
      prevImg.classList.remove("hidden");
      prevPh.classList.add("hidden");
    } else {
      prevImg.src = "";
      prevImg.classList.add("hidden");
      prevPh.classList.remove("hidden");
    }
    document.getElementById("profileModal").classList.remove("hidden");
  },

  previewEditAvatar(e) {
    const file = e.target.files && e.target.files[0];
    const prevImg = document.getElementById("editAvatarPreview");
    const prevPh = document.getElementById("editAvatarPlaceholder");
    this.compressAvatarImage(file, (dataUrl) => {
      this.editAvatarDataUrl = dataUrl;
      if (dataUrl) {
        prevImg.src = dataUrl;
        prevImg.classList.remove("hidden");
        prevPh.classList.add("hidden");
      }
    });
  },

  clearEditAvatar() {
    this.editAvatarDataUrl = "";
    const prevImg = document.getElementById("editAvatarPreview");
    const prevPh = document.getElementById("editAvatarPlaceholder");
    const fileInput = document.getElementById("editAvatarFile");
    if (fileInput) fileInput.value = "";
    if (prevImg) { prevImg.src = ""; prevImg.classList.add("hidden"); }
    if (prevPh) prevPh.classList.remove("hidden");
  },

  saveProfileChanges(e) {
    e.preventDefault();
    const user = StorageService.getUser();
    if (!user || user.role === "admin") return;
    const newFullname = document.getElementById("editProfileFullname").value.trim();
    if (!newFullname) return;

    StorageService.updateReaderProfile(user.username, newFullname, this.editAvatarDataUrl);
    const updatedSession = {
      ...user,
      fullname: newFullname,
      avatar: this.editAvatarDataUrl
    };
    StorageService.setUser(updatedSession);
    this.updateAuthUI();

    const msgEl = document.getElementById("profileSaveMsg");
    msgEl.className = "text-success";
    msgEl.textContent = "Profil & foto berhasil diperbarui!";
    msgEl.classList.remove("hidden");
    setTimeout(() => this.closeModals(), 850);
  },
  switchAuthTab(mode) {
    const isLogin = mode === "login";
    document.getElementById("authModalTitle").textContent = isLogin ? "Masuk ke Akun" : "Daftar Akun Baru";
    document.getElementById("tabLogin").classList.toggle("active", isLogin);
    document.getElementById("tabRegister").classList.toggle("active", !isLogin);
    document.getElementById("loginForm").classList.toggle("hidden", !isLogin);
    document.getElementById("registerForm").classList.toggle("hidden", isLogin);
    document.getElementById("loginError").classList.add("hidden");
    document.getElementById("registerError").classList.add("hidden");
  },
  openSecretAdminModal() {
    const errEl = document.getElementById("adminAuthError");
    const form = document.getElementById("secretAdminForm");
    const modal = document.getElementById("secretAdminModal");
    if (errEl) {
      errEl.classList.add("hidden");
      errEl.textContent = "Kredensial tidak valid. Coba lagi.";
    }
    if (form) form.reset();
    if (modal) {
      modal.classList.remove("hidden");
      // Fokus ke input agar langsung bisa mengetik
      setTimeout(() => {
        const input = document.getElementById("secretAdminUser");
        if (input) input.focus();
      }, 80);
    }
  },
  closeModals() {
    document.querySelectorAll(".modal").forEach(m => m.classList.add("hidden"));
  },
  handleLogin(e) {
    e.preventDefault();
    const username = document.getElementById("loginUsername").value.trim();
    const password = document.getElementById("loginPassword").value;
    const errEl = document.getElementById("loginError");

    if (!username || !password) {
      errEl.textContent = "Username dan kata sandi wajib diisi.";
      errEl.classList.remove("hidden");
      return;
    }

    const res = StorageService.authenticateReader(username, password);
    if (!res.ok) {
      errEl.textContent = res.message;
      errEl.classList.remove("hidden");
      return;
    }

    errEl.classList.add("hidden");
    StorageService.setUser({
      username: res.user.username,
      fullname: res.user.fullname,
      avatar: res.user.avatar || "",
      role: "reader"
    });
    this.closeModals();
    this.updateAuthUI();
    this.refreshAll();
  },
  handleRegister(e) {
    e.preventDefault();
    const fullname = document.getElementById("regFullname").value.trim();
    const username = document.getElementById("regUsername").value.trim();
    const password = document.getElementById("regPassword").value;
    const confirm = document.getElementById("regPasswordConfirm").value;
    const errEl = document.getElementById("registerError");

    if (password !== confirm) {
      errEl.textContent = "Konfirmasi kata sandi tidak cocok.";
      errEl.classList.remove("hidden");
      return;
    }

    const res = StorageService.registerUser(fullname, username, password, this.regAvatarDataUrl);
    if (!res.ok) {
      errEl.textContent = res.message;
      errEl.classList.remove("hidden");
      return;
    }

    errEl.classList.add("hidden");
    StorageService.setUser({
      username: res.user.username,
      fullname: res.user.fullname,
      avatar: res.user.avatar || "",
      role: "reader"
    });
    this.regAvatarDataUrl = "";
    this.closeModals();
    this.updateAuthUI();
    this.refreshAll();
  },
  handleSecretAdminAuth(e) {
    e.preventDefault();
    const u = (document.getElementById("secretAdminUser") || {}).value || "";
    const p = (document.getElementById("secretAdminPass") || {}).value || "";
    const errEl = document.getElementById("adminAuthError");
    const submitBtn = e.target && e.target.querySelector
      ? e.target.querySelector('button[type="submit"]')
      : null;

    const resetBtn = () => {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Verifikasi Masuk";
      }
    };

    if (!String(u).trim() || !String(p).trim()) {
      if (errEl) {
        errEl.textContent = "Admin ID dan kata sandi wajib diisi.";
        errEl.classList.remove("hidden");
      }
      resetBtn();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi...";
    }

    try {
      const matchedAdmin = StorageService.authenticateAdmin(
        String(u).trim(),
        String(p).trim()
      );

      if (matchedAdmin) {
        if (errEl) errEl.classList.add("hidden");
        StorageService.setUser({
          username: matchedAdmin.username,
          role: "admin"
        });
        this.closeModals();
        this.updateAuthUI();
        this.refreshAll();
        this.navigate("admin");
      } else {
        if (errEl) {
          errEl.textContent = "Admin ID atau kata sandi salah. Akses ditolak.";
          errEl.classList.remove("hidden");
        }
        const content = document.querySelector("#secretAdminModal .modal-content");
        if (content) {
          content.classList.remove("shake-error");
          void content.offsetWidth;
          content.classList.add("shake-error");
        }
      }
    } catch (err) {
      console.error("Admin login error:", err);
      if (errEl) {
        errEl.textContent = "Terjadi kesalahan. Coba lagi atau refresh halaman.";
        errEl.classList.remove("hidden");
      }
    } finally {
      resetBtn();
    }
  },
  logout() {
    StorageService.setUser(null);
    this.updateAuthUI();
    this.navigate("library");
  },
  updateAuthUI() {
    const user = StorageService.getUser();
    const authArea = document.getElementById("authArea");
    const adminBtns = document.querySelectorAll(".admin-only");
    const adminSection = document.getElementById("view-admin");

    if (user && user.role === "admin") {
      authArea.innerHTML = `
        <span class="text-muted">Admin: <strong>${user.username}</strong></span>
        <button class="btn btn-outline btn-sm" onclick="app.logout()">Keluar</button>
      `;
      adminBtns.forEach(btn => btn.classList.remove("hidden"));
      adminSection.classList.remove("hidden");
    } else if (user) {
      const displayName = user.fullname || user.username;
      const initial = displayName.charAt(0).toUpperCase();
      const avatarHtml = user.avatar
        ? `<img src="${user.avatar}" alt="${displayName}" class="nav-user-avatar" />`
        : `<span class="nav-user-avatar-fallback">${initial}</span>`;
      authArea.innerHTML = `
        <button type="button" class="user-profile-pill" onclick="app.openProfileModal()" title="Ubah foto & profil">
          ${avatarHtml}
          <span>${displayName}</span>
        </button>
        <button class="btn btn-outline btn-sm" onclick="app.logout()">Keluar</button>
      `;
      adminBtns.forEach(btn => btn.classList.add("hidden"));
      adminSection.classList.add("hidden");
    } else {
      authArea.innerHTML = `
        <button class="btn btn-outline btn-sm" onclick="app.openAuthModal('login')">Masuk</button>
        <button class="btn btn-primary btn-sm" onclick="app.openAuthModal('register')">Daftar</button>
      `;
      adminBtns.forEach(btn => btn.classList.add("hidden"));
      adminSection.classList.add("hidden");
    }
  },


  selectedRating: 5,

  setSelectedRating(val) {
    this.selectedRating = Number(val) || 5;
    const hiddenInput = document.getElementById("reviewRatingValue");
    if (hiddenInput) hiddenInput.value = String(this.selectedRating);
    document.querySelectorAll(".star-pick-btn").forEach((btn) => {
      const starVal = Number(btn.getAttribute("data-star"));
      btn.classList.toggle("active", starVal <= this.selectedRating);
    });
  },

  submitReview(e, bookId) {
    e.preventDefault();
    const user = StorageService.getUser();
    const authorInput = document.getElementById("reviewAuthorName");
    const commentInput = document.getElementById("reviewCommentText");
    const ratingVal = Number(document.getElementById("reviewRatingValue")?.value || this.selectedRating || 5);

    const authorName = user
      ? (user.fullname || user.username)
      : ((authorInput && authorInput.value.trim()) || "Pembaca Tamu");
    const comment = (commentInput && commentInput.value.trim()) || "";

    if (!comment) return;

    const authorKey = user ? `user:${user.username}` : `guest:${authorName.toLowerCase()}`;
    const item = {
      id: "rev-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      author: authorName,
      authorAvatar: (user && user.avatar) ? user.avatar : "",
      authorKey: user ? `user:${user.username}` : null,
      rating: Math.min(5, Math.max(1, ratingVal)),
      comment,
      createdAt: new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
    };

    StorageService.saveReview(bookId, item);
    this.showDetail(bookId);
    this.renderBooks();
  },

  deleteReviewItem(bookId, reviewId) {
    StorageService.deleteReview(bookId, reviewId);
    this.showDetail(bookId);
    this.renderBooks();
  },

  renderReviewsHtml(bookId) {
    const reviews = StorageService.getReviews(bookId);
    const user = StorageService.getUser();
    const currentRating = this.selectedRating || 5;

    const starsHtml = [1, 2, 3, 4, 5].map((n) => `
      <button type="button" class="star-pick-btn ${n <= currentRating ? "active" : ""}" data-star="${n}" onclick="app.setSelectedRating(${n})" aria-label="Beri ${n} bintang">★</button>
    `).join("");

    const listHtml = reviews.length === 0
      ? `<p class="text-muted">Belum ada komentar untuk buku ini. Jadilah yang pertama memberikan ulasan!</p>`
      : reviews.map((r) => {
          const canDelete = (user && user.role === "admin") || (user && r.authorKey === `user:${user.username}`);
          const starBadge = r.rating ? "★".repeat(Number(r.rating)) + "☆".repeat(5 - Number(r.rating)) : "";
          return `
            <div class="review-item">
              <div class="review-item-head">
                <div style="display:flex; align-items:center; gap:0.5rem;">
                  ${r.authorAvatar
                    ? `<img src="${r.authorAvatar}" alt="${r.author}" class="review-avatar" />`
                    : `<span class="review-avatar-fallback">${String(r.author || "P").charAt(0).toUpperCase()}</span>`}
                  <div>
                    <span class="review-author">${r.author}</span>
                    <span class="text-muted" style="margin-left:0.45rem; font-size:0.78rem;">${r.createdAt || ""}</span>
                  </div>
                </div>
                <div style="display:flex; align-items:center; gap:0.5rem;">
                  ${starBadge ? `<span class="review-stars">${starBadge} (${r.rating}/5)</span>` : ""}
                  ${canDelete ? `<button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.5rem; font-size:0.72rem;" onclick="app.deleteReviewItem('${bookId}', '${r.id}')">Hapus</button>` : ""}
                </div>
              </div>
              <p class="review-comment-text">${r.comment}</p>
            </div>
          `;
        }).join("");

    return `
      <div class="detail-reviews-section">
        <h3 style="margin-bottom:0.85rem;">Rating & Komentar Pembaca (${reviews.length})</h3>
        <form class="review-form-box" onsubmit="app.submitReview(event, '${bookId}')">
          <div class="form-row" style="align-items:center;">
            <div class="form-group" style="margin-bottom:0.65rem;">
              <label>Rating Anda</label>
              <div class="star-picker">${starsHtml}</div>
              <input type="hidden" id="reviewRatingValue" value="${currentRating}" />
            </div>
            ${!user ? `
              <div class="form-group" style="margin-bottom:0.65rem;">
                <label>Nama Tampilan (Opsional)</label>
                <input type="text" id="reviewAuthorName" placeholder="Contoh: Pembaca Tamu" />
              </div>
            ` : `
              <div class="form-group" style="margin-bottom:0.65rem;">
                <label>Menulis Sebagai</label>
                <div class="text-muted" style="padding-top:0.4rem;"><strong>${user.fullname || user.username}</strong></div>
              </div>
            `}
          </div>
          <div class="form-group" style="margin-bottom:0.75rem;">
            <label>Komentar / Ulasan Buku *</label>
            <textarea id="reviewCommentText" rows="3" required placeholder="Bagikan pendapat atau catatan Anda tentang buku ini..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Kirim Rating & Komentar</button>
        </form>
        <div class="reviews-list">${listHtml}</div>
      </div>
    `;
  },

  // CATALOG & FILTER
  populateCategorySelects() {
    const cats = StorageService.getCategories();
    const filterSel = document.getElementById("categoryFilter");
    const bookSel = document.getElementById("bookCategory");
    const currentFilter = filterSel.value;

    filterSel.innerHTML = `<option value="all">Semua Kategori</option>` +
      cats.map(c => `<option value="${c}">${c}</option>`).join("");
    filterSel.value = cats.includes(currentFilter) ? currentFilter : "all";

    bookSel.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join("");
  },

  filterBooks() {
    this.renderBooks();
  },

  renderBooks() {
    const books = StorageService.getBooks();
    const progressMap = StorageService.getProgressMap();
    const q = (document.getElementById("searchInput").value || "").toLowerCase();
    const cat = document.getElementById("categoryFilter").value;

    const favIds = StorageService.getFavorites();
    const filtered = books.filter(b => {
      const matchText = b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q);
      const matchCat = cat === "all" || b.category === cat;
      const matchFav = !this.favOnlyFilter || favIds.includes(b.id);
      return matchText && matchCat && matchFav;
    });

    document.getElementById("bookCount").textContent = `${filtered.length} buku`;
    const grid = document.getElementById("booksGrid");

    if (filtered.length === 0) {
      grid.innerHTML = `<p class="text-muted">Tidak ada buku yang cocok dengan pencarian Anda.</p>`;
      return;
    }

    grid.innerHTML = filtered.map(book => {
      const prog = progressMap[book.id];
      const pct = prog ? prog.percent : 0;
      const isFav = favIds.includes(book.id);
      const ratingInfo = StorageService.getRatingSummary(book.id);
      return `
        <div class="book-card">
          <div class="book-cover">
            <span class="book-badge">${book.category}</span>
            <button type="button" class="fav-card-btn ${isFav ? "is-fav" : ""}" onclick="app.toggleFavorite('${book.id}', event)" title="${isFav ? "Hapus dari Pilihan" : "Tandai Pilihan"}">
              ${isFav ? "★" : "☆"}
            </button>
            ${book.cover
              ? `<img src="${book.cover}" alt="${book.title}" onerror="this.style.display='none'"/>`
              : `<div class="book-cover-fallback">${book.title}</div>`
            }
          </div>
          <div class="book-info">
            <div class="book-title">${book.title}</div>
            <div class="book-author">${book.author}</div>
            <div class="book-rating-row">
              <span>${ratingInfo.count > 0 ? "★ " + ratingInfo.avg.toFixed(1) : "☆ Belum ada rating"}</span>
              <span class="book-rating-count">${ratingInfo.count > 0 ? "(" + ratingInfo.count + ")" : ""}</span>
            </div>
            ${pct > 0 ? `
              <div class="progress-mini" title="Progres: ${pct}%">
                <div class="progress-mini-fill" style="width:${pct}%"></div>
              </div>
            ` : ""}
            <div class="book-actions">
              <button class="btn btn-primary btn-sm" style="flex:1" onclick="reader.open('${book.id}')">
                ${pct > 0 ? `Lanjut (${pct}%)` : "Baca Sekarang"}
              </button>
              <button class="btn btn-outline btn-sm" onclick="app.showDetail('${book.id}')">Detail</button>
            </div>
          </div>
        </div>
      `;
    }).join("");
  },

  showDetail(bookId) {
    const book = StorageService.getBooks().find(b => b.id === bookId);
    if (!book) return;
    const prog = StorageService.getProgressMap()[book.id];
    const isFav = StorageService.isFavorite(book.id);

    const ratingSummary = StorageService.getRatingSummary(book.id);
    this.selectedRating = 5;

    document.getElementById("bookDetailContainer").innerHTML = `
      <div class="book-cover" style="height:340px; border-radius:12px;">
        ${book.cover ? `<img src="${book.cover}" alt="${book.title}"/>` : `<div class="book-cover-fallback">${book.title}</div>`}
      </div>
      <div>
        <span class="badge-live" style="margin-left:0; background:var(--primary);">${book.category}</span>
        <h1 style="margin:0.5rem 0;">${book.title}</h1>
        <p class="text-muted mb-3">Penulis: <strong>${book.author}</strong></p>
        <div class="detail-rating-summary">
          <span>★ ${ratingSummary.count > 0 ? `${ratingSummary.avg.toFixed(1)} / 5.0` : "Belum ada rating"}</span>
          <span class="text-muted" style="font-weight:600;">(${ratingSummary.count} rating • ${ratingSummary.totalReviews} komentar)</span>
        </div>
        <p style="margin-bottom:1.5rem;">${book.description || "Tidak ada deskripsi tambahan."}</p>
        ${prog ? `<p class="mb-3">Progres terakhir: <strong>Halaman ${prog.currentPage} dari ${prog.totalPages} (${prog.percent}%)</strong></p>` : ""}
        <div style="display:flex; gap:0.75rem; flex-wrap:wrap;">
          <button class="btn btn-primary" onclick="reader.open('${book.id}')">📖 Mulai Baca PDF</button>
          <button class="btn btn-outline btn-fav-detail ${isFav ? "is-fav" : ""}" onclick="app.toggleFavorite('${book.id}')">
            ${isFav ? "★ Tersimpan di Pilihan" : "☆ Tandai Pilihan"}
          </button>
          <button class="btn btn-outline" onclick="app.shareBook('${book.title}')">🔗 Bagikan Tautan Web</button>
        </div>
      </div>
      ${this.renderReviewsHtml(book.id)}
    `;
    this.navigate("detail");
  },

  shareBook(title) {
    navigator.clipboard?.writeText(window.location.origin + window.location.pathname);
    alert(`Tautan perpustakaan untuk buku "${title}" telah disalin! Kirimkan link web ini ke teman Anda.`);
  },

  renderFavorites() {
    const books = StorageService.getBooks();
    const favIds = StorageService.getFavorites();
    const progressMap = StorageService.getProgressMap();
    const favBooks = books.filter(b => favIds.includes(b.id));

    const statsEl = document.getElementById("favStats");
    if (statsEl) statsEl.textContent = `${favBooks.length} Buku Favorit`;

    const grid = document.getElementById("favoritesGrid");
    if (!grid) return;

    if (favBooks.length === 0) {
      grid.innerHTML = `<p class="text-muted">Belum ada buku favorit. Klik ikon hati (☆) pada kartu buku di katalog untuk menambahkannya ke sini!</p>`;
      return;
    }

    grid.innerHTML = favBooks.map(book => {
      const prog = progressMap[book.id];
      const pct = prog ? prog.percent : 0;
      const ratingInfo = StorageService.getRatingSummary(book.id);
      return `
        <div class="book-card">
          <div class="book-cover">
            <span class="book-badge">${book.category}</span>
            <button type="button" class="fav-card-btn is-fav" onclick="app.toggleFavorite('${book.id}', event)" title="Hapus dari Pilihan">★</button>
            ${book.cover
              ? `<img src="${book.cover}" alt="${book.title}" onerror="this.style.display='none'"/>`
              : `<div class="book-cover-fallback">${book.title}</div>`
            }
          </div>
          <div class="book-info">
            <div class="book-title">${book.title}</div>
            <div class="book-author">${book.author}</div>
            <div class="book-rating-row">
              <span>${ratingInfo.count > 0 ? "★ " + ratingInfo.avg.toFixed(1) : "☆ Belum ada rating"}</span>
              <span class="book-rating-count">${ratingInfo.count > 0 ? "(" + ratingInfo.count + ")" : ""}</span>
            </div>
            ${pct > 0 ? `
              <div class="progress-mini" title="Progres: ${pct}%">
                <div class="progress-mini-fill" style="width:${pct}%"></div>
              </div>
            ` : ""}
            <div class="book-actions">
              <button class="btn btn-primary btn-sm" style="flex:1" onclick="reader.open('${book.id}')">
                ${pct > 0 ? `Lanjut (${pct}%)` : "Baca Sekarang"}
              </button>
              <button class="btn btn-outline btn-sm" onclick="app.showDetail('${book.id}')">Detail</button>
            </div>
          </div>
        </div>
      `;
    }).join("");
  },

  // DASHBOARD READER
  renderDashboard() {
    const books = StorageService.getBooks();
    const progressMap = StorageService.getProgressMap();
    const readBooks = books.filter(b => progressMap[b.id]);

    document.getElementById("userStats").textContent = `${readBooks.length} Buku Dibaca`;
    const grid = document.getElementById("progressGrid");

    if (readBooks.length === 0) {
      grid.innerHTML = `<p class="text-muted">Belum ada riwayat bacaan. Buka katalog dan mulai membaca buku pertama Anda!</p>`;
      return;
    }

    grid.innerHTML = readBooks.map(book => {
      const p = progressMap[book.id];
      const ratingInfo = StorageService.getRatingSummary(book.id);
      return `
        <div class="book-card">
          <div class="book-info">
            <div class="book-title">${book.title}</div>
            <div class="book-author">${book.author}</div>
            <div class="book-rating-row">
              <span>${ratingInfo.count > 0 ? "★ " + ratingInfo.avg.toFixed(1) : "☆ Belum ada rating"}</span>
              <span class="book-rating-count">${ratingInfo.count > 0 ? "(" + ratingInfo.count + ")" : ""}</span>
            </div>
            <p class="text-muted mb-3">Halaman ${p.currentPage} / ${p.totalPages} (${p.percent}%)</p>
            <div class="progress-mini"><div class="progress-mini-fill" style="width:${p.percent}%"></div></div>
            <button class="btn btn-primary btn-sm w-100" onclick="reader.open('${book.id}')">Lanjutkan Membaca</button>
          </div>
        </div>
      `;
    }).join("");
  },

  // ADMIN FUNCTIONS
  isAdmin() {
    const user = StorageService.getUser();
    return user && user.role === "admin";
  },

  renderAdmin() {
    if (!this.isAdmin()) return;
    const books = StorageService.getBooks();
    const cats = StorageService.getCategories();
    const currentUser = StorageService.getUser();
    const adminList = StorageService.getAdminList();

    document.getElementById("statTotalBooks").textContent = books.length;
    document.getElementById("statTotalCats").textContent = cats.length;
    document.getElementById("statAdminName").textContent = `${currentUser.username} (${adminList.length} admin)`;

    const tbody = document.getElementById("adminBooksTable");
    tbody.innerHTML = books.map(b => `
      <tr>
        <td>${b.cover ? `<img src="${b.cover}" style="width:42px;height:56px;object-fit:cover;border-radius:6px;"/>` : "📘"}</td>
        <td><strong>${b.title}</strong><br/><span class="text-muted">${b.author}</span></td>
        <td>${b.category}</td>
        <td>${b.pdfUrl ? `<a href="${b.pdfUrl}" target="_blank">Link PDF ↗</a>` : "Teks Internal"}</td>
        <td>
          <button class="btn btn-danger btn-sm" onclick="app.deleteBook('${b.id}')">Hapus</button>
        </td>
      </tr>
    `).join("");
  },

  renderAdminAccountsList() {
    const listEl = document.getElementById("adminAccountsList");
    if (!listEl) return;
    const admins = StorageService.getAdminList();
    const currentUser = StorageService.getUser();
    listEl.innerHTML = admins.map((adm) => {
      const isMe = currentUser && String(adm.username).toLowerCase() === String(currentUser.username).toLowerCase();
      return `
        <li style="align-items:center;">
          <span><strong>${adm.username}</strong> ${isMe ? '<span class="badge-live">Aktif</span>' : ''}</span>
          ${(!isMe && admins.length > 1)
            ? `<button type="button" class="btn btn-danger btn-sm" onclick="app.removeAdminItem('${adm.username}')">Hapus</button>`
            : `<span class="text-muted" style="font-size:0.78rem;">${isMe ? "Akun Anda" : "Utama"}</span>`}
        </li>
      `;
    }).join("");
  },

  handleAddAdmin(e) {
    e.preventDefault();
    if (!this.isAdmin()) return;
    const u = document.getElementById("addAdminUser").value.trim();
    const p = document.getElementById("addAdminPass").value;
    const msgEl = document.getElementById("addAdminMsg");
    const res = StorageService.addAdminAccount(u, p);
    if (!res.ok) {
      msgEl.className = "text-danger";
      msgEl.textContent = res.message;
      msgEl.classList.remove("hidden");
      return;
    }
    document.getElementById("addAdminForm").reset();
    msgEl.className = "text-success";
    msgEl.textContent = `Admin "${u}" berhasil ditambahkan!`;
    msgEl.classList.remove("hidden");
    this.renderAdminAccountsList();
    this.renderAdmin();
  },

  removeAdminItem(username) {
    if (!this.isAdmin()) return;
    if (!confirm(`Hapus akun admin "${username}"?`)) return;
    const res = StorageService.removeAdminAccount(username);
    if (!res.ok) {
      alert(res.message);
      return;
    }
    this.renderAdminAccountsList();
    this.renderAdmin();
  },

  // KELOLA AKUN ADMIN (TAMBAH / UBAH / HAPUS ADMIN)
  openAdminSettingsModal() {
    if (!this.isAdmin()) return;
    const currentUser = StorageService.getUser();
    document.getElementById("adminSettingsForm").reset();
    document.getElementById("addAdminForm").reset();
    document.getElementById("newAdminUser").value = currentUser.username;
    document.getElementById("adminSettingsMsg").classList.add("hidden");
    document.getElementById("addAdminMsg").classList.add("hidden");
    this.renderAdminAccountsList();
    document.getElementById("adminSettingsModal").classList.remove("hidden");
  },

  saveAdminCredentials(e) {
    e.preventDefault();
    if (!this.isAdmin()) return;
    const oldPass = document.getElementById("currentAdminPass").value;
    const newUser = document.getElementById("newAdminUser").value.trim();
    const newPass = document.getElementById("newAdminPass").value;
    const confirmPass = document.getElementById("confirmNewAdminPass").value;
    const msgEl = document.getElementById("adminSettingsMsg");
    const currentUser = StorageService.getUser();

    if (!StorageService.authenticateAdmin(currentUser.username, oldPass)) {
      msgEl.className = "text-danger";
      msgEl.textContent = "Sandi admin saat ini salah.";
      msgEl.classList.remove("hidden");
      return;
    }

    if (newPass !== confirmPass) {
      msgEl.className = "text-danger";
      msgEl.textContent = "Konfirmasi sandi baru tidak cocok.";
      msgEl.classList.remove("hidden");
      return;
    }

    StorageService.setAdminCredentials(newUser, newPass, currentUser.username);
    StorageService.setUser({ username: newUser, role: "admin" });
    this.updateAuthUI();
    this.renderAdminAccountsList();
    this.renderAdmin();

    msgEl.className = "text-success";
    msgEl.textContent = "Nama & sandi admin berhasil diperbarui!";
    msgEl.classList.remove("hidden");
    setTimeout(() => this.closeModals(), 950);
  },

  // PREVIEW & UPLOAD GAMBAR COVER (JPG, PNG, WEBP, GIF)
  previewCoverFile(e) {
    const file = e.target.files && e.target.files[0];
    const previewBox = document.getElementById("coverPreviewBox");
    const previewImg = document.getElementById("coverPreviewImg");

    if (!file) {
      this.uploadedCoverDataUrl = "";
      previewBox.classList.add("hidden");
      return;
    }

    const readerFile = new FileReader();
    readerFile.onload = (ev) => {
      // Kompres gambar otomatis agar ringan disimpan
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxW = 480;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        this.uploadedCoverDataUrl = canvas.toDataURL("image/jpeg", 0.82);
        previewImg.src = this.uploadedCoverDataUrl;
        previewBox.classList.remove("hidden");
      };
      img.src = ev.target.result;
    };
    readerFile.readAsDataURL(file);
  },

  openAddBookModal() {
    if (!this.isAdmin()) return;
    document.getElementById("bookForm").reset();
    document.getElementById("bookId").value = "";
    this.uploadedCoverDataUrl = "";
    document.getElementById("coverPreviewBox").classList.add("hidden");
    document.getElementById("bookModal").classList.remove("hidden");
  },

  async saveBook(e) {
    e.preventDefault();
    if (!this.isAdmin()) return;
    const title = document.getElementById("bookTitle").value.trim();
    const author = document.getElementById("bookAuthor").value.trim();
    const category = document.getElementById("bookCategory").value;
    const coverUrlInput = document.getElementById("bookCover").value.trim();
    const finalCover = this.uploadedCoverDataUrl || coverUrlInput;

    let pdfUrl = document.getElementById("bookPdfUrl").value.trim();
    const description = document.getElementById("bookDesc").value.trim();
    const fileInput = document.getElementById("bookPdfFile");

    if (!pdfUrl && fileInput.files && fileInput.files[0]) {
      pdfUrl = URL.createObjectURL(fileInput.files[0]);
    }

    const newBook = {
      id: "book-" + Date.now(),
      title,
      author,
      category,
      cover: finalCover,
      pdfUrl,
      description
    };

    const books = StorageService.getBooks();
    books.unshift(newBook);
    StorageService.saveBooks(books);

    if (window.cloudStore) {
      await window.cloudStore.saveBook(newBook);
    }

    this.closeModals();
    this.refreshAll();
  },

  async deleteBook(id) {
    if (!this.isAdmin()) return;
    if (!confirm("Hapus buku ini dari perpustakaan?")) return;
    const books = StorageService.getBooks().filter(b => b.id !== id);
    StorageService.saveBooks(books);
    if (window.cloudStore) {
      await window.cloudStore.deleteBook(id);
    }
    this.refreshAll();
  },

  openCategoryModal() {
    if (!this.isAdmin()) return;
    this.renderCategoryList();
    document.getElementById("categoryModal").classList.remove("hidden");
  },

  renderCategoryList() {
    if (!this.isAdmin()) return;
    const cats = StorageService.getCategories();
    document.getElementById("categoryList").innerHTML = cats.map((c, idx) => `
      <li>
        <span>${c}</span>
        <button class="btn btn-danger btn-sm" onclick="app.removeCategory(${idx})">Hapus</button>
      </li>
    `).join("");
  },

  addCategory(e) {
    e.preventDefault();
    if (!this.isAdmin()) return;
    const input = document.getElementById("newCategoryName");
    const val = input.value.trim();
    if (!val) return;
    const cats = StorageService.getCategories();
    if (!cats.includes(val)) {
      cats.push(val);
      StorageService.saveCategories(cats);
    }
    input.value = "";
    this.renderCategoryList();
    this.populateCategorySelects();
  },

  removeCategory(idx) {
    if (!this.isAdmin()) return;
    const cats = StorageService.getCategories();
    cats.splice(idx, 1);
    StorageService.saveCategories(cats);
    this.renderCategoryList();
    this.populateCategorySelects();
  }
};

window.app = app;
document.addEventListener("DOMContentLoaded", () => app.init());
