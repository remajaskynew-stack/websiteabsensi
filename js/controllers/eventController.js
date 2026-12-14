let currentFilterRiwayat = 'Semua';
let riwayatDisplayLimit = 10; // Jumlah awal yang ditampilkan di menu Riwayat
window.currentEditEventId = window.currentEditEventId || null;
window.isAllSelected = window.isAllSelected || false;
window.isAllEditSelected = window.isAllEditSelected || false;
window.allRiwayatData = window.allRiwayatData || [];

// Helper untuk mendapatkan tanggal hari ini dalam format lokal YYYY-MM-DD
function getTodayLocalString() {
  let now = new Date();
  let y = now.getFullYear();
  let m = String(now.getMonth() + 1).padStart(2, '0');
  let d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Helper untuk menambahkan keterangan hari dari format tanggal YYYY-MM-DD
function formatTanggalHariRiwayat(tanggalStr) {
  if (!tanggalStr) return 'Tanpa Tanggal';
  let parts = tanggalStr.split('-');
  if (parts.length !== 3) return tanggalStr;

  let dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  if (isNaN(dateObj.getTime())) return tanggalStr;

  const daftarHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  let hari = daftarHari[dateObj.getDay()];
  return `${hari}, ${tanggalStr}`;
}

// Helper untuk membuat HTML card kegiatan (disamakan antara Dashboard & Menu Riwayat)
function buildEventCardHtml(ev) {
  let badgeMode = ev.isCustom ? `<span class="badge bg-warning text-dark ms-2" style="font-size: 0.65rem;">Custom</span>` : '';
  let badgeKat = ev.kategoriKegiatan ? `<span class="badge bg-info text-dark ms-1" style="font-size: 0.65rem;">${ev.kategoriKegiatan}</span>` : '';
  
  let safeNama = (ev.nama || "").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  let safeTanggal = ev.tanggal || "";
  let tglDenganHari = formatTanggalHariRiwayat(safeTanggal);
  let safeKategori = ev.kategoriKegiatan || "Umum";

  return `
    <div class="custom-list-item p-3 d-flex justify-content-between align-items-center">
      <div onclick="openAttendance('${ev.id}', '${safeNama}')" style="cursor:pointer; flex-grow: 1;">
        <div class="fw-bold text-dark" style="font-size: 1.05rem;">${ev.nama} ${badgeKat} ${badgeMode}</div>
        <small class="text-muted">📅 ${tglDenganHari}</small> 
      </div>
      <div class="d-flex">
        <button class="btn btn-sm btn-light border text-primary me-2 bg-white" onclick="openEditEventModal('${ev.id}', '${safeNama}', '${safeTanggal}', '${safeKategori}')">✏️</button>
        <button class="btn btn-sm btn-light border text-danger bg-white" onclick="deleteEvent('${ev.id}')">🗑️</button>
      </div>
    </div>`;
}

function setFilterRiwayat(kat) {
  currentFilterRiwayat = kat;
  riwayatDisplayLimit = 10; // Reset kembali ke 10 setiap kali ganti kategori filter

  document.querySelectorAll('.filter-riw-btn').forEach(btn => {
    btn.classList.remove('btn-primary');
    btn.classList.add('btn-outline-primary');
  });
  let activeBtnId = 'flt-riw-' + kat.toLowerCase();
  let btn = document.getElementById(activeBtnId);
  if(btn) {
    btn.classList.remove('btn-outline-primary');
    btn.classList.add('btn-primary');
  }
  
  renderRiwayatList();
}

function loadMoreRiwayat() {
  riwayatDisplayLimit += 5;
  renderRiwayatList();
}

function initEventListener() {
  dbKelas('kegiatan').off();
  // Ambil semua data dari Firebase agar bisa di-load bertahap (10 + 5 per klik)
  dbKelas('kegiatan').on('value', snap => {
    allRiwayatData = [];
    snap.forEach(child => { 
      allRiwayatData.push({ id: child.key, ...child.val() }); 
    });
    allRiwayatData.reverse(); 
    
    renderTodayEvents();

    let riwScreen = document.getElementById('riwayat-screen');
    if (riwScreen && riwScreen.style.display !== 'none') {
      renderRiwayatList();
    }
  });
}

function renderTodayEvents() {
  let section = document.getElementById('today-events-section');
  let listContainer = document.getElementById('today-event-list');
  if (!section || !listContainer) return;

  let todayStr = getTodayLocalString();
  let todayEvents = (allRiwayatData || []).filter(ev => ev.tanggal === todayStr);

  if (todayEvents.length === 0) {
    section.style.display = 'none';
    listContainer.innerHTML = '';
    return;
  }

  let html = '';
  todayEvents.forEach(ev => {
    html += buildEventCardHtml(ev);
  });

  listContainer.innerHTML = html;
  section.style.display = 'block';
}

function renderRiwayatList() {
  let container = document.getElementById('event-list');
  if (!container) return;

  let filtered = (allRiwayatData || []).filter(ev => {
     if (currentFilterRiwayat === 'Semua') return true;
     return ((ev.kategoriKegiatan || 'Umum') === currentFilterRiwayat);
  });

  if (filtered.length === 0) {
    container.innerHTML = '<p class="text-muted text-center py-3">Belum ada kegiatan yang sesuai.</p>';
    return;
  }

  // Potong tampilan sesuai batas saat ini (awal 10, lalu +5 tiap klik)
  let visibleList = filtered.slice(0, riwayatDisplayLimit);
  let html = '';

  visibleList.forEach(ev => {
    html += buildEventCardHtml(ev);
  });

  // Tampilkan tombol tambah 5 jika masih ada sisa kegiatan yang belum ditampilkan
  if (filtered.length > riwayatDisplayLimit) {
    let sisa = filtered.length - riwayatDisplayLimit;
    let jumlahTambah = Math.min(5, sisa);
    html += `
      <div class="text-center mt-3">
        <button type="button" class="btn btn-outline-primary btn-sm fw-bold px-4 py-2" style="border-radius: 10px;" onclick="loadMoreRiwayat()">
          ⬇️ Tampilkan ${jumlahTambah} Lagi (Tersisa ${sisa})
        </button>
      </div>`;
  }

  container.innerHTML = html;
}

function toggleEventMode() {
  let mode = document.getElementById('eventMode').value;
  document.getElementById('mode-kategori').style.display = (mode === 'kategori') ? 'block' : 'none';
  document.getElementById('mode-custom').style.display = (mode === 'custom') ? 'block' : 'none';
  if (mode === 'custom') {
    populateCustomMemberList();
  }
}

function populateCustomMemberList() {
  let html = '';
  (dataAnggota || []).forEach(m => {
     html += `
     <div class="form-check custom-member-item border-bottom py-2">
       <input class="form-check-input tgt-custom" type="checkbox" value="${m.id}" id="chk-${m.id}" style="width: 1.2rem; height: 1.2rem;">
       <label class="form-check-label small d-block ms-2 mt-1" for="chk-${m.id}">
          ${m.nama} <span class="text-muted">(${m.jk} - ${m.kategori})</span>
       </label>
     </div>`;
  });
  let el = document.getElementById('custom-member-list');
  if (el) el.innerHTML = html || '<p class="text-muted small">Tidak ada data anggota.</p>';
}

function filterCustomList() {
  let q = document.getElementById('searchCustom').value.toLowerCase();
  let items = document.querySelectorAll('.custom-member-item');
  items.forEach(el => {
     let label = el.innerText.toLowerCase();
     el.style.display = label.includes(q) ? 'block' : 'none';
  });
}

function selectAllCustom() {
  window.isAllSelected = !window.isAllSelected;
  let checkboxes = document.querySelectorAll('.tgt-custom');
  checkboxes.forEach(cb => {
     if(cb.parentElement.style.display !== 'none') {
       cb.checked = window.isAllSelected;
     }
  });
}

// --- LOGIKA EDIT KEGIATAN (TERMASUK METODE, TARGET KATEGORI & TARGET JK) ---

function toggleEditEventMode() {
  let mode = document.getElementById('editEventMode').value;
  document.getElementById('edit-mode-kategori').style.display = (mode === 'kategori') ? 'block' : 'none';
  document.getElementById('edit-mode-custom').style.display = (mode === 'custom') ? 'block' : 'none';
}

function populateEditCustomMemberList(selectedIds = []) {
  let html = '';
  (dataAnggota || []).forEach(m => {
    let isChecked = selectedIds.includes(m.id) ? 'checked' : '';
    html += `
      <div class="form-check edit-custom-member-item border-bottom py-2">
        <input class="form-check-input edit-tgt-custom" type="checkbox" value="${m.id}" id="edit-chk-${m.id}" ${isChecked} style="width: 1.2rem; height: 1.2rem;">
        <label class="form-check-label small d-block ms-2 mt-1" for="edit-chk-${m.id}">
          ${m.nama} <span class="text-muted">(${m.jk} - ${m.kategori})</span>
        </label>
      </div>`;
  });
  let el = document.getElementById('edit-custom-member-list');
  if (el) el.innerHTML = html || '<p class="text-muted small">Tidak ada data anggota.</p>';
}

function filterEditCustomList() {
  let q = document.getElementById('searchEditCustom').value.toLowerCase();
  let items = document.querySelectorAll('.edit-custom-member-item');
  items.forEach(el => {
    let label = el.innerText.toLowerCase();
    el.style.display = label.includes(q) ? 'block' : 'none';
  });
}

function selectAllEditCustom() {
  window.isAllEditSelected = !window.isAllEditSelected;
  let checkboxes = document.querySelectorAll('.edit-tgt-custom');
  checkboxes.forEach(cb => {
    if (cb.parentElement.style.display !== 'none') {
      cb.checked = window.isAllEditSelected;
    }
  });
}

function openEditEventModal(id, nama, tanggal, kategori) {
  window.currentEditEventId = id;
  window.isAllEditSelected = false;

  let evObj = (allRiwayatData || []).find(e => e.id === id) || {};

  document.getElementById('editEventName').value = evObj.nama || nama || '';
  document.getElementById('editEventDate').value = evObj.tanggal || tanggal || '';
  
  let katSelect = document.getElementById('editKategoriKegiatan');
  if (katSelect) {
    katSelect.value = evObj.kategoriKegiatan || kategori || 'Umum';
  }

  let searchEditEl = document.getElementById('searchEditCustom');
  if (searchEditEl) searchEditEl.value = '';

  let isCustom = !!evObj.isCustom;
  let modeSelect = document.getElementById('editEventMode');
  if (modeSelect) {
    modeSelect.value = isCustom ? 'custom' : 'kategori';
  }

  let savedKat = evObj.targetKategori || ["Usia Istimewa", "Umum", "Pra Nikah", "Remaja", "Pra Remaja"];
  document.querySelectorAll('.edit-tgt-kat').forEach(cb => {
    cb.checked = savedKat.some(k => k.toLowerCase() === cb.value.toLowerCase());
  });

  let savedJk = evObj.targetJk || ["L", "P"];
  document.querySelectorAll('.edit-tgt-jk').forEach(cb => {
    cb.checked = savedJk.some(j => j.toLowerCase() === cb.value.toLowerCase());
  });

  let savedCustom = evObj.customMembers || [];
  populateEditCustomMemberList(savedCustom);

  toggleEditEventMode();
  document.getElementById('editEventModal').style.display = 'block';
}

function saveEditEvent() {
  let name = document.getElementById('editEventName').value.trim();
  let date = document.getElementById('editEventDate').value;
  let kat = document.getElementById('editKategoriKegiatan').value;
  if (!name) return alert("Nama kegiatan wajib diisi!");

  let mode = document.getElementById('editEventMode').value;
  let updateData = {
    nama: name,
    tanggal: date,
    kategoriKegiatan: kat
  };

  if (mode === 'kategori') {
    let tgtKat = Array.from(document.querySelectorAll('.edit-tgt-kat:checked')).map(el => el.value);
    let tgtJk = Array.from(document.querySelectorAll('.edit-tgt-jk:checked')).map(el => el.value);

    if (tgtKat.length === 0 || tgtJk.length === 0) {
      return alert("Mohon pilih minimal 1 Target Kategori Usia dan 1 Target Jenis Kelamin!");
    }

    updateData.isCustom = false;
    updateData.targetKategori = tgtKat;
    updateData.targetJk = tgtJk;
    updateData.customMembers = null;
  } else {
    let tgtCustom = Array.from(document.querySelectorAll('.edit-tgt-custom:checked')).map(el => el.value);
    if (tgtCustom.length === 0) {
      return alert("Mohon centang minimal 1 peserta untuk kegiatan custom ini!");
    }

    updateData.isCustom = true;
    updateData.customMembers = tgtCustom;
    updateData.targetKategori = null;
    updateData.targetJk = null;
  }

  let btn = document.getElementById('btnSaveEditEvent');
  btn.innerText = 'Menyimpan...';
  btn.disabled = true;

  dbKelas('kegiatan/' + window.currentEditEventId).update(updateData).then(() => {
    btn.innerText = 'Simpan';
    btn.disabled = false;
    document.getElementById('editEventModal').style.display = 'none';
  }).catch(err => {
    btn.innerText = 'Simpan';
    btn.disabled = false;
    alert("Gagal menyimpan perubahan: " + err.message);
  });
}

function createNewEvent() {
  let name = document.getElementById('eventName').value;
  let date = document.getElementById('eventDate').value;
  let kategoriKegiatan = document.getElementById('kategoriKegiatan').value;
  if(!name) return alert("Nama kegiatan wajib diisi!");
  
  let mode = document.getElementById('eventMode').value;
  let evtData = { nama: name, tanggal: date, kategoriKegiatan: kategoriKegiatan };

  if (mode === 'kategori') {
    let tgtKat = Array.from(document.querySelectorAll('.tgt-kat:checked')).map(el => el.value);
    let tgtJk = Array.from(document.querySelectorAll('.tgt-jk:checked')).map(el => el.value);
    
    if(tgtKat.length === 0 || tgtJk.length === 0) {
      return alert("Mohon pilih minimal 1 Target Kategori Usia dan 1 Target Jenis Kelamin!");
    }
    evtData.isCustom = false;
    evtData.targetKategori = tgtKat;
    evtData.targetJk = tgtJk;
  } else {
    let tgtCustom = Array.from(document.querySelectorAll('.tgt-custom:checked')).map(el => el.value);
    if(tgtCustom.length === 0) {
       return alert("Mohon centang minimal 1 peserta untuk kegiatan custom ini!");
    }
    evtData.isCustom = true;
    evtData.customMembers = tgtCustom;
  }

  let btn = document.getElementById('btnCreate');
  btn.innerText = 'Memproses...'; btn.disabled = true;

  let newRef = dbKelas('kegiatan').push();
  newRef.set(evtData).then(() => {
    document.getElementById('eventName').value = '';
    let checkboxes = document.querySelectorAll('.tgt-custom');
    checkboxes.forEach(cb => cb.checked = false);
    window.isAllSelected = false;

    btn.innerText = '🚀 Buat & Mulai Absen'; btn.disabled = false;
    openAttendance(newRef.key, name);
  });
}

function deleteEvent(id) {
  if(confirm('Hapus kegiatan ini beserta absensinya?')) {
    dbKelas('kegiatan/' + id).remove();
    dbKelas('absensi/' + id).remove();
  }
}