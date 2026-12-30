import { configured, watchConnection, watchRoom } from './firebase.js';
import { showMessage } from './ui.js';

const route = location.hash.slice(1).split('?')[0].replace(/\/+$/, '');
const isMaster = route === '/master';
addEventListener('hashchange', () => location.reload());

// iOS klavyesi 100dvh'yi küçültmez; görünen yüksekliği kendimiz veriyoruz.
const fit = () => document.documentElement.style.setProperty('--vh', `${visualViewport.height}px`);
if (window.visualViewport) {
  visualViewport.addEventListener('resize', fit);
  fit();
}

if (!configured) {
  showMessage('Kurulum tamamlanmadı', 'src/firebaseConfig.js dosyasındaki databaseURL boş. README.md dosyasındaki adımları izle.');
} else {
  document.body.classList.toggle('tv', isMaster);
  const { render } = await import(isMaster ? './master.js' : './player.js');
  watchRoom(render, (error) => {
    console.error(error);
    showMessage('Veritabanı izin vermedi', 'Firebase kuralları yayınlanmamış. README.md dosyasındaki "Kuralları yapıştır" adımını yap, sonra sayfayı yenile.');
  });

  const net = document.getElementById('net');
  let timer;
  watchConnection((online) => {
    clearTimeout(timer);
    if (online) net.hidden = true;
    else timer = setTimeout(() => { net.hidden = false; }, 2500);
  });
}
