// =========================================================================
// KONFIGURASI CLOUD MULTI-USER (FIREBASE FIRESTORE)
// =========================================================================
// Secara default, aplikasi berjalan langsung menggunakan LocalStorage + Koleksi Publik.
// Agar data buku yang Anda upload otomatis muncul di perangkat ORANG LAIN secara real-time:
// 1. Buat proyek gratis di https://console.firebase.google.com/
// 2. Aktifkan Firestore Database (Start in Test Mode)
// 3. Tempelkan firebaseConfig Anda di bawah ini dan ubah ENABLE_FIREBASE = true.

export const ENABLE_FIREBASE = false;

export const firebaseConfig = {
  apiKey: "ISI_API_KEY_ANDA",
  authDomain: "PROYEK_ANDA.firebaseapp.com",
  projectId: "PROYEK_ANDA",
  storageBucket: "PROYEK_ANDA.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:abcdef123456"
};

let db = null;

async function initCloud() {
  if (!ENABLE_FIREBASE) return;
  try {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getFirestore, collection, getDocs, doc, setDoc, deleteDoc } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
    const app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    window.cloudStore = {
      async fetchBooks() {
        const snap = await getDocs(collection(db, "books"));
        return snap.docs.map(d => ({ id: d.id, ...d.data() }));
      },
      async saveBook(book) {
        await setDoc(doc(db, "books", book.id), book);
      },
      async deleteBook(id) {
        await deleteDoc(doc(db, "books", id));
      }
    };
    if (window.app) window.app.syncFromCloud();
  } catch (err) {
    console.warn("Firebase belum dikonfigurasi, menggunakan mode lokal:", err);
  }
}

initCloud();
