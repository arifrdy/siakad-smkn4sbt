/* app.js — Kerangka aplikasi: login, boot data (cache lokal berversi → tampil instan), sidebar per peran, router hash,
   header, pencarian global, notifikasi, menu profil, navigasi bawah (HP), prefetch saat hover, service worker. */
'use strict';
const MENU = [
  { id: 'dashboard', label: 'Dashboard', ikon: 'dashboard', roles: '*', bawah: 'Beranda', ikonBawah: 'home' },
  { id: 'siswa', label: 'Data Siswa', ikon: 'school', roles: 'superadmin admin kurikulum guru wali piket kepsek' },
  { id: 'guru', label: 'Data Guru', ikon: 'badge', roles: 'superadmin admin kurikulum guru wali kepsek' },
  { id: 'presensi', label: 'Presensi', ikon: 'fact_check', roles: 'superadmin admin guru wali piket kepsek siswa', labelSiswa: 'Presensi Saya' },
  { id: 'jadwal', label: 'Jadwal', ikon: 'calendar_month', roles: '*' },
  { id: 'cp', label: 'Analisis CP AI', ikon: 'psychology', roles: 'superadmin admin kurikulum guru wali kepsek' },
  { id: 'nilai', label: 'Penilaian & Rapor', ikon: 'grading', roles: 'superadmin admin kurikulum guru wali kepsek siswa', labelSiswa: 'Rapor Saya', bawah: 'Nilai', ikonBawah: 'assignment' },
  { id: 'cetak', label: 'Pusat Cetak', ikon: 'print', roles: 'superadmin admin kurikulum wali kepsek' },
  { id: 'laporan', label: 'Laporan & Statistik', ikon: 'bar_chart', roles: 'superadmin admin kurikulum guru wali kepsek' },
  { id: 'scan', label: 'Scan Presensi', ikon: 'qr_code_scanner', roles: 'superadmin piket guru wali' }
];
const HAL_BAWAH = { siswa: ['dashboard', 'jadwal', 'nilai', 'presensi'], piket: ['dashboard', 'scan', 'presensi', 'siswa'], guru: ['dashboard', 'jadwal', 'nilai', 'scan'], wali: ['dashboard', 'jadwal', 'nilai', 'presensi'] };

