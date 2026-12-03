// Data Default agar Web Langsung Siap Pakai Saat Pertama Dibuka
const DEFAULT_CATEGORIES = ["Teknologi & Jaringan", "Sastra & Novel", "Sains & Filsafat", "Pengembangan Diri"];

const DEFAULT_BOOKS = [
  {
    id: "book-1",
    title: "Panduan Arsitektur Jaringan & TCP/IP Modern",
    author: "Tim Akademik Informatika",
    category: "Teknologi & Jaringan",
    cover: "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80",
    pdfUrl: "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf",
    description: "Referensi teknis mengenai protokol jaringan, routing modern, dan optimasi performa sistem terdistribusi."
  },
  {
    id: "book-2",
    title: "Pengantar Algoritma & Struktur Data",
    author: "Dr. Ardiansyah",
    category: "Teknologi & Jaringan",
    cover: "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=600&q=80",
    pdfUrl: "https://raw.githubusercontent.com/mozilla/pdf.js/ba2edeae/examples/learning/helloworld.pdf",
    description: "Konsep fundamental struktur data, kompleksitas waktu, serta implementasi antrean (queue) dan tumpukan (stack)."
  },
  {
    id: "book-3",
    title: "Catatan Malam & Refleksi Ruang",
    author: "Koleksi Sastra Digital",
    category: "Sastra & Novel",
    cover: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80",
    pdfUrl: "",
    sampleText: "Bab 1: Hening di Pukul Dua Pagi\n\nPerpustakaan digital membuka jendela pengetahuan tanpa batas ruang dan waktu. Setiap halaman yang tersimpan adalah jejak pemikiran yang dapat diakses oleh siapa saja dari penjuru mana pun."
  }
];

