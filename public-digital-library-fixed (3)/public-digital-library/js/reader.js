// PDF.js Configuration
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const reader = {
  pdfDoc: null,
  currentBook: null,
  pageNum: 1,
  scale: 1.25,
  rendering: false,

  async open(bookId) {
    const books = StorageService.getBooks();
    const book = books.find(b => b.id === bookId);
    if (!book) return;

    this.currentBook = book;
    const overlay = document.getElementById("readerOverlay");
    const loader = document.getElementById("readerLoader");
    const canvas = document.getElementById("pdfCanvas");
    const fallback = document.getElementById("fallbackTextReader");

    document.getElementById("readerBookTitle").textContent = book.title;
    overlay.classList.remove("hidden");

    const saved = StorageService.getProgressMap()[book.id];
    this.pageNum = saved ? saved.currentPage : 1;

    if (!book.pdfUrl) {
      loader.classList.add("hidden");
      canvas.classList.add("hidden");
      fallback.classList.remove("hidden");
      fallback.innerHTML = `<h2>${book.title}</h2><p class="text-muted mb-3">Oleh ${book.author}</p><hr class="mb-3"/>` +
        (book.sampleText || book.description || "Konten teks buku belum tersedia.").replace(/\n/g, "<br/>");
      document.getElementById("totalPages").textContent = "1";
      document.getElementById("pageInput").value = "1";
      StorageService.saveBookProgress(book.id, 1, 1);
      this.updateProgressBar(1, 1);
      return;
    }

    fallback.classList.add("hidden");
    canvas.classList.remove("hidden");
    loader.classList.remove("hidden");

    try {
      const loadingTask = pdfjsLib.getDocument(book.pdfUrl);
      this.pdfDoc = await loadingTask.promise;
      document.getElementById("totalPages").textContent = this.pdfDoc.numPages;
      if (this.pageNum > this.pdfDoc.numPages) this.pageNum = 1;
      loader.classList.add("hidden");
      await this.renderPage(this.pageNum);
    } catch (err) {
      loader.innerHTML = `Gagal memuat PDF secara langsung (CORS / Link tidak valid).<br/><br/>
        <a href="${book.pdfUrl}" target="_blank" class="btn btn-primary btn-sm">Buka PDF di Tab Baru ↗</a>`;
    }
  },

  async renderPage(num) {
    if (!this.pdfDoc || this.rendering) return;
    this.rendering = true;
    const page = await this.pdfDoc.getPage(num);
    const viewport = page.getViewport({ scale: this.scale });
    const canvas = document.getElementById("pdfCanvas");
    const ctx = canvas.getContext("2d");

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: ctx, viewport }).promise;
    this.rendering = false;

    document.getElementById("pageInput").value = num;
    document.getElementById("zoomLevel").textContent = Math.round((this.scale / 1.25) * 100) + "%";
    StorageService.saveBookProgress(this.currentBook.id, num, this.pdfDoc.numPages);
    this.updateProgressBar(num, this.pdfDoc.numPages);
  },

  updateProgressBar(curr, total) {
    const pct = Math.min(100, Math.round((curr / Math.max(1, total)) * 100));
    document.getElementById("readerProgressFill").style.width = pct + "%";
  },

  prevPage() {
    if (!this.pdfDoc || this.pageNum <= 1) return;
    this.pageNum--;
    this.renderPage(this.pageNum);
  },

  nextPage() {
    if (!this.pdfDoc || this.pageNum >= this.pdfDoc.numPages) return;
    this.pageNum++;
    this.renderPage(this.pageNum);
  },

  goToPage(val) {
    if (!this.pdfDoc) return;
    const n = parseInt(val, 10);
    if (n >= 1 && n <= this.pdfDoc.numPages) {
      this.pageNum = n;
      this.renderPage(this.pageNum);
    }
  },

  zoomIn() {
    this.scale = Math.min(2.5, this.scale + 0.2);
    this.renderPage(this.pageNum);
  },

  zoomOut() {
    this.scale = Math.max(0.6, this.scale - 0.2);
    this.renderPage(this.pageNum);
  },

  toggleSepia() {
    document.getElementById("readerBody").classList.toggle("sepia-mode");
  },

  close() {
    document.getElementById("readerOverlay").classList.add("hidden");
    this.pdfDoc = null;
    if (window.app) window.app.refreshAll();
  }
};
