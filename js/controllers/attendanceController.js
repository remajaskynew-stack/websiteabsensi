window.currentEventId = null;
window.currentEventObj = null;
window.attendanceState = {}; // Struktur per memberId: { status: 'A'|'H'|'I'|'S', terlambat: bool, sdc: bool }

function openAttendance(eventId, eventTitle) {
  window.currentEventId = eventId;
  document.getElementById('current-event-title').innerText = eventTitle || 'Absensi Kegiatan';
  
  let searchEl = document.getElementById('searchAttendance');
  if (searchEl) searchEl.value = '';

  if (typeof showScreen === 'function') {
    showScreen('attendance-screen');
  }
  let floatBtn = document.getElementById('floating-save-btn');
  if (floatBtn) floatBtn.style.display = 'block';

  document.getElementById('member-list').innerHTML = '<p class="text-muted text-center py-3">Memuat daftar jama\'ah...</p>';

  Promise.all([
    dbKelas('kegiatan/' + eventId).once('value'),
    dbKelas('absensi/' + eventId).once('value')
  ]).then(([snapEv, snapAbs]) => {
    window.currentEventObj = snapEv.val() || {};
    let absData = snapAbs.val() || {};

    window.attendanceState = {};
    let excluded = window.currentEventObj.excludedMembers || [];

    // Tentukan daftar jama'ah yang menjadi target kegiatan ini
    let targetMembers = (dataAnggota || []).filter(m => {
      if (excluded.includes(m.id)) return false;
      if (window.currentEventObj.isCustom) {
        return (window.currentEventObj.customMembers || []).includes(m.id);
      } else {
        let tgtKat = window.currentEventObj.targetKategori || ["Usia Istimewa", "Umum", "Pra Nikah", "Remaja", "Pra Remaja", "Caberawit", "Balita"];
        let tgtJk = window.currentEventObj.targetJk || ["L", "P"];
        let mKat = (m.kategori || "").toLowerCase();
        let mJk = (m.jk || "").toLowerCase();
        return tgtKat.some(k => k.toLowerCase() === mKat) && tgtJk.some(j => j.toLowerCase() === mJk);
      }
    });

    targetMembers.forEach(m => {
      let existing = absData[m.id];
      if (existing && typeof existing === 'object') {
        window.attendanceState[m.id] = {
          status: existing.status || 'A',
          terlambat: !!existing.terlambat,
          sdc: !!existing.sdc
        };
      } else if (typeof existing === 'string') {
        window.attendanceState[m.id] = {
          status: existing,
          terlambat: false,
          sdc: false
        };
      } else {
        // Default awal sebelum disimpan adalah 'A', tanpa keterangan terlambat/SDC
        window.attendanceState[m.id] = {
          status: 'A',
          terlambat: false,
          sdc: false
        };
      }
    });

    renderAttendanceList();
  }).catch(err => {
    document.getElementById('member-list').innerHTML = `<p class="text-danger text-center py-3">Gagal memuat data: ${err.message}</p>`;
  });
}

function closeAttendance() {
  let floatBtn = document.getElementById('floating-save-btn');
  if (floatBtn) floatBtn.style.display = 'none';
  history.back();
}

function setMemberStatus(memberId, status) {
  if (!window.attendanceState[memberId]) {
    window.attendanceState[memberId] = { status: 'A', terlambat: false, sdc: false };
  }
  window.attendanceState[memberId].status = status;

  // Jika bukan Hadir ('H'), otomatis reset keterangan terlambat & SDC
  if (status !== 'H') {
    window.attendanceState[memberId].terlambat = false;
    window.attendanceState[memberId].sdc = false;
  }

  renderAttendanceList();
}

function toggleHadirNote(memberId, noteType) {
  if (!window.attendanceState[memberId] || window.attendanceState[memberId].status !== 'H') return;
  window.attendanceState[memberId][noteType] = !window.attendanceState[memberId][noteType];
  renderAttendanceList();
}

