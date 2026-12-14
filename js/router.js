window.onpopstate = function(event) {
  if (event.state && event.state.screen) {
    switchScreenDOM(event.state.screen); 
  } else {
    switchScreenDOM('home-screen');
  }
};

function showScreen(screenId) {
  const screens = ['home-screen', 'riwayat-screen', 'members-screen', 'attendance-screen', 'rekap-viewer-screen'];
  screens.forEach(id => {
    let el = document.getElementById(id);
    if (el) el.style.display = (id === screenId) ? 'block' : 'none';
  });

  // Pastikan layar input token tetap tersembunyi jika sudah masuk
  let kodeEl = document.getElementById('kode-screen');
  if (kodeEl && window.currentKodeKelas) {
    kodeEl.style.display = 'none';
  }

  let floatBtn = document.getElementById('floating-save-btn');
  if (floatBtn && screenId !== 'attendance-screen') {
    floatBtn.style.display = 'none';
  }

  if (history.state?.screen !== screenId) {
    history.pushState({ screen: screenId }, '', '#' + screenId);
  }
}

function switchScreenDOM(screenId) {
  document.getElementById('home-screen').style.display = 'none';
  document.getElementById('members-screen').style.display = 'none';
  document.getElementById('riwayat-screen').style.display = 'none';
  document.getElementById('attendance-screen').style.display = 'none';
  document.getElementById('rekap-viewer-screen').style.display = 'none';
  document.getElementById('floating-save-btn').style.display = 'none';
  
  let screen = document.getElementById(screenId);
  screen.style.opacity = 0;
  screen.style.display = 'block';
  setTimeout(() => { screen.style.transition = 'opacity 0.3s'; screen.style.opacity = 1; }, 20);
}