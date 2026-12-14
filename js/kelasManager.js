window.currentKodeKelas = localStorage.getItem('kodeKelasAktif') || null;
window.currentNamaKelas = localStorage.getItem('namaKelasAktif') || null;

// Helper jalur database otomatis berdasarkan token aktif
window.dbKelas = function(path) {
  if (!window.currentKodeKelas) {
    throw new Error("Token kelas belum dimasukkan!");
  }
  return db.ref('kelas/' + window.currentKodeKelas + '/' + path);
};

// Fungsi pembantu untuk mengambil nama kelas dari berbagai format data Firebase
function ekstrakNamaKelas(val, kode) {
  if (typeof val === 'string' && val.trim() !== '') {
    return val.trim();
  }
  if (val && typeof val === 'object') {
    let kandidat = val.nama || val.Nama || val.NAMA || val.judul || val.Judul || val.title;
    if (typeof kandidat === 'string' && kandidat.trim() !== '') {
      return kandidat.trim();
    }
    // Jika nama key berbeda, ambil nilai teks pertama yang tersedia
    for (let k in val) {
      if (typeof val[k] === 'string' && val[k].trim() !== '') {
        return val[k].trim();
      }
    }
  }
  return "Kelas " + kode;
}

// Cek sesi token saat halaman dibuka/di-refresh
document.addEventListener("DOMContentLoaded", function() {
  if (window.currentKodeKelas) {
    db.ref('daftar_kelas/' + window.currentKodeKelas).once('value').then(snap => {
      if (snap.exists()) {
        let namaTerbaru = ekstrakNamaKelas(snap.val(), window.currentKodeKelas);
        localStorage.setItem('namaKelasAktif', namaTerbaru);
        masukKeAplikasi(window.currentKodeKelas, namaTerbaru);
      } else {
        resetSesiToken();
      }
    }).catch(() => {
      if (window.currentNamaKelas) {
        masukKeAplikasi(window.currentKodeKelas, window.currentNamaKelas);
      } else {
        resetSesiToken();
      }
    });
  } else {
    resetSesiToken();
  }
});

function verifikasiKodeKelas() {
  let inputEl = document.getElementById('inputKodeKelas');
  let kode = inputEl ? inputEl.value.trim() : '';
  if (!kode) return alert("Silakan masukkan token terlebih dahulu!");

  let btn = document.getElementById('btnMasukKelas');
  if (btn) {
    btn.innerText = "Memeriksa... ⏳";
    btn.disabled = true;
  }

  db.ref('daftar_kelas/' + kode).once('value').then(snap => {
    if (btn) {
      btn.innerText = "Masuk";
      btn.disabled = false;
    }

    if (snap.exists()) {
      let namaRaw = ekstrakNamaKelas(snap.val(), kode);

      localStorage.setItem('kodeKelasAktif', kode);
      localStorage.setItem('namaKelasAktif', namaRaw);

      masukKeAplikasi(kode, namaRaw);
    } else {
      alert("Token '" + kode + "' tidak ditemukan! Periksa kembali kode Anda.");
    }
  }).catch(err => {
    if (btn) {
      btn.innerText = "Masuk";
      btn.disabled = false;
    }
    alert("Gagal memeriksa kode: " + err.message);
  });
}

function masukKeAplikasi(kode, namaRaw) {
  window.currentKodeKelas = kode;
  window.currentNamaKelas = namaRaw;

  // Hilangkan kata "Absensi " di depan jika di backend sudah tertulis "Absensi ..." agar tidak dobel
  let namaBersih = namaRaw.replace(/^absensi\s+/i, '').trim();

  // Format judul sesuai tampilan asli: ✨ Absensi [nama]
  let mainTitleEl = document.getElementById('appMainTitle');
  if (mainTitleEl) mainTitleEl.innerText = `✨ Absensi ${namaBersih}`;
  document.title = `Absensi ${namaBersih}`;

  let kodeScreen = document.getElementById('kode-screen');
  let mainApp = document.getElementById('main-app-wrapper');
  if (kodeScreen) kodeScreen.style.display = 'none';
  if (mainApp) mainApp.style.display = 'block';

  if (typeof showScreen === 'function') {
    showScreen('home-screen');
  }

  if (typeof initMemberListener === 'function') initMemberListener();
  if (typeof initEventListener === 'function') initEventListener();
}

function keluarKelas() {
  if (!confirm("Ingin keluar dan ganti token kelas?")) return;
  resetSesiToken();
}

function resetSesiToken() {
  if (window.currentKodeKelas && typeof dbKelas === 'function') {
    try {
      dbKelas('anggota').off();
      dbKelas('kegiatan').off();
    } catch (e) {}
  }

  localStorage.removeItem('kodeKelasAktif');
  localStorage.removeItem('namaKelasAktif');
  window.currentKodeKelas = null;
  window.currentNamaKelas = null;
  window.dataAnggota = [];
  window.allRiwayatData = [];

  let mainTitleEl = document.getElementById('appMainTitle');
  if (mainTitleEl) mainTitleEl.innerText = "✨ Absensi Jama'ah";
  document.title = "✨ Absensi Jama'ah";

  let inputEl = document.getElementById('inputKodeKelas');
  if (inputEl) inputEl.value = '';

  let mainApp = document.getElementById('main-app-wrapper');
  let kodeScreen = document.getElementById('kode-screen');
  if (mainApp) mainApp.style.display = 'none';
  if (kodeScreen) kodeScreen.style.display = 'block';
}