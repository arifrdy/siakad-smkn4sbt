/* hal-presensi.js — Halaman Presensi (harian, rekap, galeri foto terbatas, presensi kelas per mapel) dan Scan Presensi
   (kamera HP / scanner USB / pembaca RFID-NFC keyboard / Web NFC), umpan balik instan (optimistis), foto otomatis gerbang,
   antrean luring (presensi & foto) yang terkirim otomatis saat online. */
'use strict';

/* ======================= Antrean luring (presensi: localStorage, foto: IndexedDB) ======================= */
const IDB = {
  db: null,
  buka() { if (this.db) return Promise.resolve(this.db); return new Promise((ok, no) => { const r = indexedDB.open('siakad', 1); r.onupgradeneeded = () => r.result.createObjectStore('foto', { keyPath: 'id' }); r.onsuccess = () => { this.db = r.result; ok(this.db); }; r.onerror = () => no(r.error); }); },
  async taruh(v) { const db = await this.buka(); return new Promise((ok) => { const t = db.transaction('foto', 'readwrite'); t.objectStore('foto').put(v); t.oncomplete = ok; t.onerror = ok; }); },
  async semua() { const db = await this.buka(); return new Promise((ok) => { const r = db.transaction('foto').objectStore('foto').getAll(); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); }); },
  async hapus(id) { const db = await this.buka(); return new Promise((ok) => { const t = db.transaction('foto', 'readwrite'); t.objectStore('foto').delete(id); t.oncomplete = ok; t.onerror = ok; }); }
};
const Antre = {
  sibuk: false,
  tambahScan(d) { const q = LS.get('antreScan') || []; q.push(d); LS.set('antreScan', q.slice(-500)); App.cekNotif(); },
  async tambahFoto(f) { try { await IDB.taruh(f); const q = LS.get('antreFoto') || []; if (!q.includes(f.id)) q.push(f.id); LS.set('antreFoto', q); } catch (e) { } App.cekNotif(); },
  async kirim() {
    if (this.sibuk || !navigator.onLine || !S.token) return; this.sibuk = true;
    try {
      const q = LS.get('antreScan') || [], sisa = [];
      for (const d of q) {
        try {
          const r = await API.kirim('presensi.scan', d);
          if (r.success && d.foto && !r.dup) await Antre.tambahFoto({ id: r.data.id_presensi, data: d.foto, nama: r.data.nama, tanggal: d.tanggal });
        } catch (e) { sisa.push(d); }
      }
      LS.set('antreScan', sisa.map((d) => d));
      const fotos = await IDB.semua(), ids = [];
      for (const f of fotos) {
        try { const r = await API.kirim('presensi.foto', { id_presensi: f.id, data: f.data, nama: f.nama, tanggal: f.tanggal }); if (r.success) await IDB.hapus(f.id); else ids.push(f.id); } catch (e) { ids.push(f.id); }
      }
      LS.set('antreFoto', ids);
      if (q.length && !sisa.length) UI.toast('Antrean terkirim', q.length + ' presensi luring berhasil dikirim.');
    } finally { this.sibuk = false; App.cekNotif(); }
  }
};
setInterval(() => Antre.kirim(), 60000);