function renderAttendanceList() {
  let container = document.getElementById('member-list');
  if (!container) return;

  let searchEl = document.getElementById('searchAttendance');
  let query = searchEl ? searchEl.value.toLowerCase() : '';
  let excluded = (window.currentEventObj && window.currentEventObj.excludedMembers) || [];

  let targetMembers = (dataAnggota || []).filter(m => {
    if (excluded.includes(m.id)) return false;
    if (!window.attendanceState[m.id]) return false;
    if (query && !(m.nama || "").toLowerCase().includes(query)) return false;
    return true;
  });

  if (targetMembers.length === 0) {
    container.innerHTML = '<p class="text-muted text-center py-3">Tidak ada daftar jama\'ah yang sesuai.</p>';
    return;
  }

  let html = '';
  let currentJK = '';
  let counter = 1;

  targetMembers.forEach(m => {
    let mJkUpper = (m.jk || '').toUpperCase();
    if (mJkUpper !== currentJK) {
      currentJK = mJkUpper;
      counter = 1;
      let jkTitle = (currentJK === 'L') ? '👨 Laki-Laki' : '👩 Perempuan';
      html += `<h6 class="mt-3 mb-2 text-secondary fw-bold ms-1">${jkTitle}</h6>`;
    }

    let stObj = window.attendanceState[m.id] || { status: 'A', terlambat: false, sdc: false };
    let st = stObj.status;

    let isLaki = (mJkUpper === 'L');
    let cardBg = isLaki
      ? "background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #3b82f6;"
      : "background-color: #fdf8fa; border: 1px solid #fce7f3; border-left: 4px solid #ec4899;";

    // Sub-opsi khusus saat status = H (Hadir)
    let hadirSubOptionsHtml = '';
    if (st === 'H') {
      let btnTerlambatClass = stObj.terlambat ? 'btn-warning text-dark fw-bold shadow-sm' : 'btn-outline-secondary bg-white text-muted';
      let btnSdcClass = stObj.sdc ? 'btn-info text-dark fw-bold shadow-sm' : 'btn-outline-secondary bg-white text-muted';

      hadirSubOptionsHtml = `
        <div class="d-flex gap-2 mt-2 pt-2 border-top" style="border-color: rgba(0,0,0,0.06) !important;">
          <button type="button" class="btn btn-sm ${btnTerlambatClass} py-1 px-2" style="font-size: 0.78rem; border-radius: 8px;" onclick="toggleHadirNote('${m.id}', 'terlambat')">
            ${stObj.terlambat ? '✅' : '⏰'} Terlambat
          </button>
          <button type="button" class="btn btn-sm ${btnSdcClass} py-1 px-2" style="font-size: 0.78rem; border-radius: 8px;" onclick="toggleHadirNote('${m.id}', 'sdc')">
            ${stObj.sdc ? '✅' : '📌'} SDC
          </button>
        </div>`;
    }

    html += `
      <div class="p-3 mb-2 rounded-3" style="${cardBg}">
        <div class="d-flex justify-content-between align-items-center gap-2">
          <div class="text-truncate">
            <div class="fw-bold text-dark" style="font-size: 0.95rem;">${counter}. ${m.nama}</div>
            <span class="badge bg-white text-secondary border fw-normal" style="font-size: 0.72rem;">${m.kategori}</span>
          </div>
          <div class="btn-group btn-group-sm" role="group">
            <button type="button" class="btn ${st === 'H' ? 'btn-success fw-bold' : 'btn-outline-success bg-white'}" onclick="setMemberStatus('${m.id}', 'H')">H</button>
            <button type="button" class="btn ${st === 'I' ? 'btn-primary fw-bold' : 'btn-outline-primary bg-white'}" onclick="setMemberStatus('${m.id}', 'I')">I</button>
            <button type="button" class="btn ${st === 'S' ? 'btn-warning text-dark fw-bold' : 'btn-outline-warning bg-white'}" onclick="setMemberStatus('${m.id}', 'S')">S</button>
            <button type="button" class="btn ${st === 'A' ? 'btn-danger fw-bold' : 'btn-outline-danger bg-white'}" onclick="setMemberStatus('${m.id}', 'A')">A</button>
          </div>
        </div>
        ${hadirSubOptionsHtml}
      </div>`;

    counter++;
  });

  container.innerHTML = html;
}

function simpanMassal() {
  if (!window.currentEventId) return;

  let btn = document.getElementById('btnSimpanMassal');
  btn.innerText = 'Menyimpan... ⏳';
  btn.disabled = true;

  let payload = {};
  (dataAnggota || []).forEach(m => {
    if (window.attendanceState[m.id]) {
      let stObj = window.attendanceState[m.id];
      let isHadir = (stObj.status === 'H');
      payload[m.id] = {
        nama: m.nama || '',
        jk: m.jk || '',
        kategori: m.kategori || '',
        status: stObj.status || 'A',
        terlambat: isHadir ? !!stObj.terlambat : false,
        sdc: isHadir ? !!stObj.sdc : false
      };
    }
  });

  dbKelas('absensi/' + window.currentEventId).set(payload).then(() => {
    btn.innerText = '💾 Simpan Absensi';
    btn.disabled = false;
    alert('✅ Data absensi berhasil disimpan!');
  }).catch(err => {
    btn.innerText = '💾 Simpan Absensi';
    btn.disabled = false;
    alert('Gagal menyimpan absensi: ' + err.message);
  });
}