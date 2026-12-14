// Helper untuk menambahkan keterangan hari dari format tanggal YYYY-MM-DD
function formatTanggalDenganHari(tanggalStr) {
  if (!tanggalStr) return '';
  let parts = tanggalStr.split('-');
  if (parts.length !== 3) return tanggalStr;

  let dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  if (isNaN(dateObj.getTime())) return tanggalStr;

  const daftarHari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  let hari = daftarHari[dateObj.getDay()];
  return `${hari}, ${tanggalStr}`;
}

window.openRekapModal = function() {
  let modal = document.getElementById('rekapModal');
  if (!modal) return alert("Error: Elemen modal rekap tidak ditemukan di HTML.");
  
  modal.style.display = 'block';
  document.getElementById('rekapKegiatanMultiple').innerHTML = '<option>Memuat kegiatan...</option>';
  document.getElementById('rekapTipe').value = 'kegiatan_spesifik';
  
  let katJamEl = document.getElementById('rekapKategoriJamaah');
  if (katJamEl) {
    Array.from(katJamEl.options).forEach(opt => {
      opt.selected = (opt.value === 'Semua');
    });
  }

  window.changeRekapFilter();

  dbKelas('kegiatan').once('value').then(snap => {
    window.allKegiatanLocal = [];
    snap.forEach(child => { window.allKegiatanLocal.push({ id: child.key, ...child.val() }); });
    
    let optHtml = '';
    [...window.allKegiatanLocal].reverse().forEach(ev => { 
      let labelCustom = ev.isCustom ? ' (Custom)' : '';
      let labelKat = ev.kategoriKegiatan ? ` [${ev.kategoriKegiatan}]` : '';
      let tglDenganHari = ev.tanggal ? formatTanggalDenganHari(ev.tanggal) : 'Tanpa Tanggal';
      optHtml += `<option value="${ev.id}">${ev.nama || 'Tanpa Nama'}${labelKat}${labelCustom} - ${tglDenganHari}</option>`; 
    });
    
    document.getElementById('rekapKegiatanMultiple').innerHTML = optHtml || '<option value="">Belum ada kegiatan</option>';
  }).catch(err => {
    alert("Gagal memuat daftar kegiatan: " + err.message);
  });
};

window.changeRekapFilter = function() {
  let type = document.getElementById('rekapTipe').value;
  
  let divSpesifik = document.getElementById('divFilterKegiatanSpesifik');
  let divKatKegiatan = document.getElementById('divFilterKategoriKegiatan');
  let divBulan = document.getElementById('divFilterBulan');
  let divRentang = document.getElementById('divFilterRentang');

  if (divSpesifik) divSpesifik.style.display = (type === 'kegiatan_spesifik') ? 'block' : 'none';
  if (divKatKegiatan) divKatKegiatan.style.display = (type === 'kategori_kegiatan') ? 'block' : 'none';
  if (divBulan) divBulan.style.display = (type === 'bulan') ? 'block' : 'none';
  if (divRentang) divRentang.style.display = (type === 'rentang') ? 'block' : 'none';
};

