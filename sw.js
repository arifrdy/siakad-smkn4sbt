/* sw.js — Cache kerangka aplikasi agar terbuka instan & tetap tampil saat sinyal lemah. Data API TIDAK di-cache di sini (ditangani app). */
const VERSI = 'siakad-v1.0.0';
const ASET = ['./', 'index.html', 'css/style.css', 'css/cetak.css', 'js/config.js', 'js/core.js', 'js/ui.js', 'js/hal-dasar.js', 'js/hal-presensi.js', 'js/hal-akademik.js', 'js/hal-cetak.js', 'js/hal-pengaturan.js', 'js/app.js', 'img/ikon.svg', 'manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then((c) => c.addAll(ASET)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== VERSI).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // API GAS & CDN lewat jaringan
  /* stale-while-revalidate: tampil dari cache, perbarui di belakang */
  e.respondWith(caches.open(VERSI).then(async (c) => {
    const ada = await c.match(e.request, { ignoreSearch: true });
    const jaringan = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => ada);
    return ada || jaringan;
  }));
});