const App = {
  menuSaya() {
    const r = S.profil.role;
    return MENU.filter((m) => m.roles === '*' || m.roles.split(' ').includes(r) || (m.id === 'scan' && (S.profil.ampu || []).length) || (['nilai', 'cp', 'laporan'].includes(m.id) && (S.profil.ampu || []).length) || (m.id === 'cetak' && isWali()));
  },
  boleh(id) { return id === 'pengaturan' ? peran('superadmin', 'admin') : id === 'profil' || App.menuSaya().some((m) => m.id === id); },

  async mulai() {
    const tok = LS.get('token');
    if (!tok || tok.exp < Date.now()) return App.loginView();
    S.token = tok.t;
    const b = LS.get('boot');
    if (b && b.profil) { App.terapkanBoot(b); App.shell(); App.navigasi(); }
    else $('#root').innerHTML = '<div class="login-wrap"><div class="login" style="text-align:center"><div class="logo-bulat">' + ic('school') + '</div><p class="muted">Memuat data sekolah…</p>' + UI.sk(3) + '</div></div>';
    try {
      const r = await API.baca('boot', { ver: b && b.ver });
      if (!r.success) throw new Error(r.message);
      if (r.data.sama) { if (!S.boot) throw new Error('cache'); S.profil = r.data.profil; return; }
      LS.set('boot', r.data);
      const pertama = !S.boot;
      App.terapkanBoot(r.data);
      if (pertama) { App.shell(); App.navigasi(); } else { App.gambarSidebar(); if (S.hal && S.hal.segarkanBoot) S.hal.segarkanBoot(); }
    } catch (e) {
      if (!S.boot) { if (S.token) { UI.galat(e); App.loginView(e.message); } }
    }
  },
  terapkanBoot(b) { S.boot = b; S.profil = b.profil; bangunPeta(b); },
  async segarkanBoot() {
    const r = await API.baca('boot', {}); if (!r.success) return;
    LS.set('boot', r.data); App.terapkanBoot(r.data); App.gambarSidebar();
  },

  /* ---------- Login */
  loginView(pesan) {
    document.title = 'Masuk · SIAKAD SMKN 4 SBT';
    const logo = (LS.get('boot') || { setting: {} }).setting.LOGO_URL;
    $('#root').innerHTML = '<div class="login-wrap"><main class="login"><div class="logo-bulat">' + (logo ? '<img alt="" src="' + esc(logo) + '">' : ic('school')) + '</div><h1>SIAKAD SBT</h1><p class="sub">SMKN 4 Seram Bagian Timur</p>' +
      '<form id="fLogin" autocomplete="on">' + (pesan ? '<div class="err">' + esc(pesan) + '</div>' : '') +
      '<div class="field"><label for="lgU">Username / NIP / NISN</label><div class="inp-ikon">' + ic('person') + '<input class="inp" id="lgU" name="username" autocomplete="username" placeholder="Masukkan Username, NIP, atau NISN" required></div></div>' +
      '<div class="field"><label for="lgP">Password</label><div class="inp-ikon">' + ic('lock') + '<input class="inp" id="lgP" type="password" name="password" autocomplete="current-password" placeholder="Masukkan Password" required><button type="button" class="aksi-ikon kanan" id="lgLihat" aria-label="Tampilkan password">' + ic('visibility') + '</button></div></div>' +
      '<button class="btn btn-utama btn-lebar" type="submit">Masuk</button></form><p class="bantu">Butuh bantuan akun? <a href="#" id="lgBantu">Hubungi Admin / TU</a></p></main></div>';
    $('#lgLihat').onclick = () => { const p = $('#lgP'); p.type = p.type === 'password' ? 'text' : 'password'; $('#lgLihat').innerHTML = ic(p.type === 'password' ? 'visibility' : 'visibility_off'); };
    $('#lgBantu').onclick = (e) => { e.preventDefault(); UI.toast('Bantuan akun', 'Hubungi Tata Usaha sekolah untuk membuat atau mereset akun Anda.'); };
    $('#fLogin').onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('button[type=submit]', e.target);
      await prosesTombol(btn, async () => {
        const r = await API.kirim('login', { username: $('#lgU').value.trim(), password: $('#lgP').value });
        if (!r.success) throw new Error(r.message);
        S.token = r.data.token; LS.set('token', { t: r.data.token, exp: r.data.exp });
        const lama = LS.get('boot'); if (lama && lama.profil && lama.ver && !String(lama.ver).includes('|' + (lama.profil.id_user) + '|')) LS.del('boot');
        S.boot = null; await App.mulai();
      });
    };
    setTimeout(() => $('#lgU') && $('#lgU').focus(), 50);
  },
  keluar(paksa) {
    LS.del('token'); LS.bersihCache(); S.token = ''; S.boot = null;
    if (paksa) UI.toast('Sesi berakhir', 'Silakan masuk kembali.', 'warn');
    location.hash = ''; App.loginView();
  },

  /* ---------- Shell */
  shell() {
    $('#root').innerHTML = '<div class="app"><aside class="side" id="side"></aside><div class="tutup-drawer" id="tutupDrawer"></div><div class="isi-app" style="min-width:0">' +
      '<div class="topbar"><button class="ikon-btn" id="btnDrawer" aria-label="Menu">' + ic('menu') + '</button><b id="topJudul">SIAKAD SMKN 4 SBT</b><button class="ikon-btn" data-cari aria-label="Cari">' + ic('search') + '</button><button class="ikon-btn" data-notif aria-label="Notifikasi">' + ic('notifications') + '<i class="titik" hidden></i></button></div>' +
      '<main class="utama"><header class="kepala" id="kepala"></header><div id="view"></div></main></div><nav class="navbawah" id="navbawah"></nav></div>';
    App.gambarSidebar();
    $('#btnDrawer').onclick = () => document.body.classList.add('drawer');
    $('#tutupDrawer').onclick = () => document.body.classList.remove('drawer');
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-cari]')) App.cariGlobal();
      if (e.target.closest('[data-notif]')) App.notifikasi();
      if (e.target.closest('[data-profil]')) App.menuProfil(e.target.closest('[data-profil]'));
    });
    document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); App.cariGlobal(); } });
  },
  gambarSidebar() {
    const st = S.boot.setting || {}, logo = st.LOGO_URL;
    const menu = App.menuSaya();
    $('#side').innerHTML = '<div class="brand"><div class="logo">' + (logo ? '<img alt="Logo" src="' + esc(logo) + '">' : ic('school')) + '</div><div style="min-width:0"><b>SIAKAD SBT</b><small>' + esc(st.SEKOLAH_SINGKAT ? st.SEKOLAH_SINGKAT.replace('SMKN 4 SBT', 'SMKN 4 Seram Bagian Timur') : 'SMKN 4 Seram Bagian Timur') + '</small></div></div>' +
      '<nav class="nav" aria-label="Menu utama">' + menu.map((m) => '<a href="#/' + m.id + '" data-r="' + m.id + '">' + ic(m.ikon) + '<span>' + esc(S.profil.role === 'siswa' && m.labelSiswa ? m.labelSiswa : m.label) + '</span></a>').join('') + '</nav>' +
      '<div class="nav-bawah">' + (App.boleh('pengaturan') ? '<a href="#/pengaturan" data-r="pengaturan">' + ic('settings') + 'Pengaturan</a>' : '<a href="#/profil" data-r="profil">' + ic('manage_accounts') + 'Profil Saya</a>') + '<button class="keluar" id="btnKeluar">' + ic('logout') + 'Keluar</button></div>';
    $('#btnKeluar').onclick = async () => { if (await UI.konfirm('Keluar', 'Akhiri sesi di perangkat ini?', 'Keluar')) App.keluar(); };
    $$('#side a[data-r]').forEach((a) => {
      a.addEventListener('click', () => document.body.classList.remove('drawer'));
      const pre = () => { const h = HAL[a.dataset.r]; if (h && h.prefetch) h.prefetch(); };
      a.addEventListener('mouseenter', pre, { passive: true }); a.addEventListener('touchstart', pre, { passive: true });
    });
    const bawah = (HAL_BAWAH[S.profil.role] || ['dashboard', 'jadwal', 'nilai', 'presensi']).filter((id) => App.boleh(id)).slice(0, 4);
    $('#navbawah').innerHTML = bawah.map((id) => { const m = MENU.find((x) => x.id === id); return '<a href="#/' + id + '" data-r="' + id + '">' + ic(m.ikonBawah || m.ikon) + '<span>' + esc(m.bawah || m.label.split(' ')[0]) + '</span></a>'; }).join('');
    $('#navbawah').style.gridTemplateColumns = 'repeat(' + bawah.length + ',1fr)';
    App.tandaiAktif();
  },
  tandaiAktif() { $$('[data-r]').forEach((a) => a.classList.toggle('aktif', a.dataset.r === S.rute)); },

  kepala(o) {
    const p = S.profil, nama = p.nama || '';
    $('#kepala').className = 'kepala' + (o.aksi ? ' punya-aksi' : '');
    $('#kepala').innerHTML = '<div style="min-width:0">' + (o.sapa ? '<div class="sapa">' + o.sapa + '</div>' : '') + '<h1>' + esc(o.judul) + '</h1>' + (o.sub ? '<div class="sub">' + esc(o.sub) + '</div>' : '') + '</div>' +
      (o.aksi ? '<div class="baris-aksi hanya-hp">' + o.aksi + '</div>' : '') +
      '<div class="kepala-kanan">' + (o.aksi ? '<div class="baris-aksi">' + o.aksi + '</div>' : '') + '<button class="ikon-btn" data-cari title="Cari (Ctrl+K)">' + ic('search') + '</button><button class="ikon-btn" data-notif title="Notifikasi">' + ic('notifications') + '<i class="titik" hidden></i></button>' +
      '<button class="profil" data-profil><span class="avatar">' + esc(inisial(nama)) + '</span><span><b>' + esc(nama.length > 22 ? nama.slice(0, 21) + '…' : nama) + '</b>' + (o.peranTampil !== false ? '<small>' + esc(p.roleLabel) + '</small>' : '') + '</span></button></div>';
    $('#topJudul').textContent = o.judulPendek || o.judul;
    document.title = o.judul + ' · SIAKAD SMKN 4 SBT';
    App.cekNotif();
  },

  /* ---------- Router */
  navigasi() {
    const raw = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [id, qs] = raw.split('?');
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    const hal = HAL[id] && App.boleh(id) ? id : 'dashboard';
    if (S.hal && S.hal.tinggalkan) { try { S.hal.tinggalkan(); } catch (e) { } }
    S.rute = hal; S.hal = HAL[hal]; S.params = params;
    App.tandaiAktif();
    const v = $('#view'); v.innerHTML = '';
    window.scrollTo(0, 0);
    try { HAL[hal].render(v, params); } catch (e) { console.error(e); v.innerHTML = UI.kosong('Halaman gagal dimuat: ' + e.message, 'error'); }
  },
  pergi(id, params) { location.hash = '#/' + id + (params ? '?' + new URLSearchParams(params).toString() : ''); },

  /* ---------- Pencarian global (siswa, guru, kelas, menu) */
  cariGlobal() {
    const lp = document.createElement('div'); lp.className = 'cari-global';
    lp.innerHTML = '<div class="cari-box"><input class="inp" placeholder="Cari siswa, NIS/NISN, guru, kelas, atau menu…" aria-label="Cari"><div class="cari-hasil"></div></div>';
    document.body.appendChild(lp);
    const inp = $('input', lp), hasil = $('.cari-hasil', lp);
    const tutup = () => lp.remove();
    lp.onmousedown = (e) => { if (e.target === lp) tutup(); };
    let items = [], fokus = 0;
    const gambar = () => {
      const q = inp.value.trim().toLowerCase();
      items = [];
      App.menuSaya().forEach((m) => { if (!q || m.label.toLowerCase().includes(q)) items.push({ ikon: m.ikon, judul: m.label, sub: 'Menu', aksi: () => App.pergi(m.id) }); });
      if (q.length >= 2) {
        Object.values(S.M.siswa).filter((x) => (x.nama_siswa + ' ' + x.nis + ' ' + x.nisn).toLowerCase().includes(q)).slice(0, 8)
          .forEach((x) => items.push({ ikon: 'person', judul: x.nama_siswa, sub: namaKelas(x.id_kelas) + ' · NIS ' + x.nis + ' · NISN ' + x.nisn, aksi: () => HAL.siswa.detail(x) }));
        Object.values(S.M.guru).filter((g) => (g.nama_guru + ' ' + g.nip).toLowerCase().includes(q)).slice(0, 5).forEach((g) => items.push({ ikon: 'badge', judul: g.nama_guru, sub: 'Guru · ' + (g.nip || '-'), aksi: () => App.pergi('guru', { q: g.nama_guru }) }));
        S.M.kelasUrut.filter((k) => k.nama_kelas.toLowerCase().includes(q)).slice(0, 5).forEach((k) => items.push({ ikon: 'groups', judul: k.nama_kelas, sub: 'Kelas · ' + (k.konsentrasi_keahlian || ''), aksi: () => App.pergi(App.boleh('siswa') ? 'siswa' : 'jadwal', { kelas: k.id_kelas }) }));
      }
      items = items.slice(0, 14); fokus = 0;
      hasil.innerHTML = items.length ? items.map((it, i) => '<button data-i="' + i + '" class="' + (i === 0 ? 'fokus' : '') + '">' + ic(it.ikon, 'teal') + '<span><b>' + esc(it.judul) + '</b><br><small class="muted">' + esc(it.sub) + '</small></span></button>').join('') : UI.kosong('Tidak ditemukan', 'search_off');
      $$('button', hasil).forEach((b) => b.onclick = () => { tutup(); items[b.dataset.i].aksi(); });
    };
    inp.oninput = debounce(gambar, 80);
    inp.onkeydown = (e) => {
      if (e.key === 'Escape') tutup();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); fokus = (fokus + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); $$('button', hasil).forEach((b, i) => b.classList.toggle('fokus', i === fokus)); }
      if (e.key === 'Enter' && items[fokus]) { tutup(); items[fokus].aksi(); }
    };
    gambar(); inp.focus();
  },

  /* ---------- Notifikasi: antrean luring + siswa melewati batas alpa + rapor menunggu validasi */
  async cekNotif() {
    const n = (LS.get('antreScan') || []).length + (LS.get('antreFoto') || []).length;
    $$('[data-notif] .titik').forEach((t) => { t.hidden = !(n || App._notif); });
  },
  async notifikasi() {
    const items = [];
    const as = (LS.get('antreScan') || []).length, af = (LS.get('antreFoto') || []).length;
    if (as) items.push(['cloud_off', as + ' presensi luring menunggu dikirim', 'Akan terkirim otomatis saat internet tersambung.']);
    if (af) items.push(['photo_camera', af + ' foto presensi menunggu diunggah', 'Presensi sudah tercatat; foto diunggah ulang otomatis.']);
    const m = UI.modal({ judul: 'Notifikasi', isi: '<div id="ntf">' + UI.sk(3) + '</div>' });
    if (peran('superadmin', 'admin', 'kepsek', 'wali') || isWali()) {
      try {
        const st = await API.swr('laporan.statistik', {}, () => { }, { ttl: 300 });
        (st.siswaPeringatan || []).slice(0, 20).forEach((r) => items.push(['warning', r.nama + ' (' + r.kelas + ')', 'Alpa ' + r.A + ' hari — melewati batas ' + st.batas + '. Siapkan surat peringatan.']));
      } catch (e) { }
    }
    $('#ntf', m.el).innerHTML = items.length ? '<div class="daftar-scan">' + items.map((i) => '<div><span class="tile teal" style="width:42px;height:42px;border-radius:12px">' + ic(i[0]) + '</span><div class="info"><b>' + esc(i[1]) + '</b><small class="muted">' + esc(i[2]) + '</small></div></div>').join('') + '</div>' : UI.kosong('Tidak ada notifikasi baru', 'notifications_off');
  },

  menuProfil(el) {
    UI.menu(el, [
      { ikon: 'person', teks: S.profil.nama + ' · ' + S.profil.roleLabel, aksi: () => App.pergi('profil') },
      { ikon: 'lock_reset', teks: 'Ganti password', aksi: () => HAL.profil.gantiSandi() },
      { ikon: 'sync', teks: 'Muat ulang data', aksi: async () => { LS.bersihCache(); API.buang(['']); await App.segarkanBoot(); App.navigasi(); UI.toast('Data dimuat ulang', 'Cache lokal dibersihkan.'); } },
      { ikon: 'logout', teks: 'Keluar', aksi: () => App.keluar() }
    ]);
  }
};

window.addEventListener('hashchange', () => { if (S.boot) App.navigasi(); });
window.addEventListener('online', () => { if (window.Antre) Antre.kirim(); });
document.addEventListener('DOMContentLoaded', () => {
  App.mulai();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
});