window.generateRekap = function() {
  let type = document.getElementById('rekapTipe').value;
  let btn = document.getElementById('btnGenerateRekap');
  btn.innerText = 'Loading...'; btn.disabled = true;

  dbKelas('absensi').once('value').then(snapAbsensi => {
    try {
      let absensiDb = snapAbsensi.val() || {};
      let filteredEvents = [];
      let dataKegiatan = window.allKegiatanLocal || [];

      if (type === 'kegiatan_spesifik') {
        let selectElement = document.getElementById('rekapKegiatanMultiple');
        let selectedIds = Array.from(selectElement.selectedOptions).map(opt => opt.value);
        if (selectedIds.length === 0) throw new Error("Pilih minimal 1 kegiatan terlebih dahulu!");
        filteredEvents = dataKegiatan.filter(e => selectedIds.includes(e.id));
      } else if (type === 'kategori_kegiatan') {
        let targetKatKegiatan = document.getElementById('rekapKategoriKegiatan').value;
        filteredEvents = dataKegiatan.filter(e => (e.kategoriKegiatan || "Umum") === targetKatKegiatan);
      } else if (type === 'bulan') {
        let month = document.getElementById('rekapBulan').value; 
        if (!month) throw new Error("Pilih bulan terlebih dahulu!");
        filteredEvents = dataKegiatan.filter(e => (e.tanggal || "").startsWith(month));
      } else if (type === 'rentang') {
        let start = document.getElementById('rekapStart').value;
        let end = document.getElementById('rekapEnd').value;
        if (!start || !end) throw new Error("Tanggal awal dan akhir harus diisi!");
        filteredEvents = dataKegiatan.filter(e => {
          let tgl = e.tanggal || "";
          return tgl >= start && tgl <= end;
        });
      }

      filteredEvents.sort((a,b) => (a.tanggal || "").localeCompare(b.tanggal || ""));

      if (filteredEvents.length === 0) {
        alert("Tidak ada kegiatan yang sesuai dengan kriteria filter yang Anda pilih.");
        btn.innerText = 'Proses Rekap'; btn.disabled = false;
        return;
      }

      // Menggabungkan data master & historis
      let listAnggotaAsli = (typeof dataAnggota !== 'undefined') ? dataAnggota : []; 
      let mapAnggota = new Map();

      listAnggotaAsli.forEach(m => {
        mapAnggota.set(m.id, { id: m.id, nama: m.nama, jk: m.jk, kategori: m.kategori });
      });

      filteredEvents.forEach(ev => {
        let absEvent = absensiDb[ev.id] || {};
        for (let mId in absEvent) {
          if (!mapAnggota.has(mId)) {
            let val = absEvent[mId];
            if (typeof val === 'object' && val !== null) {
              mapAnggota.set(mId, {
                id: mId,
                nama: val.nama || 'Anggota Terhapus',
                jk: val.jk || '-',
                kategori: val.kategori || '-'
              });
            } else if (typeof val === 'string') {
              mapAnggota.set(mId, {
                id: mId,
                nama: 'Jama\'ah Terhapus (Sistem Lama)',
                jk: '-',
                kategori: '-'
              });
            }
          }
        }
      });

      let listAnggotaGabungan = Array.from(mapAnggota.values());

      // Filter multiple kategori jama'ah
      let filterKatJamaahEl = document.getElementById('rekapKategoriJamaah');
      let targetKatJamaahArray = ['Semua'];

      if (filterKatJamaahEl) {
        let selectedOptions = Array.from(filterKatJamaahEl.selectedOptions).map(opt => opt.value);
        if (selectedOptions.length > 0) {
          targetKatJamaahArray = selectedOptions;
        }
      }

      if (!targetKatJamaahArray.includes('Semua')) {
        listAnggotaGabungan = listAnggotaGabungan.filter(m => targetKatJamaahArray.includes(m.kategori));
      }

      if (listAnggotaGabungan.length === 0) {
        alert("Tidak ada data jama'ah untuk kategori yang Anda pilih.");
        btn.innerText = 'Proses Rekap'; btn.disabled = false;
        return;
      }
      
      let listAnggota = listAnggotaGabungan;

      let html = `<table class="table table-bordered table-sm text-nowrap" id="tableExportExcel" style="font-size:0.85rem;">
        <thead><tr class="table-secondary align-middle">
          <th>No</th><th>Nama Jama'ah</th><th>L/P</th><th>Kategori</th>`;
      
      filteredEvents.forEach(ev => {
        let tglDenganHari = ev.tanggal ? formatTanggalDenganHari(ev.tanggal) : '-';
        html += `<th>${ev.nama || 'Kegiatan'}<br><small class="fw-normal">${tglDenganHari}</small></th>`;
      });
      
      let isMultiEvent = filteredEvents.length > 1 || type !== 'kegiatan_spesifik';
      if(isMultiEvent) {
        html += `<th>Total H</th><th>Terlambat</th><th>SDC</th><th>Total I</th><th>Total S</th><th>Total A</th><th>% Kehadiran</th>`;
      }
      html += `</tr></thead><tbody>`;

      let no = 1;
      
      listAnggota.forEach(m => {
        let m_H = 0, m_Terlambat = 0, m_SDC = 0, m_I = 0, m_S = 0, m_A = 0;
        let rowHtml = `<tr><td>${no++}</td><td>${m.nama}</td><td>${m.jk}</td><td>${m.kategori}</td>`;
        let wasTargetedAtLeastOnce = false;

        filteredEvents.forEach(ev => {
          let isTargeted = false;
          let excluded = ev.excludedMembers || [];

          if (ev.isCustom) {
            let arrCustom = ev.customMembers || [];
            isTargeted = arrCustom.includes(m.id) && !excluded.includes(m.id);
          } else {
            let tgtKat = ev.targetKategori || ["Usia Istimewa", "Umum", "Pra Nikah", "Remaja", "Pra Remaja", "Caberawit", "Balita"];
            let tgtJk = ev.targetJk || ["L", "P"];
            let mKat = (m.kategori || "").toLowerCase();
            let mJk = (m.jk || "").toLowerCase();
            isTargeted = tgtKat.some(k => k.toLowerCase() === mKat) && tgtJk.some(j => j.toLowerCase() === mJk) && !excluded.includes(m.id);
          }
          
          if (isTargeted) {
            wasTargetedAtLeastOnce = true;
            let rawStatus = absensiDb[ev.id] && absensiDb[ev.id][m.id];
            let status = 'A';
            let isTerlambat = false;
            let isSdc = false;

            if (typeof rawStatus === 'object' && rawStatus !== null) {
              status = rawStatus.status || 'A';
              isTerlambat = (status === 'H') && !!rawStatus.terlambat;
              isSdc = (status === 'H') && !!rawStatus.sdc;
            } else if (typeof rawStatus === 'string') {
              status = rawStatus;
            }

            let displayLabel = status;
            if (status === 'H') {
              let notes = [];
              if (isTerlambat) { notes.push('Terlambat'); m_Terlambat++; }
              if (isSdc) { notes.push('SDC'); m_SDC++; }
              if (notes.length > 0) {
                displayLabel = `H (${notes.join(', ')})`;
              }
            }

            rowHtml += `<td>${displayLabel}</td>`;
            if (status === 'H') { m_H++; }
            else if (status === 'I') { m_I++; }
            else if (status === 'S') { m_S++; }
            else { m_A++; }
          } else {
            rowHtml += `<td class="text-muted bg-light">-</td>`;
          }
        });

        if(isMultiEvent) {
          let totalSesi = m_H + m_I + m_S + m_A;
          let pct = totalSesi > 0 ? Math.round((m_H / totalSesi) * 100) : 0;
          rowHtml += `<td>${m_H}</td><td>${m_Terlambat}</td><td>${m_SDC}</td><td>${m_I}</td><td>${m_S}</td><td>${m_A}</td><td>${pct}%</td>`;
        }
        rowHtml += `</tr>`;
        
        if (wasTargetedAtLeastOnce || isMultiEvent) {
          html += rowHtml;
        } else { no--; } 
      });

      html += `</tbody><tfoot><tr class="table-warning fw-bold text-dark">
        <td colspan="4" class="text-end">RINGKASAN:</td>`;
      
      filteredEvents.forEach(ev => {
        let event_H = 0;
        let event_Terlambat = 0;
        let event_SDC = 0;
        let targetCount = 0;

        listAnggota.forEach(m => {
          let isTargeted = false;
          let excluded = ev.excludedMembers || [];

          if (ev.isCustom) {
            let arrCustom = ev.customMembers || [];
            isTargeted = arrCustom.includes(m.id) && !excluded.includes(m.id);
          } else {
            let tgtKat = ev.targetKategori || ["Usia Istimewa", "Umum", "Pra Nikah", "Remaja", "Pra Remaja", "Caberawit", "Balita"];
            let tgtJk = ev.targetJk || ["L", "P"];
            let mKat = (m.kategori || "").toLowerCase();
            let mJk = (m.jk || "").toLowerCase();
            isTargeted = tgtKat.some(k => k.toLowerCase() === mKat) && tgtJk.some(j => j.toLowerCase() === mJk) && !excluded.includes(m.id);
          }

          if(isTargeted) {
            targetCount++;
            let rawStatus = absensiDb[ev.id] && absensiDb[ev.id][m.id];
            let status = 'A';
            if (typeof rawStatus === 'object' && rawStatus !== null) {
              status = rawStatus.status || 'A';
              if (status === 'H') {
                event_H++;
                if (rawStatus.terlambat) event_Terlambat++;
                if (rawStatus.sdc) event_SDC++;
              }
            } else if (typeof rawStatus === 'string') {
              status = rawStatus;
              if (status === 'H') event_H++;
            }
          }
        });
        let pct = targetCount > 0 ? Math.round((event_H / targetCount) * 100) : 0;
        let extraSummary = [];
        if (event_Terlambat > 0) extraSummary.push(`Terlambat: ${event_Terlambat}`);
        if (event_SDC > 0) extraSummary.push(`SDC: ${event_SDC}`);
        let extraText = extraSummary.length > 0 ? `<br><small class="fw-normal">(${extraSummary.join(', ')})</small>` : '';

        html += `<td>${event_H} Hadir (${pct}%)${extraText}</td>`;
      });

      if(isMultiEvent) {
        html += `<td colspan="7"></td>`;
      }
      html += `</tr></tfoot></table>`;

      document.getElementById('rekapModal').style.display='none';
      if (typeof showScreen === 'function') {
        showScreen('rekap-viewer-screen');
      }
      document.getElementById('rekap-table-container').innerHTML = html;
      
    } catch (e) {
      alert("Peringatan: " + e.message);
    } finally {
      btn.innerText = 'Proses Rekap'; btn.disabled = false;
    }

  }).catch(err => {
    alert("Gagal menghubungi database: " + err.message);
    btn.innerText = 'Proses Rekap'; btn.disabled = false;
  });
};

window.downloadExcel = function() {
  let tableHTML = document.getElementById("tableExportExcel").outerHTML;
  let style = "<style> th, td { border: 1px solid black; padding: 5px; text-align: left; } .table-secondary { background-color: #d3d3d3; } .table-warning { background-color: #fff3cd; } .bg-light { background-color: #f8f9fa; } .text-muted { color: #6c757d; } </style>";
  let fullHTML = "<html><head><meta charset='UTF-8'>" + style + "</head><body>" + tableHTML + "</body></html>";
  
  let namaKelas = (window.currentNamaKelas || "Jamaah").replace(/[^a-zA-Z0-9]/g, "_");
  let blob = new Blob([fullHTML], { type: "application/vnd.ms-excel" });
  let url = URL.createObjectURL(blob);
  let a = document.createElement("a");
  a.href = url;
  a.download = `Rekap_Absensi_${namaKelas}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};