/* ======================= HALAMAN PRESENSI ======================= */
HAL.presensi = {
  prefetch() { if (S.profil.role === 'siswa') API.prefetch('presensi.riwayat', {}, 60); },
  tabSaya() {
    const t = [];
    if (peran('superadmin', 'admin', 'kepsek', 'piket') || isWali()) t.push(['harian', 'Presensi Harian']);
    if (isGuru() && (S.profil.ampu || []).length) t.push(['kelas', 'Presensi Kelas']);
    t.push(['rekap', S.profil.role === 'siswa' ? 'Rekap Saya' : 'Rekap Presensi']);
    if (peran('superadmin', 'admin', 'kepsek')) t.push(['foto', 'Galeri Foto']);
    return t;
  },
  render(v, prm) {
    const tabs = this.tabSaya();
    if (!this.tab || !tabs.some((t) => t[0] === this.tab)) this.tab = prm.tab || tabs[0][0];
    if (prm.tab && tabs.some((t) => t[0] === prm.tab)) this.tab = prm.tab;
    App.kepala({ sapa: this.tab === 'foto' ? 'Akses Terbatas · Admin & Kepala Sekolah' : 'Presensi masuk, pulang & mata pelajaran', judul: this.tab === 'foto' ? 'Galeri Foto Presensi' : 'Presensi',
      aksi: App.boleh('scan') ? '<a class="btn btn-utama" href="#/scan">' + ic('qr_code_scanner') + 'Buka Scan</a>' : '' });
    v.innerHTML = (tabs.length > 1 ? '<div class="pills" id="prTab" style="margin-bottom:20px">' + tabs.map((t) => '<button data-t="' + t[0] + '" class="' + (t[0] === this.tab ? 'aktif' : '') + '">' + t[1] + '</button>').join('') + '</div>' : '') + '<div id="prIsi"></div>';
    $$('#prTab button').forEach((b) => b.onclick = () => { this.tab = b.dataset.t; this.render(v, {}); });
    this[this.tab]($('#prIsi'), prm);
  },

  /* ---------- Harian: Masuk & Pulang per kelas + input manual */
  harian(el) {
    const bisaInput = peran('superadmin', 'piket') || isWali();
    const kelasOpsi = peran('superadmin', 'admin', 'kepsek', 'piket') ? UI.opsiKelas(this.hKelas || '', 'Semua kelas') : UI.opsiKelas(this.hKelas || (S.profil.kelasWali || [])[0], null, (k) => (S.profil.kelasWali || []).includes(k.id_kelas));
    el.innerHTML = '<section class="kartu filter" style="margin-bottom:20px;grid-template-columns:repeat(3,minmax(0,1fr))"><div class="field"><label>Tanggal</label><input type="date" class="inp" id="hTgl" value="' + (this.hTgl || hariIni()) + '" max="' + hariIni() + '"></div><div class="field"><label>Kelas</label><select class="inp" id="hKelas">' + kelasOpsi + '</select></div><div class="field"><label>Cari siswa</label><div class="inp-ikon">' + ic('search') + '<input class="inp" id="hQ" placeholder="Nama atau NIS…"></div></div></section>' +
      '<div class="grid g4 stat-grid" id="hRing" style="margin-bottom:20px"></div><section class="kartu tabel"><div class="kartu-h"><div><h2>Presensi Gerbang</h2><p>Masuk & pulang. Siswa tanpa presensi masuk dihitung Alpa pada rekap.</p></div>' + UI.tombolUnduh('hU') + '</div><div id="hTbl">' + UI.sk(6) + '</div></section>';
    const t = UI.tabel($('#hTbl'), { satuan: 'siswa', perHal: 15, cari: (r) => r.nama + ' ' + r.nis,
      kolom: [{ k: 'nama', label: 'Nama Siswa', render: (r) => '<span class="nama"><b>' + esc(r.nama) + '</b><small>' + esc(r.nis) + '</small></span>' }, { k: 'kelas', label: 'Kelas', render: (r) => '<span class="chip putih">' + esc(r.kelas) + '</span>' },
        { label: 'Masuk', sort: false, render: (r) => r.masuk ? '<span class="num tebal">' + esc((r.masuk.waktu || '').slice(0, 5) || '--:--') + '</span> ' + UI.status(r.masuk.status, r.masuk.ket) : '<span class="chip abu">Belum</span>' },
        { label: 'Pulang', sort: false, render: (r) => r.pulang ? '<span class="num tebal">' + esc((r.pulang.waktu || '').slice(0, 5)) + '</span> ' + UI.telat(r.pulang.ket) : '<span class="muted">—</span>' },
        { label: 'Aksi', cls: 'r', sort: false, render: () => bisaInput ? '<button class="btn btn-garis btn-kecil" data-aksi="manual">' + ic('edit_note') + 'Manual</button>' : '' }],
      aksi: (a, r) => this.manual(r, $('#hTgl').value, () => muat(true)) });
    const muat = (paksa) => {
      this.hTgl = $('#hTgl').value; this.hKelas = $('#hKelas').value;
      API.swr('presensi.harian', { tanggal: this.hTgl, id_kelas: this.hKelas }, (d) => {
        t.set(d.rows);
        const c = { H: 0, S: 0, I: 0, A: 0, belum: 0, telat: 0 }; d.rows.forEach((r) => { if (!r.masuk) c.belum++; else { c[r.masuk.status]++; if (r.masuk.ket === 'Terlambat') c.telat++; } });
        $('#hRing').innerHTML = HAL.dashboard.kecil('teal', 'how_to_reg', 'Hadir', c.H + ' / ' + d.rows.length) + HAL.dashboard.kecil('pink', 'schedule', 'Terlambat', c.telat) + HAL.dashboard.kecil('ungu', 'medical_services', 'Sakit / Izin', c.S + c.I) + HAL.dashboard.kecil('oranye', 'person_off', 'Alpa / Belum', c.A + c.belum);
      }, { ttl: paksa ? 0 : 20 }).catch(UI.galat);
    };
    ['hTgl', 'hKelas'].forEach((id) => $('#' + id).onchange = () => muat());
    $('#hQ').oninput = debounce((e) => t.cari(e.target.value), 120);
    const baris = () => t.data().map((r) => [r.nis, r.nama, r.kelas, r.masuk ? r.masuk.status : '-', r.masuk ? r.masuk.waktu : '', r.masuk ? r.masuk.ket : '', r.pulang ? r.pulang.waktu : '']);
    const hd = ['NIS', 'Nama', 'Kelas', 'Status', 'Jam Masuk', 'Keterangan', 'Jam Pulang'];
    $('#hUX').onclick = () => eksporXlsx('Presensi ' + $('#hTgl').value, hd, baris(), 'Presensi Harian ' + tglPanjang($('#hTgl').value));
    $('#hUP').onclick = () => UI.pdfTabel('Presensi Harian', hd, baris(), tglPanjang($('#hTgl').value) + ($('#hKelas').value ? ' · ' + namaKelas($('#hKelas').value) : ''));
    muat();
  },
  manual(r, tanggal, selesai, jenisAwal, ampu) {
    const x = S.M.siswa[r.id_siswa] || { nama_siswa: r.nama, id_kelas: r.id_kelas };
    const m = UI.modal({ judul: 'Input Manual Presensi', sub: x.nama_siswa + ' · ' + namaKelas(x.id_kelas) + ' · ' + tglPanjang(tanggal || hariIni()),
      isi: '<form class="form-grid" onsubmit="return false"><div class="field"><label>Jenis</label><select class="inp" name="jenis">' + UI.opsi(ampu ? ['Mapel'] : ['Masuk', 'Pulang'], jenisAwal || (ampu ? 'Mapel' : 'Masuk')) + '</select></div><div class="field"><label>Status</label><select class="inp" name="status">' + UI.opsi([['H', 'Hadir (lupa kartu)'], ['S', 'Sakit'], ['I', 'Izin'], ['A', 'Alpa']], 'H') + '</select></div>' +
        '<div class="field penuh"><label>Alasan (wajib)</label><input class="inp" name="ket" placeholder="Mis. lupa membawa kartu / surat dokter / izin orang tua"></div><label class="cek penuh"><input type="checkbox" name="timpa" checked> Ubah bila sudah tercatat (mis. Alpa → Sakit dengan surat)</label></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: async () => {
        const d = nilaiForm(m.el);
        if (!d.ket) throw new Error('Alasan wajib diisi.');
        const res = await API.tulis('presensi.manual', Object.assign(d, { id_siswa: r.id_siswa, tanggal: tanggal || hariIni() }, ampu || {}), ['presensi', 'dashboard']);
        if (!res.success) throw new Error(res.message);
        UI.toast(res.dup ? 'Sudah tercatat' : 'Tersimpan', res.message, res.dup ? 'warn' : ''); if (selesai) selesai();
      } }] });
  },

  /* ---------- Presensi Kelas (guru): isi status seluruh siswa satu sesi */
  kelas(el) {
    const ampu = (S.profil.ampu || []).map((a) => S.M.ampu[a]).filter(Boolean);
    const hari = namaHariIni(), jj = (S.boot.jampel || []).map((j) => [j.jam_ke, 'Jam ke-' + j.jam_ke + ' (' + j.mulai + '–' + j.selesai + ')']);
    const kini = (S.boot.jampel || []).find((j) => jamKini() >= j.mulai && jamKini() < j.selesai);
    el.innerHTML = '<section class="kartu" style="margin-bottom:20px"><div class="form-grid" style="grid-template-columns:2fr 1fr auto;align-items:end"><div class="field"><label>Kelas · Mata pelajaran</label><select class="inp" id="kAmpu">' + UI.opsiAmpu(ampu, this.kAmpu) + '</select></div><div class="field"><label>Jam ke-</label><select class="inp" id="kJam">' + UI.opsi(jj, this.kJam || (kini ? kini.jam_ke : 1)) + '</select></div><button class="btn btn-garis" id="kMuat">' + ic('refresh') + 'Muat</button></div></section>' +
      '<section class="kartu tabel"><div class="kartu-h"><div><h2 id="kJudul">Daftar Hadir</h2><p>Hari ini, ' + hari + '. Status gerbang membantu menandai siswa yang tidak masuk sekolah.</p></div><div class="baris-aksi"><button class="btn btn-garis btn-kecil" id="kSemua">' + ic('done_all') + 'Tandai sisanya Hadir</button><button class="btn btn-utama btn-kecil" id="kSimpan">' + ic('save') + 'Simpan</button></div></div><div id="kTbl">' + UI.sk(6) + '</div></section>';
    if (window.innerWidth <= 900) $('.form-grid', el).style.gridTemplateColumns = '1fr';
    let rows = [];
    const gambar = () => {
      $('#kTbl').innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>No</th><th>Nama Siswa</th><th class="sembunyi-hp">Gerbang</th><th>Status</th></tr></thead><tbody>' + rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td class="nama"><b>' + esc(r.nama) + '</b><small>' + esc(r.nisn || r.nis) + (r.waktu ? ' · ' + esc(r.waktu.slice(0, 5)) : '') + '</small></td><td class="sembunyi-hp">' + (r.gerbang ? UI.status(r.gerbang) : '<span class="chip abu">Belum masuk</span>') + '</td><td><div class="pills" style="padding:4px">' + ['H', 'S', 'I', 'A'].map((s) => '<button data-i="' + i + '" data-s="' + s + '" class="' + (r.status === s ? 'aktif' : '') + '" style="height:34px;padding:0 14px">' + s + '</button>').join('') + '</div></td></tr>').join('') + '</tbody></table></div>';
      $$('#kTbl [data-s]').forEach((b) => b.onclick = () => { rows[b.dataset.i].status = b.dataset.s; rows[b.dataset.i].ubah = true; gambar(); });
    };
    const muat = () => {
      this.kAmpu = $('#kAmpu').value; this.kJam = $('#kJam').value;
      if (!this.kAmpu) { $('#kTbl').innerHTML = UI.kosong('Anda belum memiliki pembagian mengajar.'); return; }
      $('#kJudul').textContent = 'Daftar Hadir — ' + $('#kAmpu').selectedOptions[0].textContent;
      API.swr('presensi.sesi', { id_ampu: this.kAmpu, jam_ke: this.kJam }, (d) => { rows = d.rows.map((r) => Object.assign({}, r)); gambar(); }, { ttl: 0, simpan: false }).catch(UI.galat);
    };
    $('#kMuat').onclick = muat; $('#kAmpu').onchange = muat; $('#kJam').onchange = muat;
    $('#kSemua').onclick = () => { rows.forEach((r) => { if (!r.status) { r.status = r.gerbang && r.gerbang !== 'H' ? r.gerbang : 'H'; r.ubah = true; } }); gambar(); };
    $('#kSimpan').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      const entries = rows.filter((r) => r.ubah && r.status).map((r) => ({ id_siswa: r.id_siswa, status: r.status }));
      if (!entries.length) return UI.toast('Tidak ada perubahan', '');
      const r = await API.tulis('presensi.bulk', { id_ampu: this.kAmpu, jam_ke: this.kJam, entries }, ['presensi']);
      if (!r.success) throw new Error(r.message); UI.toast('Presensi kelas tersimpan', r.message); muat();
    });
    muat();
  },

  /* ---------- Rekap: per siswa, periode, jenis; riwayat detail; peringatan Alpa */
  rekap(el) {
    const siswa = S.profil.role === 'siswa', ta = S.M.ta;
    const bulanOpsi = [['', 'Semester ' + (ta.semester || '') + ' ' + (ta.tahun || '')]];
    const now = new Date(hariIni() + 'T12:00:00');
    for (let i = 0; i < 7; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); bulanOpsi.push([d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), BULAN[d.getMonth()] + ' ' + d.getFullYear()]); }
    const kelasFilter = peran('superadmin', 'admin', 'kepsek') ? null : (k) => (S.profil.kelasWali || []).concat(S.profil.kelasAmpu || []).includes(k.id_kelas);
    el.innerHTML = (siswa ? '' : '<section class="kartu filter" style="margin-bottom:20px;grid-template-columns:repeat(4,minmax(0,1fr))"><div class="field"><label>Periode</label><select class="inp" id="rBln">' + UI.opsi(bulanOpsi, this.rBln || '') + '</select></div><div class="field"><label>Kelas</label><select class="inp" id="rKelas">' + UI.opsiKelas(this.rKelas || '', kelasFilter ? null : 'Semua kelas', kelasFilter) + '</select></div><div class="field"><label>Jenis</label><select class="inp" id="rJenis">' + UI.opsi([['Masuk', 'Presensi harian (gerbang)'], ['Mapel', 'Presensi mata pelajaran']], this.rJenis || 'Masuk') + '</select></div><div class="field"><label>Cari</label><input class="inp" id="rQ" placeholder="Nama / NIS"></div></section>') +
      '<div class="grid g4 stat-grid" id="rRing" style="margin-bottom:20px"></div><section class="kartu tabel"><div class="kartu-h"><div><h2>' + (siswa ? 'Riwayat Presensi Saya' : 'Rekap Presensi Siswa') + '</h2><p id="rSub">Alpa = Alpa tercatat + hari sekolah tanpa presensi masuk. Klik baris untuk riwayat.</p></div>' + UI.tombolUnduh('rU') + '</div><div id="rTbl">' + UI.sk(8) + '</div></section>';
    if (window.innerWidth <= 900 && $('.filter', el)) $('.filter', el).style.gridTemplateColumns = '1fr';
    if (siswa) return this.rekapSiswa(el);
    const t = UI.tabel($('#rTbl'), { satuan: 'siswa', perHal: 20, urut: 'kelas', cari: (r) => r.nama + ' ' + r.nis + ' ' + r.nisn, kelasBaris: (r) => r.peringatan ? 'baris-peringatan' : '',
      kolom: [{ k: 'nama', label: 'Nama Siswa', render: (r) => '<a href="#" data-aksi="riwayat" class="nama"><b>' + esc(r.nama) + '</b></a><small class="muted">' + esc(r.nis) + '</small>' }, { k: 'kelas', label: 'Kelas', cls: 'sembunyi-hp', render: (r) => '<span class="chip putih">' + esc(r.kelas) + '</span>' },
        { k: 'H', label: 'Hadir', cls: 'c num teal tebal' }, { k: 'S', label: 'Sakit', cls: 'c num' }, { k: 'I', label: 'Izin', cls: 'c num' }, { k: 'A', label: 'Alpa', cls: 'c num', render: (r) => '<span class="' + (r.A ? 'pink tebal' : '') + '">' + r.A + '</span>' },
        { k: 'telat', label: 'Telat', cls: 'c num sembunyi-hp' }, { k: 'persen', label: 'Hadir %', cls: 'c num', render: (r) => '<span class="chip ' + (r.persen >= 90 ? 'cyan' : r.persen >= 75 ? 'oranye' : 'pink') + '">' + angka(r.persen) + '%</span>' },
        { label: '', cls: 'r', sort: false, render: (r) => r.peringatan ? '<button class="btn btn-hapus btn-kecil" data-aksi="sp" title="Surat peringatan">' + ic('mail') + 'SP</button>' : '' }],
      aksi: (a, r) => a === 'sp' ? this.suratPeringatan(r) : this.riwayat(r) });
    const muat = () => {
      this.rBln = $('#rBln').value; this.rKelas = $('#rKelas').value; this.rJenis = $('#rJenis').value;
      const q = { id_kelas: this.rKelas, jenis: this.rJenis };
      if (this.rBln) { const [y, m] = this.rBln.split('-').map(Number); q.dari = this.rBln + '-01'; q.sampai = this.rBln + '-' + ('0' + new Date(y, m, 0).getDate()).slice(-2); }
      API.swr('presensi.rekap', q, (d) => {
        t.set(d.rows);
        const s = d.rows.reduce((a, r) => { a.H += r.H; a.S += r.S; a.I += r.I; a.A += r.A; a.ef += r.efektif; a.sp += r.peringatan ? 1 : 0; return a; }, { H: 0, S: 0, I: 0, A: 0, ef: 0, sp: 0 });
        $('#rRing').innerHTML = HAL.dashboard.kecil('teal', 'how_to_reg', 'Rata-rata hadir', angka(s.ef ? s.H / s.ef * 100 : 0) + '%') + HAL.dashboard.kecil('ungu', 'medical_services', 'Sakit / Izin', s.S + s.I) + HAL.dashboard.kecil('pink', 'person_off', 'Total Alpa', s.A) + HAL.dashboard.kecil('oranye', 'warning', 'Melewati batas (' + d.batas + ')', s.sp);
      }, { ttl: 60 }).catch(UI.galat);
    };
    ['rBln', 'rKelas', 'rJenis'].forEach((id) => $('#' + id).onchange = muat);
    $('#rQ').oninput = debounce((e) => t.cari(e.target.value), 120);
    const hd = ['NIS', 'NISN', 'Nama', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Terlambat', 'Hari Efektif', 'Hadir %'];
    const baris = () => t.data().map((r) => [r.nis, r.nisn, r.nama, r.kelas, r.H, r.S, r.I, r.A, r.telat, r.efektif, r.persen]);
    const judul = () => 'Rekap Presensi ' + ($('#rBln').selectedOptions[0] || {}).textContent;
    $('#rUX').onclick = () => eksporXlsx(judul(), hd, baris(), judul() + ($('#rKelas').value ? ' · ' + namaKelas($('#rKelas').value) : ''));
    $('#rUP').onclick = () => UI.pdfTabel(judul(), hd, baris(), $('#rKelas').value ? 'Kelas ' + namaKelas($('#rKelas').value) : 'Semua kelas');
    muat();
  },
  rekapSiswa(el) {
    API.swr('presensi.riwayat', {}, (d) => {
      const rk = { H: 0, S: 0, I: 0, A: 0, telat: 0 }; d.rows.forEach((r) => { if (r.jenis === 'Masuk') { rk[r.status]++; if (r.keterlambatan === 'Terlambat') rk.telat++; } });
      $('#rRing').innerHTML = HAL.dashboard.kecil('teal', 'how_to_reg', 'Hadir', rk.H) + HAL.dashboard.kecil('ungu', 'medical_services', 'Sakit / Izin', rk.S + rk.I) + HAL.dashboard.kecil('pink', 'person_off', 'Alpa tercatat', rk.A) + HAL.dashboard.kecil('oranye', 'schedule', 'Terlambat', rk.telat);
      const t = UI.tabel($('#rTbl'), { satuan: 'catatan', perHal: 15, kolom: [{ k: 'tanggal', label: 'Tanggal', render: (r) => '<b>' + tglPendek(r.tanggal) + '</b>' }, { k: 'jenis', label: 'Jenis', render: (r) => esc(r.jenis) + (r.mapel ? '<br><small class="muted">' + esc(r.mapel) + '</small>' : '') }, { k: 'waktu', label: 'Waktu', cls: 'num', render: (r) => esc((r.waktu || '--:--').slice(0, 5)) + ' WIT' }, { label: 'Status', render: (r) => UI.status(r.status, r.keterlambatan) }] });
      t.set(d.rows);
      $('#rUX').onclick = () => eksporXlsx('Riwayat Presensi ' + d.siswa, ['Tanggal', 'Jenis', 'Mapel', 'Waktu', 'Status', 'Keterangan'], d.rows.map((r) => [r.tanggal, r.jenis, r.mapel, r.waktu, r.status, r.keterlambatan || r.ket]));
      $('#rUP').onclick = () => UI.pdfTabel('Riwayat Presensi ' + d.siswa, ['Tanggal', 'Jenis', 'Waktu', 'Status', 'Keterangan'], d.rows.map((r) => [tglPendek(r.tanggal), r.jenis + (r.mapel ? ' · ' + r.mapel : ''), r.waktu, r.status, r.keterlambatan || r.ket]), d.kelas);
    }, { ttl: 60 }).catch((e) => { $('#rTbl').innerHTML = UI.kosong(e.message); });
  },
  riwayat(r) {
    const m = UI.modal({ judul: 'Detail Riwayat Presensi Siswa', sub: 'Periode: semester aktif', isi: '<div class="kartu rapat" style="background:#E5FBF5;display:flex;justify-content:space-between;align-items:center;gap:12px"><div><b style="font-size:18px">' + esc(r.nama) + '</b><div class="muted">NIS: ' + esc(r.nis) + ' · Kelas ' + esc(r.kelas) + '</div></div>' + (r.peringatan ? '<span class="chip pink">Perhatian</span>' : '<span class="chip cyan">Baik</span>') + '</div>' +
      '<div class="sebaran" style="grid-template-columns:repeat(5,1fr);margin:16px 0"><div><span class="label">Hadir</span><b class="teal">' + r.H + '</b></div><div><span class="label">Sakit</span><b>' + r.S + '</b></div><div><span class="label">Izin</span><b>' + r.I + '</b></div><div><span class="label">Alpa</span><b class="pink">' + r.A + '</b></div><div><span class="label">Hadir %</span><b class="' + (r.persen < 85 ? 'pink' : 'teal') + '">' + angka(r.persen, 0) + '%</b></div></div><div id="rwIsi">' + UI.sk(5) + '</div>',
      tombol: [{ teks: 'Tutup' }, { teks: 'Unduh Riwayat PDF', kelas: 'btn-utama', ikon: 'download', aksi: () => { const d = m.data; if (d) UI.pdfTabel('Riwayat Presensi ' + r.nama, ['Tanggal', 'Jenis', 'Waktu', 'Status', 'Keterangan'], d.rows.map((x) => [tglPendek(x.tanggal), x.jenis + (x.mapel ? ' · ' + x.mapel : ''), x.waktu, x.status, x.keterlambatan || x.ket]), r.kelas + ' · NIS ' + r.nis); return false; } }] });
    API.swr('presensi.riwayat', { id_siswa: r.id_siswa }, (d) => {
      m.data = d; const el = $('#rwIsi', m.el); if (!el) return;
      el.innerHTML = d.rows.length ? '<div class="daftar-scan" style="max-height:340px;overflow:auto">' + d.rows.slice(0, 120).map((x) => '<div><div class="info"><b>' + tglPendek(x.tanggal) + ' · ' + esc(x.jenis) + '</b><small class="muted">' + esc((x.waktu || '--:--').slice(0, 5)) + ' WIT · ' + esc(x.keterlambatan || x.ket || x.mapel || '') + '</small></div>' + UI.status(x.status) + '</div>').join('') + '</div>' : UI.kosong('Belum ada catatan');
    }, { ttl: 30 }).catch((e) => { $('#rwIsi', m.el).innerHTML = UI.kosong(e.message); });
  },
  suratPeringatan(r) {
    const st = S.boot.setting, x = S.M.siswa[r.id_siswa] || {}, k = S.M.kelas[r.id_kelas] || {}, w = S.M.guru[k.id_wali_kelas] || {};
    const kop = String(st.KOP_ATAS || '').split('|');
    UI.cetak('<div class="hal-a4 surat"><div class="kop">' + (st.LOGO_URL ? '<img src="' + esc(st.LOGO_URL) + '" class="kop-logo" alt="">' : '<div class="kop-logo"></div>') + '<div class="kop-teks">' + kop.map((b) => '<div>' + esc(b) + '</div>').join('') + '<b>' + esc(st.SEKOLAH_NAMA) + '</b><small>' + esc(st.SEKOLAH_ALAMAT) + '</small></div></div>' +
      '<h3 class="judul-dok">SURAT PEMBERITAHUAN KETIDAKHADIRAN</h3><p>Kepada Yth.<br>Orang Tua/Wali dari <b>' + esc(r.nama) + '</b><br>di tempat</p><p>Dengan hormat, kami sampaikan bahwa putra/putri Bapak/Ibu:</p><table class="identitas"><tr><td>Nama</td><td>: ' + esc(r.nama) + '</td></tr><tr><td>NIS / NISN</td><td>: ' + esc(r.nis + ' / ' + r.nisn) + '</td></tr><tr><td>Kelas</td><td>: ' + esc(r.kelas) + '</td></tr></table>' +
      '<p>tercatat tidak hadir tanpa keterangan (Alpa) sebanyak <b>' + r.A + ' hari</b> pada semester ini, melewati batas ' + esc(set('BATAS_ALPA')) + ' hari yang ditetapkan sekolah (Sakit: ' + r.S + ', Izin: ' + r.I + ').</p><p>Kami mengharapkan kehadiran Bapak/Ibu di sekolah untuk berdiskusi bersama wali kelas guna pembinaan ananda. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</p>' +
      '<div class="ttd-baris dua"><div></div><div>' + esc(st.SEKOLAH_KOTA) + ', ' + tglPanjang(hariIni()) + '<br>Wali Kelas<div class="ruang-ttd"></div><b><u>' + esc(w.nama_guru || '……………………') + '</u></b><br>NIP. ' + esc(w.nip || '-') + '</div></div></div>');
  },

  /* ---------- Galeri foto presensi (terbatas) */
  foto(el) {
    this.fHal = 1;
    el.innerHTML = '<section class="kartu peringatan-privasi" style="margin-bottom:20px"><div class="ikon">' + ic('shield_lock') + '</div><div><b>Foto presensi bersifat rahasia.</b> Akses terbatas hanya untuk Admin, Superadmin, dan Kepala Sekolah. Setiap pembukaan foto tercatat di audit log.</div></section>' +
      '<section class="kartu filter" style="margin-bottom:20px;grid-template-columns:repeat(4,minmax(0,1fr))"><div class="field"><label>Tanggal Presensi</label><input type="date" class="inp" id="fTgl" value="' + (this.fTgl || hariIni()) + '" max="' + hariIni() + '"></div><div class="field"><label>Pilih Kelas</label><select class="inp" id="fKelas">' + UI.opsiKelas('', 'Semua Kelas') + '</select></div><div class="field"><label>Jenis Presensi</label><select class="inp" id="fJenis">' + UI.opsi(['Masuk', 'Pulang'], '', 'Semua Jenis') + '</select></div><div class="field"><label>Cari Siswa</label><div class="inp-ikon">' + ic('search') + '<input class="inp" id="fQ" placeholder="Nama atau NISN siswa…"></div></div></section>' +
      '<div class="galeri" id="fGrid"></div><div class="kaki-tabel" style="border:0;padding:22px 0"><span class="muted" id="fInfo"></span><div class="halaman" id="fHal"></div></div>';
    if (window.innerWidth <= 900) $('.filter', el).style.gridTemplateColumns = '1fr 1fr';
    const muat = () => {
      this.fTgl = $('#fTgl').value;
      $('#fGrid').innerHTML = '<div class="kartu foto-kartu sk" style="height:300px"></div>'.repeat(4);
      const q = { tanggal: this.fTgl, id_kelas: $('#fKelas').value, jenis: $('#fJenis').value, q: $('#fQ').value, hal: this.fHal, per: 8 };
      API.swr('foto.list', q, async (d) => {
        $('#fGrid').innerHTML = d.rows.length ? d.rows.map((r) => '<article class="kartu foto-kartu"><div class="gambar" data-fp="' + esc(r.foto) + '">' + ic('photo_camera') + '<span class="chip ' + (r.jenis === 'Masuk' ? '' : 'ungu') + '" style="' + (r.jenis === 'Masuk' ? 'background:var(--teal);color:#fff' : 'background:#7C5CE0;color:#fff') + '">' + esc(r.jenis) + '</span></div><b title="' + esc(r.nama) + '">' + esc(r.nama) + '</b><div class="meta">' + esc(r.kelas) + ' · NISN ' + esc(r.nisn) + '</div><div class="bawah"><span>' + tglPendek(this.fTgl) + ' · ' + esc(r.waktu.slice(0, 5)) + ' WIT</span>' + UI.telat(r.keterlambatan) + '</div></article>').join('') : '<div style="grid-column:1/-1">' + UI.kosong('Tidak ada foto presensi pada tanggal ini', 'no_photography') + '</div>';
        const maks = Math.max(1, Math.ceil(d.total / d.per));
        $('#fInfo').innerHTML = d.total ? 'Menampilkan ' + ((d.hal - 1) * d.per + 1) + '–' + Math.min(d.hal * d.per, d.total) + ' dari ' + d.total + ' foto' : '';
        $('#fHal').innerHTML = maks > 1 ? halamanHtml(d.hal, maks) : '';
        $$('#fHal button').forEach((b) => b.onclick = () => { this.fHal = Number(b.dataset.h); muat(); });
        const ids = d.rows.map((r) => r.foto);
        if (ids.length) { const f = await API.baca('foto.get', { ids }); if (f.success) $$('#fGrid [data-fp]').forEach((g) => { const u = f.data[g.dataset.fp]; if (u) { const im = new Image(); im.alt = 'Foto presensi'; im.src = u; im.onclick = () => UI.modal({ judul: 'Foto Presensi', isi: '<img src="' + u + '" style="width:100%;border-radius:16px">' }); im.style.cursor = 'zoom-in'; g.prepend(im); $('.ms', g) && $('.ms', g).remove(); } }); }
      }, { ttl: 30, simpan: false }).catch((e) => { $('#fGrid').innerHTML = UI.kosong(e.message); });
    };
    ['fTgl', 'fKelas', 'fJenis'].forEach((id) => $('#' + id).onchange = () => { this.fHal = 1; muat(); });
    $('#fQ').oninput = debounce(() => { this.fHal = 1; muat(); }, 350);
    muat();
  }
};

