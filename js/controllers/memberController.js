// Menyimpan status filter yang sedang aktif
let currentFilterCategory = 'semua';

function setFilterCategory(cat) {
  currentFilterCategory = cat.toLowerCase();
  
  // Ubah warna semua tombol kembali menjadi outline (tidak aktif)
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.remove('btn-primary');
    btn.classList.add('btn-outline-primary');
  });
  
  // Ubah warna tombol yang diklik menjadi solid (aktif)
  let activeBtnId = 'flt-' + currentFilterCategory.replace(/\s+/g, '-');
  let activeBtn = document.getElementById(activeBtnId);
  if(activeBtn) {
    activeBtn.classList.remove('btn-outline-primary');
    activeBtn.classList.add('btn-primary');
  }

  // Tampilkan ulang daftar jama'ah sesuai filter
  renderMembersList();
}

function initMemberListener() {
  dbKelas('anggota').off();
  dbKelas('anggota').on('value', snap => {
    dataAnggota = [];
    snap.forEach(child => {
      dataAnggota.push({ id: child.key, ...child.val() });
    });

    // Urutkan berdasarkan: 1. Jenis Kelamin (L lalu P), 2. Kategori, 3. Nama
    let catOrder = { 
      "Usia Istimewa": 1, "Umum": 2, "Pra Nikah": 3, 
      "Remaja": 4, "Pra Remaja": 5, "Caberawit": 6, "Balita": 7 
    };
    dataAnggota.sort((a, b) => {
      let jkA = (a.jk || "Z").toUpperCase();
      let jkB = (b.jk || "Z").toUpperCase();
      if (jkA !== jkB) return jkA.localeCompare(jkB);

      let ordA = catOrder[a.kategori] || 99;
      let ordB = catOrder[b.kategori] || 99;
      if (ordA !== ordB) return ordA - ordB;

      return (a.nama || "").localeCompare(b.nama || "");
    });

    if (typeof renderMembersList === 'function') renderMembersList();
    if (typeof populateCustomMemberList === 'function') populateCustomMemberList();
  });
}

function renderMembersList() {
  let searchInput = document.getElementById('searchMember');
  let searchQuery = searchInput ? searchInput.value.toLowerCase() : '';
  let filterCat = currentFilterCategory;

  let filteredData = dataAnggota.filter(m => {
    let namaJamaah = (m.nama || "").toLowerCase();
    let kategoriJamaah = (m.kategori || "").toLowerCase();
    let matchName = namaJamaah.includes(searchQuery);
    let matchCat = (filterCat === 'semua') || (kategoriJamaah === filterCat);
    return matchName && matchCat;
  });

  let html = '';
  let currentJK = '';
  let counter = 1;

  filteredData.forEach(m => {
    let mJkUpper = (m.jk || '').toUpperCase();
    if (mJkUpper !== currentJK) {
      currentJK = mJkUpper;
      counter = 1; 
      let jkTitle = (currentJK === 'L') ? '👨 Laki-Laki' : '👩 Perempuan';
      html += `<h6 class="mt-4 mb-2 text-secondary fw-bold ms-1">${jkTitle}</h6>`;
    }
    
    let isLaki = (mJkUpper === 'L');
    let cardStyle = isLaki 
      ? "background-color: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #3b82f6;" 
      : "background-color: #fdf2f8; border: 1px solid #fbcfe8; border-left: 4px solid #ec4899;";

    let safeNama = (m.nama || "").replace(/'/g, "\\'").replace(/"/g, "&quot;");

    html += `
      <div class="custom-list-item p-3 d-flex justify-content-between align-items-center" style="${cardStyle}">
        <div class="text-truncate pe-2">
          <div class="fw-bold text-dark" style="font-size: 0.95rem;">${counter}. ${m.nama}</div>
          <span class="badge bg-white text-secondary border mt-1 fw-normal shadow-sm" style="border-radius: 6px;">${m.kategori}</span>
        </div>
        <div class="d-flex">
          <button class="btn btn-sm btn-light border text-primary me-2 bg-white" onclick="openMemberModal('${m.id}', '${safeNama}', '${m.jk}', '${m.kategori}')">✏️</button>
          <button class="btn btn-sm btn-light border text-danger bg-white" onclick="deleteMember('${m.id}', '${safeNama}')">🗑️</button>
        </div>
      </div>`;
      
    counter++; 
  });
  document.getElementById('members-list-container').innerHTML = html || '<p class="text-center text-muted mt-3">Data tidak ditemukan.</p>';
}

function openMemberModal(id = null, nama = '', jk = 'L', kategori = 'Umum') {
  currentMemberId = id;
  document.getElementById('memberModalLabel').innerText = id ? 'Edit Jama\'ah' : 'Tambah Jama\'ah Baru';
  document.getElementById('memNama').value = nama;
  document.getElementById('memJk').value = jk;
  document.getElementById('memKategori').value = kategori;
  document.getElementById('memberModal').style.display = 'block';
}

function saveMember() {
  let nama = document.getElementById('memNama').value;
  let jk = document.getElementById('memJk').value;
  let kategori = document.getElementById('memKategori').value;
  if(!nama) return alert('Nama wajib diisi!');

  document.getElementById('btnSaveMember').innerText = 'Menyimpan...';
  let memberData = { nama: nama, jk: jk, kategori: kategori, bulan: "" };

  if(currentMemberId) {
    dbKelas('anggota/' + currentMemberId).update(memberData).then(() => {
      document.getElementById('btnSaveMember').innerText = 'Simpan';
      document.getElementById('memberModal').style.display='none';
      if(document.getElementById('attendance-screen').style.display === 'block') {
        openAttendance(currentEventId, document.getElementById('current-event-title').innerText);
      }
    });
  } else {
    dbKelas('anggota').push(memberData).then(() => {
      document.getElementById('btnSaveMember').innerText = 'Simpan';
      document.getElementById('memberModal').style.display='none';
      if(document.getElementById('attendance-screen').style.display === 'block') {
        openAttendance(currentEventId, document.getElementById('current-event-title').innerText);
      }
    });
  }
}

function deleteMember(id, nama) {
  if(confirm('Yakin ingin MENGHAPUS PERMANEN jama\'ah: ' + nama + ' dari sistem?')) {
    dbKelas('anggota/' + id).remove().then(() => {
      if(document.getElementById('attendance-screen').style.display === 'block') {
        openAttendance(currentEventId, document.getElementById('current-event-title').innerText);
      }
    });
  }
}