const StorageService = {
  getBooks() {
    const raw = localStorage.getItem("elib_books");
    if (!raw) {
      localStorage.setItem("elib_books", JSON.stringify(DEFAULT_BOOKS));
      return DEFAULT_BOOKS;
    }
    return JSON.parse(raw);
  },
  saveBooks(books) {
    localStorage.setItem("elib_books", JSON.stringify(books));
  },
  getCategories() {
    const raw = localStorage.getItem("elib_categories");
    if (!raw) {
      localStorage.setItem("elib_categories", JSON.stringify(DEFAULT_CATEGORIES));
      return DEFAULT_CATEGORIES;
    }
    return JSON.parse(raw);
  },
  saveCategories(cats) {
    localStorage.setItem("elib_categories", JSON.stringify(cats));
  },
  // Kredensial & Daftar Multi-Admin
  // Akun default yang selalu tersedia:
  //   Admin ID : admin
  //   Password : admin123
  DEFAULT_ADMIN: { username: "admin", password: "admin123" },

  // Pastikan selalu ada minimal 1 admin yang valid
  ensureDefaultAdmin() {
    try {
      const raw = localStorage.getItem("elib_admin_list_v1");
      let list = [];
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = parsed;
        } catch (_) {}
      }
      const hasAdmin = list.some(
        (a) => String(a.username || "").trim().toLowerCase() === "admin"
      );
      if (!hasAdmin) {
        list.unshift({ username: "admin", password: "admin123" });
      }
      // Bersihkan entri rusak
      list = list.filter(
        (a) => a && String(a.username || "").trim() && String(a.password || "").trim()
      );
      if (list.length === 0) {
        list = [{ username: "admin", password: "admin123" }];
      }
      localStorage.setItem("elib_admin_list_v1", JSON.stringify(list));
      localStorage.setItem("elib_admin_creds", JSON.stringify(list[0]));
      return list;
    } catch (_) {
      const fallback = [{ username: "admin", password: "admin123" }];
      try {
        localStorage.setItem("elib_admin_list_v1", JSON.stringify(fallback));
        localStorage.setItem("elib_admin_creds", JSON.stringify(fallback[0]));
      } catch (__) {}
      return fallback;
    }
  },

  getAdminList() {
    return this.ensureDefaultAdmin();
  },
  saveAdminList(list) {
    try {
      localStorage.setItem("elib_admin_list_v1", JSON.stringify(list));
      if (list.length > 0) {
        localStorage.setItem("elib_admin_creds", JSON.stringify(list[0]));
      }
    } catch (_) {}
  },
  getAdminCredentials() {
    const list = this.getAdminList();
    return list[0] || { username: "admin", password: "admin123" };
  },
  authenticateAdmin(username, password) {
    try {
      const list = this.getAdminList();
      const uClean = String(username || "").trim().toLowerCase();
      const pClean = String(password || "").trim();
      if (!uClean || !pClean) return null;

      // Cocokkan dari daftar localStorage
      const found = list.find(
        (a) =>
          String(a.username || "").trim().toLowerCase() === uClean &&
          String(a.password || "").trim() === pClean
      );
      if (found) return found;

      // Fallback hard-coded (selalu bisa dipakai meski localStorage rusak)
      if (uClean === "admin" && pClean === "admin123") {
        return { username: "admin", password: "admin123" };
      }
      return null;
    } catch (_) {
      // Jika error total, tetap izinkan default
      if (
        String(username || "").trim().toLowerCase() === "admin" &&
        String(password || "").trim() === "admin123"
      ) {
        return { username: "admin", password: "admin123" };
      }
      return null;
    }
  },
  addAdminAccount(username, password) {
    const list = this.getAdminList();
    const uClean = String(username || "").trim();
    const pClean = String(password || "").trim();
    if (!uClean || uClean.length < 3) {
      return { ok: false, message: "Admin ID minimal 3 karakter." };
    }
    if (!pClean || pClean.length < 4) {
      return { ok: false, message: "Kata sandi minimal 4 karakter." };
    }
    if (list.some((a) => String(a.username).toLowerCase() === uClean.toLowerCase())) {
      return { ok: false, message: "Admin ID tersebut sudah terdaftar." };
    }
    list.push({ username: uClean, password: pClean });
    this.saveAdminList(list);
    return { ok: true };
  },
  removeAdminAccount(username) {
    const list = this.getAdminList();
    if (list.length <= 1) {
      return { ok: false, message: "Minimal harus tersisa 1 akun admin." };
    }
    const updated = list.filter(
      (a) => String(a.username).toLowerCase() !== String(username).toLowerCase()
    );
    this.saveAdminList(updated);
    return { ok: true };
  },
  setAdminCredentials(username, password, oldUsername = null) {
    const list = this.getAdminList();
    const targetUser = (
      oldUsername ||
      (list[0] && list[0].username) ||
      "admin"
    ).toLowerCase();
    const idx = list.findIndex((a) => String(a.username).toLowerCase() === targetUser);
    const updated = {
      username: String(username).trim(),
      password: String(password).trim()
    };
    if (idx >= 0) {
      list[idx] = updated;
    } else {
      list[0] = updated;
    }
    this.saveAdminList(list);
    return updated;
  },
  // Database Akun Pembaca Terdaftar (dengan Foto Profil)
  getRegisteredUsers() {
    const raw = localStorage.getItem("elib_registered_users");
    return raw ? JSON.parse(raw) : [];
  },
  registerUser(fullname, username, password, avatar = "") {
    const users = this.getRegisteredUsers();
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
      return { ok: false, message: "Username sudah dipakai, pilih username lain." };
    }
    const newUser = { fullname, username, password, avatar: avatar || "", role: "reader" };
    users.push(newUser);
    localStorage.setItem("elib_registered_users", JSON.stringify(users));
    return { ok: true, user: newUser };
  },
  updateReaderProfile(username, fullname, avatar) {
    const users = this.getRegisteredUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === String(username).toLowerCase());
    if (idx >= 0) {
      users[idx].fullname = fullname;
      users[idx].avatar = avatar || "";
      localStorage.setItem("elib_registered_users", JSON.stringify(users));
      return users[idx];
    }
    return null;
  },
  authenticateReader(username, password) {
    const users = this.getRegisteredUsers();
    const found = users.find(
      u => u.username.toLowerCase() === username.toLowerCase() && u.password === password
    );
    if (!found) {
      return { ok: false, message: "Username atau kata sandi salah. Silakan daftar jika belum punya akun." };
    }
    return { ok: true, user: found };
  },
  getUser() {
    const raw = localStorage.getItem("elib_user");
    return raw ? JSON.parse(raw) : null;
  },
  setUser(user) {
    if (user) localStorage.setItem("elib_user", JSON.stringify(user));
    else localStorage.removeItem("elib_user");
  },
  getProgressMap() {
    const user = this.getUser();
    const key = user ? `elib_progress_${user.username}` : "elib_progress_guest";
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  },
  saveBookProgress(bookId, currentPage, totalPages) {
    const user = this.getUser();
    const key = user ? `elib_progress_${user.username}` : "elib_progress_guest";
    const map = this.getProgressMap();
    map[bookId] = {
      currentPage,
      totalPages,
      percent: Math.min(100, Math.round((currentPage / Math.max(1, totalPages)) * 100)),
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(key, JSON.stringify(map));
  },
  getFavorites() {
    const user = this.getUser();
    const key = user ? `elib_favs_${user.username}` : "elib_favs_guest";
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  },
  isFavorite(bookId) {
    return this.getFavorites().includes(bookId);
  },
  toggleFavorite(bookId) {
    const user = this.getUser();
    const key = user ? `elib_favs_${user.username}` : "elib_favs_guest";
    const favs = this.getFavorites();
    const idx = favs.indexOf(bookId);
    let added = false;
    if (idx >= 0) {
      favs.splice(idx, 1);
      added = false;
    } else {
      favs.unshift(bookId);
      added = true;
    }
    localStorage.setItem(key, JSON.stringify(favs));
    return added;
  },

  // --- RATING & KOMEN BUKU ---
  getReviews(bookId) {
    try {
      const raw = JSON.parse(localStorage.getItem("elib_reviews_v1") || "{}");
      return Array.isArray(raw[bookId]) ? raw[bookId] : [];
    } catch {
      return [];
    }
  },

  saveReview(bookId, reviewItem) {
    const raw = JSON.parse(localStorage.getItem("elib_reviews_v1") || "{}");
    const list = Array.isArray(raw[bookId]) ? raw[bookId] : [];
    const existingIdx = list.findIndex((r) => r.id === reviewItem.id || (r.authorKey && reviewItem.authorKey && r.authorKey === reviewItem.authorKey));
    if (existingIdx >= 0) {
      list[existingIdx] = { ...list[existingIdx], ...reviewItem, updatedAt: new Date().toISOString() };
    } else {
      list.unshift(reviewItem);
    }
    raw[bookId] = list;
    localStorage.setItem("elib_reviews_v1", JSON.stringify(raw));
    return list;
  },

  deleteReview(bookId, reviewId) {
    const raw = JSON.parse(localStorage.getItem("elib_reviews_v1") || "{}");
    const list = Array.isArray(raw[bookId]) ? raw[bookId] : [];
    raw[bookId] = list.filter((r) => r.id !== reviewId);
    localStorage.setItem("elib_reviews_v1", JSON.stringify(raw));
    return raw[bookId];
  },

  getRatingSummary(bookId) {
    const list = this.getReviews(bookId);
    const rated = list.filter((r) => Number(r.rating) >= 1 && Number(r.rating) <= 5);
    if (rated.length === 0) {
      return { avg: 0, count: 0, totalReviews: list.length };
    }
    const sum = rated.reduce((acc, item) => acc + Number(item.rating), 0);
    const avg = Math.round((sum / rated.length) * 10) / 10;
    return { avg, count: rated.length, totalReviews: list.length };
  },

};