/* ======================= SCAN PRESENSI ======================= */
HAL.scan = {
  render(v) {
    const gerbang = peran('superadmin', 'piket'), mapel = (S.profil.ampu || []).length > 0;
    const jenisList = (gerbang ? ['Masuk', 'Pulang'] : []).concat(mapel ? ['Mapel'] : []);
    if (!jenisList.length) { v.innerHTML = UI.kosong('Anda tidak memiliki sesi presensi.'); return; }
    if (!jenisList.includes(this.jenis)) this.jenis = jenisList.includes(jamKini() >= set('JAM_PULANG') ? 'Pulang' : 'Masuk') ? (jamKini() >= set('JAM_PULANG') ? 'Pulang' : 'Masuk') : jenisList[0];
    this.sumber = this.sumber || LS.get('scanSumber', window.innerWidth <= 900 ? 'kamera' : 'usb');
    App.kepala({ sapa: '', judul: 'Scan Presensi', sub: (gerbang ? 'Gerbang Utama' : 'Presensi Kelas') + ' • ' + (set('SEKOLAH_SINGKAT') || 'SMKN 4 SBT'), aksi: '<span class="status-piket" id="scOnline"><i class="dot"></i>' + (gerbang ? 'Piket Aktif' : 'Guru Aktif') + '</span>' });
    const ampu = (S.profil.ampu || []).map((a) => S.M.ampu[a]).filter(Boolean);
    const kini = (S.boot.jampel || []).find((j) => jamKini() >= j.mulai && jamKini() < j.selesai);
    const jadwalKini = kini && (S.boot.ampu || []).length ? null : null;
    v.innerHTML = '<div class="scan-wrap lebar"><div class="grid" style="gap:18px">' +
      '<div class="pills penuh" id="scJenis">' + jenisList.map((j) => '<button data-j="' + j + '">' + j + '</button>').join('') + '</div>' +
      '<section class="kartu" id="scMapel" hidden><div class="form-grid"><div class="field"><label>Kelas · Mapel</label><select class="inp" id="scAmpu">' + UI.opsiAmpu(ampu, this.ampu) + '</select></div><div class="field"><label>Jam ke-</label><select class="inp" id="scJam">' + UI.opsi((S.boot.jampel || []).map((j) => [j.jam_ke, 'Jam ke-' + j.jam_ke + ' (' + j.mulai + ')']), this.jam || (kini ? kini.jam_ke : 1)) + '</select></div></div></section>' +
      '<section class="kartu"><div class="kartu-h"><h2 id="scJudulKam">Pemindai Kamera</h2><select class="inp kecil" id="scSumber" style="width:auto">' + UI.opsi([['kamera', 'Kamera (QR / Barcode)'], ['usb', 'Scanner USB / RFID'], ['nfc', 'NFC HP Android']].filter((o) => o[0] !== 'nfc' || 'NDEFReader' in window), this.sumber) + '</select></div>' +
      '<div class="kamera" id="scKam"><div class="tengah" id="scKamInfo">' + ic('qr_code_2') + '<span>Kamera belum aktif</span><button class="btn btn-putih btn-kecil" id="scKamOn">' + ic('videocam') + 'Aktifkan kamera</button></div></div>' +
      '<div class="field" style="margin-top:18px"><label>Fokus scanner USB / RFID</label><div class="inp-ikon">' + ic('contactless', 'teal') + '<input class="inp scan-input" id="scInput" placeholder="Siap menerima input kartu RFID / Barcode" autocomplete="off" inputmode="none"></div></div>' +
      '<div class="baris-aksi" style="margin-top:12px;justify-content:space-between"><label class="cek kecil"><input type="checkbox" id="scFoto" ' + (this.fotoAktif !== false ? 'checked' : '') + '> Foto otomatis (Masuk/Pulang)</label><select class="inp kecil" id="scCam" style="width:auto;max-width:220px" hidden></select></div></section></div>' +
      '<div class="grid" style="gap:18px;align-content:start"><div id="scHasil"></div><section class="kartu"><div class="kartu-h"><h2>Scan Terbaru</h2><span class="teal" id="scRing">Hari ini</span></div><div class="daftar-scan" id="scList">' + UI.sk(3) + '</div></section>' +
      '<button class="btn btn-utama btn-lebar" id="scManual">' + ic('keyboard') + 'Input Manual</button><p class="antre-info c" id="scAntre"></p></div></div>';
    this.sesi = {}; this.terakhir = {};
    $$('#scJenis button').forEach((b) => b.onclick = () => { this.jenis = b.dataset.j; this.atur(); });
    $('#scSumber').onchange = (e) => { this.sumber = e.target.value; LS.set('scanSumber', this.sumber); this.mulaiSumber(); };
    $('#scAmpu').onchange = () => { this.ampu = $('#scAmpu').value; this.muatTerbaru(); };
    $('#scJam').onchange = () => { this.jam = $('#scJam').value; this.muatTerbaru(); };
    $('#scFoto').onchange = (e) => { this.fotoAktif = e.target.checked; };
    $('#scKamOn').onclick = () => this.mulaiKamera();
    $('#scManual').onclick = () => this.manual();
    const inp = $('#scInput');
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const k = inp.value.trim(); inp.value = ''; if (k) this.scan(k, this.metodeDari(k)); } };
    /* tangkap input scanner keyboard-wedge walau fokus di luar kolom */
    let buf = '', tLast = 0;
    this.keyListener = (e) => {
      if (e.target.matches('input,textarea,select') && e.target !== inp) return;
      const t = performance.now();
      if (e.key === 'Enter') { if (buf.length >= 4 && e.target !== inp) { this.scan(buf, this.metodeDari(buf)); e.preventDefault(); } buf = ''; return; }
      if (e.key.length === 1) { buf = t - tLast > 60 ? e.key : buf + e.key; tLast = t; }
    };
    document.addEventListener('keydown', this.keyListener);
    this.online = () => { const el = $('#scOnline'); if (el) el.classList.toggle('off', !navigator.onLine), el.lastChild.textContent = navigator.onLine ? (gerbang ? 'Piket Aktif' : 'Guru Aktif') : 'Luring — antre'; };
    window.addEventListener('online', this.online); window.addEventListener('offline', this.online); this.online();
    this.atur();
    this.mulaiSumber();
    this.infoAntre();
  },
  tinggalkan() {
    this.hentikanKamera(); document.removeEventListener('keydown', this.keyListener);
    window.removeEventListener('online', this.online); window.removeEventListener('offline', this.online);
    if (this.nfcAbort) this.nfcAbort.abort();
  },
  atur() {
    $$('#scJenis button').forEach((b) => b.classList.toggle('aktif', b.dataset.j === this.jenis));
    $('#scMapel').hidden = this.jenis !== 'Mapel';
    $('#scFoto').closest('label').hidden = this.jenis === 'Mapel';
    this.muatTerbaru();
    if (this.sumber !== 'kamera' && this.jenis !== 'Mapel' && this.fotoAktif !== false) this.mulaiKamera(true); else if (this.sumber !== 'kamera') this.hentikanKamera();
    setTimeout(() => { const i = $('#scInput'); if (i && window.innerWidth > 900) i.focus(); }, 50);
  },
  metodeDari(k) { if (this.sumber === 'nfc') return 'RFID-NFC'; const x = cariSiswaKode(k); return x && x.uid_rfid_nfc && normUid(x.uid_rfid_nfc) === normUid(k) && String(x.nisn) !== k && String(x.nis) !== k ? 'RFID-NFC' : 'Barcode'; },
  sesiKey() { return this.jenis === 'Mapel' ? { jenis: 'Mapel', id_ampu: $('#scAmpu').value, jam_ke: $('#scJam').value } : { jenis: this.jenis }; },
  mulaiSumber() {
    $('#scJudulKam').textContent = { kamera: 'Pemindai Kamera', usb: 'Scanner USB / RFID', nfc: 'NFC Android' }[this.sumber];
    if (this.nfcAbort) { this.nfcAbort.abort(); this.nfcAbort = null; }
    if (this.sumber === 'kamera') this.mulaiKamera();
    else { this.hentikanKamera(); if (this.jenis !== 'Mapel' && this.fotoAktif !== false) this.mulaiKamera(true); }
    if (this.sumber === 'nfc') this.mulaiNfc();
  },
  async mulaiNfc() {
    try {
      const r = new NDEFReader(); this.nfcAbort = new AbortController();
      await r.scan({ signal: this.nfcAbort.signal });
      r.onreading = (e) => this.scan(String(e.serialNumber || '').replace(/:/g, ''), 'RFID-NFC');
      UI.toast('NFC aktif', 'Tempelkan kartu ke bagian belakang HP.');
    } catch (e) { UI.toast('NFC tidak dapat diaktifkan', e.message, 'err'); }
  },
  async mulaiKamera(hanyaFoto) {
    this.hentikanKamera();
    const kam = $('#scKam'); if (!kam) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#scKamInfo').innerHTML = ic('no_photography') + '<span>Kamera memerlukan HTTPS dan izin browser.</span>'; return; }
    try {
      const idCam = LS.get('cam_' + (hanyaFoto ? 'foto' : 'scan'));
      this.stream = await navigator.mediaDevices.getUserMedia({ video: idCam ? { deviceId: { exact: idCam }, width: { ideal: 1280 } } : { facingMode: hanyaFoto ? 'user' : 'environment', width: { ideal: 1280 } }, audio: false });
    } catch (e) { $('#scKamInfo') && ($('#scKamInfo').innerHTML = ic('no_photography') + '<span>Izin kamera ditolak / tidak tersedia.<br>' + esc(e.message) + '</span><button class="btn btn-putih btn-kecil" id="scKamOn2">Coba lagi</button>', $('#scKamOn2').onclick = () => this.mulaiKamera(hanyaFoto)); return; }
    kam.innerHTML = '<video playsinline muted autoplay></video>' + (hanyaFoto ? '<span class="petunjuk">' + ic('photo_camera') + ' Foto otomatis saat kartu discan</span>' : '<div class="bingkai"></div><div class="garis-scan"></div><span class="petunjuk">Arahkan kartu pelajar ke bingkai</span>');
    const vid = $('video', kam); vid.srcObject = this.stream; this.video = vid;
    try { await vid.play(); } catch (e) { }
    this.pilihanKamera(hanyaFoto);
    if (hanyaFoto) return;
    if ('BarcodeDetector' in window) {
      const fmt = await BarcodeDetector.getSupportedFormats().catch(() => []);
      const det = new BarcodeDetector({ formats: ['code_128', 'qr_code', 'code_39', 'ean_13'].filter((f) => !fmt.length || fmt.includes(f)) });
      const loop = async () => {
        if (!this.stream || !this.video) return;
        try { const r = await det.detect(this.video); if (r[0]) this.scan(r[0].rawValue, 'Barcode'); } catch (e) { }
        this.rafT = setTimeout(loop, 220);
      };
      loop();
    } else {
      try {
        await muatSkrip(LIB.qrscan);
        this.hentikanKamera(); kam.innerHTML = '<div id="scH5" style="width:100%"></div>';
        this.h5 = new Html5Qrcode('scH5', { formatsToSupport: [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.CODE_39] });
        await this.h5.start({ facingMode: 'environment' }, { fps: 8, qrbox: { width: 260, height: 160 } }, (t) => this.scan(t, 'Barcode'));
        this.video = $('#scH5 video');
      } catch (e) { UI.toast('Pemindai kamera tidak tersedia', 'Gunakan scanner USB atau input manual. ' + e.message, 'err'); }
    }
  },
  async pilihanKamera(hanyaFoto) {
    try {
      const dev = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      const sel = $('#scCam'); if (!sel || dev.length < 2) return;
      const aktif = this.stream.getVideoTracks()[0].getSettings().deviceId;
      sel.hidden = false; sel.innerHTML = dev.map((d, i) => '<option value="' + d.deviceId + '"' + (d.deviceId === aktif ? ' selected' : '') + '>' + esc(d.label || 'Kamera ' + (i + 1)) + '</option>').join('');
      sel.onchange = () => { LS.set('cam_' + (hanyaFoto ? 'foto' : 'scan'), sel.value); this.mulaiKamera(hanyaFoto); };
    } catch (e) { }
  },
  hentikanKamera() {
    clearTimeout(this.rafT);
    if (this.h5) { try { this.h5.stop(); } catch (e) { } this.h5 = null; }
    if (this.stream) { this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; }
    this.video = null;
    const kam = $('#scKam'); if (kam && !$('#scKamInfo', kam)) kam.innerHTML = '<div class="tengah" id="scKamInfo">' + ic('qr_code_2') + '<span>Kamera tidak aktif</span><button class="btn btn-putih btn-kecil" id="scKamOn">' + ic('videocam') + 'Aktifkan kamera</button></div>', $('#scKamOn').onclick = () => this.mulaiKamera(this.sumber !== 'kamera');
  },
  ambilFoto() { if (!this.video || this.jenis === 'Mapel' || this.fotoAktif === false || !this.video.videoWidth) return ''; return kompresGambar(this.video, 640, 290000); },

  /* ---------- inti scan: tampil instan (optimistis), kirim ke server, foto menyusul */
  async scan(kode, metode) {
    kode = String(kode || '').trim(); if (!kode) return;
    const now = Date.now(); if (this.terakhir[kode] && now - this.terakhir[kode] < 3500) return; this.terakhir[kode] = now;
    const sk = this.sesiKey();
    if (sk.jenis === 'Mapel' && !sk.id_ampu) return UI.toast('Pilih kelas & mapel', '', 'warn');
    const x = cariSiswaKode(kode), kunci = JSON.stringify(sk) + '|' + (x ? x.id_siswa : kode);
    const foto = this.ambilFoto(), waktu = new Date().toLocaleTimeString('en-GB', { timeZone: TZ });
    if (x && this.sesi[kunci]) { this.tampil({ jenis: 'dup', x, waktu: this.sesi[kunci] }); UI.beep('dup'); return; }
    if (x && x.status_kartu === 'hilang') { this.tampil({ jenis: 'err', x, pesan: 'Kartu berstatus HILANG' }); UI.beep(false); return; }
    if (x) { this.tampil({ jenis: 'ok', x, waktu: waktu.slice(0, 5), foto, menunggu: true }); UI.beep(true); this.sesi[kunci] = waktu.slice(0, 5); this.tambahList({ nama: x.nama_siswa, kelas: namaKelas(x.id_kelas), waktu: waktu.slice(0, 5), status: 'H', menunggu: true }); }
    const data = Object.assign({ kode, metode, tanggal: hariIni() }, sk);
    if (!navigator.onLine) { Antre.tambahScan(Object.assign(data, { luring: waktu, foto })); this.infoAntre(); return; }
    try {
      const r = await API.kirim('presensi.scan', data);
      if (!r.success) { if (x) delete this.sesi[kunci]; this.tampil({ jenis: 'err', x, pesan: r.message }); UI.beep(false); this.muatTerbaru(); return; }
      const d = r.data; this.sesi[JSON.stringify(sk) + '|' + d.id_siswa] = d.waktu.slice(0, 5);
      if (r.dup) { this.tampil({ jenis: 'dup', x: x || { nama_siswa: d.nama, id_kelas: '' }, waktu: d.waktu.slice(0, 5), kelas: d.kelas }); if (!x) UI.beep('dup'); }
      else {
        this.tampil({ jenis: 'ok', x: x || { nama_siswa: d.nama }, kelas: d.kelas, waktu: d.waktu.slice(0, 5), ket: d.keterlambatan, foto });
        if (!x) UI.beep(true);
        if (foto) API.kirim('presensi.foto', { id_presensi: d.id_presensi, data: foto, nama: d.nama, tanggal: data.tanggal }).then((f) => { if (!f.success) throw new Error(f.message); }).catch(() => Antre.tambahFoto({ id: d.id_presensi, data: foto, nama: d.nama, tanggal: data.tanggal }).then(() => this.infoAntre()));
      }
      this.muatTerbaru(true);
    } catch (e) {
      Antre.tambahScan(Object.assign(data, { luring: waktu, foto })); this.infoAntre();
      if (!x) { this.tampil({ jenis: 'err', pesan: 'Tersimpan luring: ' + e.message }); UI.beep(false); }
    }
  },
  tampil(o) {
    const el = $('#scHasil'); if (!el) return;
    const x = o.x || {}, kelas = o.kelas || namaKelas(x.id_kelas);
    const ikon = o.jenis === 'ok' ? 'check_circle' : o.jenis === 'dup' ? 'history' : 'close';
    const ket = o.jenis === 'ok' ? (o.ket ? UI.telat(o.ket) : (o.menunggu ? '<span class="chip cyan">' + (this.jenis === 'Mapel' ? 'Hadir' : 'Mengirim…') + '</span>' : '<span class="chip cyan">Tercatat</span>')) : o.jenis === 'dup' ? '<span class="chip oranye">Sudah tercatat pukul ' + esc(o.waktu) + '</span>' : '<span class="chip pink">' + esc(o.pesan || 'Gagal') + '</span>';
    el.innerHTML = '<div class="hasil-scan ' + (o.jenis === 'ok' ? '' : o.jenis) + '"><div class="foto"' + (x.foto_url && !o.foto ? ' data-foto="' + esc(x.foto_url) + '"' : '') + '>' + (o.foto ? '<img src="' + o.foto + '" alt="" style="width:100%;height:100%;object-fit:cover">' : ic(o.jenis === 'err' ? 'person_off' : 'person')) + '</div><div style="min-width:0"><b>' + esc(x.nama_siswa || 'Tidak dikenali') + '</b><div class="muted">' + esc(kelas) + (o.waktu ? ' • ' + esc(o.waktu) + ' WIT' : '') + ' · ' + esc(this.jenis) + '</div><div style="margin-top:6px">' + ket + '</div></div><div class="cek-bulat">' + ic(ikon) + '</div></div>';
    UI.muatFoto(el);
  },
  tambahList(r) { const l = $('#scList'); if (!l) return; if ($('.kosong', l) || $('.sk', l)) l.innerHTML = ''; l.insertAdjacentHTML('afterbegin', this.itemList(r)); while (l.children.length > 8) l.lastChild.remove(); },
  itemList(r) { return '<div><span class="foto-mini" style="width:52px;height:52px">' + esc(inisial(r.nama)) + '</span><div class="info"><b>' + esc(r.nama) + '</b><small class="muted">' + esc(r.kelas) + ' • ' + esc((r.waktu || '').slice(0, 5)) + ' WIT</small></div>' + (r.menunggu ? '<span class="muted kecil">mengirim…</span>' : r.keterlambatan === 'Terlambat' ? '<span class="pink tebal kecil">Terlambat</span>' : '<span class="teal tebal">' + ({ H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alpa' }[r.status] || r.status) + '</span>') + '</div>'; },
  muatTerbaru(segera) {
    const sk = this.sesiKey(); if (sk.jenis === 'Mapel' && !sk.id_ampu) return;
    clearTimeout(this._tb);
    this._tb = setTimeout(() => API.swr('presensi.terbaru', Object.assign({ limit: 8 }, sk), (d) => {
      const l = $('#scList'); if (!l) return;
      l.innerHTML = d.rows.length ? d.rows.map((r) => this.itemList(r)).join('') : UI.kosong('Belum ada scan sesi ini', 'qr_code_scanner');
      $('#scRing').textContent = 'Hari ini · ' + d.ringkas.total + ' tercatat' + (d.ringkas.telat ? ' · ' + d.ringkas.telat + ' terlambat' : '');
      d.rows.forEach((r) => { this.sesi[JSON.stringify(sk) + '|' + r.id_siswa] = (r.waktu || '').slice(0, 5); });
    }, { ttl: 0, simpan: false }).catch(() => { }), segera ? 600 : 0);
  },
  async infoAntre() { const a = (LS.get('antreScan') || []).length, f = (LS.get('antreFoto') || []).length; const el = $('#scAntre'); if (el) el.textContent = a || f ? (a ? a + ' presensi luring' : '') + (a && f ? ' · ' : '') + (f ? f + ' foto' : '') + ' menunggu dikirim otomatis' : ''; if (a || f) Antre.kirim(); },
  manual() {
    const sk = this.sesiKey();
    const m = UI.modal({ judul: 'Input Manual', sub: 'Untuk siswa yang lupa membawa kartu. Alasan wajib diisi.', isi: '<div class="field"><label>Cari siswa</label><div class="inp-ikon">' + ic('search') + '<input class="inp" id="mnQ" placeholder="Nama / NIS / NISN"></div></div><div class="daftar-siswa" id="mnL" style="margin-top:12px;max-height:340px;overflow:auto"></div>' });
    const daftar = Object.values(S.M.siswa).filter((x) => x.status === 'Aktif' && (sk.jenis !== 'Mapel' || x.id_kelas === (S.M.ampu[sk.id_ampu] || {}).id_kelas));
    const gambar = () => {
      const q = $('#mnQ', m.el).value.toLowerCase();
      $('#mnL', m.el).innerHTML = daftar.filter((x) => !q || (x.nama_siswa + ' ' + x.nis + ' ' + x.nisn).toLowerCase().includes(q)).slice(0, 30).map((x) => '<button data-id="' + x.id_siswa + '"><span><b>' + esc(x.nama_siswa) + '</b><small>' + esc(namaKelas(x.id_kelas)) + ' · ' + esc(x.nisn) + '</small></span>' + ic('chevron_right', 'teal') + '</button>').join('') || UI.kosong('Tidak ditemukan');
      $$('#mnL button', m.el).forEach((b) => b.onclick = () => { m.tutup(); HAL.presensi.manual({ id_siswa: b.dataset.id }, hariIni(), () => this.muatTerbaru(), sk.jenis, sk.jenis === 'Mapel' ? { id_ampu: sk.id_ampu, jam_ke: sk.jam_ke } : null); });
    };
    $('#mnQ', m.el).oninput = debounce(gambar, 80); gambar(); setTimeout(() => $('#mnQ', m.el).focus(), 50);
  }
};
