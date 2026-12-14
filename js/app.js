window.onload = function() {
  // 1. Simpan riwayat pertama ke history navigation HP
  history.replaceState({ screen: 'home-screen' }, '', '#home');
  
  // 2. Setel nilai bawaan pada kotak kalender
  document.getElementById('eventDate').value = new Date().toISOString().split('T')[0];
  
  // 3. Tarik data jamaah dari Firebase untuk pertama kalinya
  fetchAnggota(); 
};