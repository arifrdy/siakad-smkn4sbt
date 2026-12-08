/* hal-dasar.js — Dashboard, Data Siswa (CRUD, import Excel, kartu & UID), Data Guru (guru, mapel, pembagian mengajar, kelas & wali),
   Jadwal Terpadu (grid mingguan + sumatif + deteksi bentrok), Profil. */
'use strict';

/* ======================= DASHBOARD ======================= */
HAL.dashboard = {
  prefetch() { API.prefetch('dashboard', {}, 30); },
  render(v) {
    const nama = String(S.profil.nama || '').replace(/^(drs?|dr|h|hj|ir)\.?\s+/i, '').split(/[\s,]/)[0];
    App.kepala({ sapa: 'Selamat datang kembali, ' + esc(nama) + ' ' + ic('waving_hand', 'isi teal') , judul: 'Dashboard' });
    const siswa = S.profil.role === 'siswa';
    v.innerHTML = '<div class="dash"><div class="kolom"><section class="kartu" id="dbJadwal">' + UI.sk(3) + '</section>' + (siswa ? '<section class="kartu" id="dbHariIni">' + UI.sk(4) + '</section>' : '<section class="kartu" id="dbPeringkat">' + UI.sk(6) + '</section>') + '</div>' +
      '<div class="kolom"><section class="kartu" id="dbStat">' + UI.sk(3) + '</section><div class="grid g2 stat-grid" id="dbKecil">' + '<div class="kartu stat sk" style="height:110px"></div>'.repeat(4) + '</div><section id="dbBanner"></section></div></div>';
    API.swr('dashboard', {}, (d) => this.isi(d), { ttl: 30 }).catch((e) => { v.innerHTML = UI.kosong(e.message, 'cloud_off'); });
  },
  isi(d) {
    const siswa = S.profil.role === 'siswa', j = d.jadwalBerikut;
    const kons = (id) => { const k = S.M.kelas[id] || {}; return (String(k.nama_kelas || '').split(' ')[1] || 'KLS').slice(0, 4); };
    $('#dbJadwal').innerHTML = '<div class="kartu-h"><h2>Jadwal Berikutnya</h2><a class="lihat" href="#/jadwal">Lihat kalender</a></div>' + (j ?
      '<div class="mapel-info">' + ic('menu_book') + '<span>' + esc(j.nama_mapel) + '</span><i class="sep"></i><span>' + esc((j.mulai || '') + (j.selesai ? ' - ' + j.selesai : '')) + ' WIT</span></div>' +
      '<div class="next"><div class="kiri"><b>' + esc(j.nama_kelas) + '</b><span>' + esc(j.nama_guru) + '</span></div><div class="badge-kotak tengah-ikon">' + esc(kons(j.id_kelas)) + '</div><div class="bulat-pink tengah-ikon">' + ic('schedule') + '</div><div class="badge-kotak ungu tengah-ikon">J' + esc(j.jam_ke) + '</div><div class="kanan"><b>' + esc(j.ruang || '-') + '</b><span>Jam ke-' + esc(j.jam_ke) + ' · ' + esc(d.hari) + '</span></div></div>'
      : UI.kosong('Tidak ada jadwal lagi hari ini (' + d.hari + ')', 'event_available'));
    if (siswa) {
      const p = (d.pribadi || {}).rekap || {}, tot = (p.H || 0) + (p.S || 0) + (p.I || 0) + (p.A || 0);
      $('#dbStat').innerHTML = '<div class="kartu-h"><h2>Statistik Presensi Semester</h2><a class="lihat" href="#/presensi">Lihat riwayat</a></div>' + UI.segPresensi({ H: p.H || 0, S: p.S || 0, I: p.I || 0, A: p.A || 0 }) +
        '<div class="seg-angka"><div><span class="label">Hari efektif</span><b>' + (p.efektif || tot) + '</b></div><div><span class="label">Hadir</span><b class="teal">' + (p.H || 0) + '</b></div><div><span class="label">Izin/Sakit</span><b>' + ((p.I || 0) + (p.S || 0)) + '</b></div><div><span class="label">Alpa</span><b class="pink">' + (p.A || 0) + '</b></div></div>';
      $('#dbKecil').innerHTML = this.kecil('ungu', 'how_to_reg', 'Kehadiran', angka(p.persen || 0) + '%') + this.kecil('pink', 'event_busy', 'Terlambat', p.telat || 0) + this.kecil('oranye', 'workspace_premium', 'Rata-rata nilai', angka(d.pribadi.rataNilai)) + this.kecil('teal', 'task_alt', 'Mapel dinilai', d.pribadi.jumlahMapel);
      $('#dbHariIni').innerHTML = '<div class="kartu-h"><h2>Jadwal Hari Ini</h2><span class="chip cyan">' + esc(d.hari) + '</span></div>' + (d.jadwalHariIni.length ? '<div class="daftar-scan">' + d.jadwalHariIni.map((x) => '<div><span class="lencana l1">' + x.jam_ke + '</span><div class="info"><b>' + esc(x.nama_mapel) + '</b><small class="muted">' + esc(x.mulai + '–' + x.selesai + ' · ' + x.nama_guru) + '</small></div><span class="chip putih">' + esc(x.ruang || '-') + '</span></div>').join('') + '</div>' : UI.kosong('Tidak ada pelajaran hari ini', 'weekend'));
    } else {
      const p = d.presensi;
      $('#dbStat').innerHTML = '<div class="kartu-h"><h2>Statistik Presensi</h2><a class="lihat" href="#/' + (App.boleh('laporan') ? 'laporan' : 'presensi') + '">Lihat semua statistik</a></div>' + UI.segPresensi(p) +
        '<div class="seg-angka"><div><span class="label">Jumlah</span><b>' + p.jumlah + '</b></div><div><span class="label">Hadir</span><b class="teal">' + p.H + '</b></div><div><span class="label">Izin/Sakit</span><b>' + (p.I + p.S) + '</b></div><div><span class="label">Alpa</span><b class="pink">' + p.A + '</b></div></div>' +
        (p.telat || p.belum ? '<p class="muted kecil" style="margin:16px 0 0">' + (p.telat ? p.telat + ' siswa terlambat · ' : '') + p.belum + ' belum presensi masuk</p>' : '');
      $('#dbKecil').innerHTML = this.kecil('ungu', 'how_to_reg', 'Kehadiran hari ini', angka(p.persen) + '%') + this.kecil('pink', 'groups', 'Siswa aktif', d.totalSiswa) + this.kecil('oranye', 'workspace_premium', 'Rata-rata nilai', angka(d.rataNilai)) + this.kecil('teal', 'task_alt', 'Guru sudah input CP', d.guruCp + '/' + d.guruTotal);
      const top = (d.peringkat || []).slice(0, 6);
      $('#dbPeringkat').innerHTML = '<div class="kartu-h"><h2>Peringkat Kelas</h2><button class="lihat" id="dbSemua">Lihat semua</button></div><div class="tbl-wrap">' + this.tabelPeringkat(top) + '</div>';
      $('#dbSemua').onclick = () => UI.modal({ judul: 'Peringkat Kelas', sub: 'Poin = 50% kehadiran + 50% rata-rata nilai − rata-rata Alpa per siswa', lebar: true, isi: '<div class="tbl-wrap">' + this.tabelPeringkat(d.peringkat) + '</div>' });
    }
    const b = d.pengingat || {};
    const tujuan = siswa ? 'nilai' : (App.boleh(b.link) ? b.link : 'jadwal');
    $('#dbBanner').innerHTML = '<div class="banner"><div style="position:relative;z-index:1"><span class="label">' + esc(b.label || 'JANGAN LUPA') + '</span><h3>' + esc(siswa ? 'Pantau nilai & rapor semester ini' : b.teks) + '</h3><a class="btn btn-putih" href="#/' + esc(tujuan) + '">' + esc(siswa ? 'Buka rapor saya' : b.tombol || 'Buka') + '</a></div><div class="ilus">' + ic(S.profil.role === 'piket' ? 'qr_code_scanner' : 'auto_stories') + '</div></div>';
    if (peran('piket')) $('#dbBanner .btn').setAttribute('href', '#/scan'), $('#dbBanner .btn').textContent = 'Mulai scan presensi', $('#dbBanner h3').textContent = 'Presensi gerbang: masuk ' + set('JAM_MASUK') + ' · pulang ' + set('JAM_PULANG') + ' WIT';
  },
  kecil(warna, ikon, label, nilai) { return '<div class="kartu stat"><div class="tile ' + warna + '">' + ic(ikon) + '</div><div style="min-width:0"><div class="label">' + esc(label) + '</div><div class="angka num">' + esc(nilai) + '</div></div></div>'; },
  tabelPeringkat(list) {
    return '<table class="tbl"><thead><tr><th>#</th><th>Kelas</th><th class="c">Hadir</th><th class="c">Rata-rata</th><th class="c sembunyi-hp">Pengurangan Alpa</th><th class="r">Poin</th></tr></thead><tbody>' +
      (list.length ? list.map((r, i) => '<tr class="' + (i < 3 ? 'top3' : '') + '"><td>' + (i + 1) + '</td><td class="nw"><span style="display:inline-flex;align-items:center;gap:12px"><span class="lencana l' + (i % 6) + '">' + esc(lencanaKelas(r.kelas)) + '</span><b style="font-weight:' + (i < 3 ? 600 : 500) + '">' + esc(r.kelas) + '</b></span></td><td class="c num">' + angka(r.hadir, 0) + '%</td><td class="c teal num">' + angka(r.rata) + '</td><td class="c num pink sembunyi-hp">' + (r.alpa ? '−' + angka(r.alpa) : '0') + '</td><td class="r num tebal">' + angka(r.poin, 0) + '</td></tr>').join('') : '<tr><td colspan="6">' + UI.kosong('Belum ada data') + '</td></tr>') + '</tbody></table>';
  }
};

/* ======================= DATA SISWA ======================= */
HAL.siswa = {
  render(v, prm) {
    const kelola = bisaPenuh();
    App.kepala({ sapa: 'Selamat datang, ' + esc(S.profil.nama), judul: 'Data Siswa', sub: 'Kelola data induk peserta didik, kelas, dan status akademik ' + (set('SEKOLAH_SINGKAT') || 'SMKN 4 SBT') + '.', peranTampil: false,
      aksi: kelola ? '<button class="btn btn-garis" id="sImp">' + ic('upload_file') + 'Import Excel</button><button class="btn btn-utama" id="sTambah">+ Tambah Siswa</button>' : '' });
    v.innerHTML = '<section class="kartu filter" style="margin-bottom:20px"><div class="inp-ikon">' + ic('search') + '<input class="inp" id="sQ" placeholder="Cari nama siswa, NIS, atau NISN…" value="' + esc(prm.q || '') + '"></div><select class="inp" id="sKelas">' + UI.opsiKelas(prm.kelas || '', 'Semua Kelas') + '</select><select class="inp" id="sStatus">' + UI.opsi(['Aktif', 'Lulus', 'Mutasi', 'Keluar'], 'Aktif', 'Semua Status') + '</select></section>' +
      '<section class="kartu tabel"><div class="kartu-h"><div><h2>Daftar Siswa</h2><p>Klik nama untuk melihat detail, riwayat presensi, dan kartu.</p></div><div class="baris-aksi"><button class="btn btn-ghost btn-kecil" id="sX">' + ic('table_view') + 'Excel</button><button class="btn btn-ghost btn-kecil" id="sP">' + ic('picture_as_pdf') + 'PDF</button></div></div><div id="sTbl"></div></section>';
    const t = UI.tabel($('#sTbl'), {
      satuan: 'siswa', urut: 'nama_siswa', kosong: 'Belum ada siswa. Tambah satu per satu atau import Excel.',
      cari: (r) => r.nama_siswa + ' ' + r.nis + ' ' + r.nisn,
      kolom: [
        { label: 'Foto Avatar', render: (r) => UI.fotoMini(r), sort: false, cls: 'sembunyi-hp' },
        { k: 'nis', label: 'NIS', cls: 'num w' }, { k: 'nisn', label: 'NISN', cls: 'num w sembunyi-hp' },
        { k: 'nama_siswa', label: 'Nama Siswa', render: (r) => '<a href="#" data-aksi="detail" class="nama"><b>' + esc(r.nama_siswa) + '</b></a><small class="hanya-hp muted">' + esc(r.nisn) + '</small>' },
        { k: 'kelas', label: 'Kelas', render: (r) => '<span class="chip putih">' + esc(namaKelas(r.id_kelas)) + '</span>' },
        { k: 'status', label: 'Status Kartu', render: (r) => { const c = { Aktif: 'cyan', Lulus: 'ungu', Mutasi: 'pink', Keluar: 'abu' }[r.status] || 'abu'; return '<span class="chip ' + c + '">' + esc(r.status || 'Aktif') + '</span>' + (r.status_kartu && r.status_kartu !== 'aktif' ? ' <span class="chip ' + (r.status_kartu === 'hilang' ? 'pink' : 'oranye') + '">Kartu ' + esc(r.status_kartu) + '</span>' : ''); } },
        { label: 'Aksi', cls: 'r w', sort: false, render: () => kelola ? '<button class="aksi-ikon" data-aksi="edit" title="Ubah">' + ic('edit') + '</button><button class="aksi-ikon merah" data-aksi="hapus" title="Hapus">' + ic('delete') + '</button>' : '<button class="aksi-ikon" data-aksi="detail" title="Detail">' + ic('visibility') + '</button>' }
      ],
      aksi: async (a, r) => {
        if (a === 'detail') return this.detail(r);
        if (a === 'edit') return this.form(r);
        if (a === 'hapus' && await UI.konfirm('Hapus siswa', 'Hapus ' + r.nama_siswa + '? Data presensi & nilai lama tetap tersimpan. Untuk siswa pindah/lulus sebaiknya ubah status saja.', 'Hapus', true)) {
          const res = await API.tulis('master.delete', { entitas: 'siswa', ids: [r.id_siswa] }, ['boot']); if (!res.success) return UI.galat(res.message);
          UI.toast('Dihapus', r.nama_siswa); await App.segarkanBoot(); this.muat(t);
        }
      }
    });
    t.siswaBaru = () => this.muat(t);
    this.t = t;
    for (const [id, k] of [['sKelas', 'id_kelas'], ['sStatus', 'status']]) { $('#' + id).onchange = (e) => t.saring(k, e.target.value); t.saring(k, $('#' + id).value); }
    $('#sQ').oninput = debounce((e) => t.cari(e.target.value), 120); t.cari($('#sQ').value);
    this.muat(t);
    if (kelola) { $('#sTambah').onclick = () => this.form(); $('#sImp').onclick = () => this.impor(); }
    const baris = () => t.data().map((r) => [r.nis, r.nisn, r.nama_siswa, r.jk, namaKelas(r.id_kelas), r.tempat_tgl_lahir, r.alamat, r.status, r.status_kartu]);
    const hd = ['NIS', 'NISN', 'Nama', 'JK', 'Kelas', 'TTL', 'Alamat', 'Status', 'Status Kartu'];
    $('#sX').onclick = () => eksporXlsx('Data Siswa ' + hariIni(), hd, baris(), 'Data Siswa ' + set('SEKOLAH_NAMA'));
    $('#sP').onclick = () => UI.pdfTabel('Data Siswa', hd, baris(), $('#sKelas').value ? 'Kelas ' + namaKelas($('#sKelas').value) : 'Semua kelas');
  },
  segarkanBoot() { if (this.t) this.muat(this.t); },
  muat(t) {
    let d = (S.boot.siswa || []).slice();
    if (!peran('superadmin', 'admin', 'kepsek', 'kurikulum', 'piket')) { const k = (S.profil.kelasWali || []).concat(S.profil.kelasAmpu || []); if (k.length) d = d.filter((x) => k.includes(x.id_kelas)); }
    t.set(d.map((x) => Object.assign({ kelas: namaKelas(x.id_kelas) }, x)));
  },
  detail(x) {
    const kelola = bisaPenuh();
    const m = UI.modal({ judul: x.nama_siswa, sub: namaKelas(x.id_kelas) + ' · NIS ' + x.nis + ' · NISN ' + x.nisn, lebar: true,
      isi: '<div class="grid" style="grid-template-columns:120px 1fr;gap:22px;align-items:start"><div><span class="foto-mini" data-foto="' + esc(x.foto_url || '') + '" style="border-radius:20px;width:120px;height:140px;font-size:30px">' + esc(inisial(x.nama_siswa)) + '</span></div><div class="form-grid">' +
        [['Jenis kelamin', x.jk === 'P' ? 'Perempuan' : 'Laki-laki'], ['Tempat, tgl lahir', x.tempat_tgl_lahir], ['Agama', x.agama], ['Alamat', x.alamat], ['Orang tua', x.nama_ortu], ['HP orang tua', x.hp_ortu], ['Status', x.status], ['Kode barcode', x.kode_barcode]]
          .map((f) => '<div><div class="label">' + f[0] + '</div><div style="margin-top:4px">' + esc(f[1] || '-') + '</div></div>').join('') + '</div></div>' +
        '<div class="kartu rapat" style="margin-top:20px;background:rgba(255,255,255,.6)"><div class="kartu-h"><h3>Kartu Pelajar</h3><span class="chip ' + (x.status_kartu === 'hilang' ? 'pink' : x.status_kartu === 'diganti' ? 'oranye' : 'cyan') + '">' + esc(x.status_kartu || 'aktif') + '</span></div><div style="max-width:320px">' + barcodeSvg(x.kode_barcode || x.nisn) + '</div>' +
        '<p class="muted kecil">UID RFID/NFC: <b class="num">' + esc(x.uid_rfid_nfc || 'belum terdaftar') + '</b></p>' + (kelola ? '<div class="form-grid" style="margin-top:10px"><div class="field"><label>Daftarkan UID (tempel / tap kartu di pembaca)</label><input class="inp kecil" id="dUid" value="' + esc(x.uid_rfid_nfc || '') + '" placeholder="Fokus di sini lalu tap kartu"></div><div class="field"><label>Status kartu</label><select class="inp kecil" id="dKartu">' + UI.opsi([['aktif', 'Aktif'], ['hilang', 'Hilang (blokir scan)'], ['diganti', 'Diganti (cetak ulang)']], x.status_kartu || 'aktif') + '</select></div></div>' : '') + '</div>' +
        '<div class="kartu-h" style="margin:22px 0 8px"><h3>Riwayat Presensi</h3><span class="muted kecil">Semester aktif</span></div><div id="dRiw">' + UI.sk(4) + '</div>',
      tombol: (kelola ? [{ teks: 'Ubah data', ikon: 'edit', aksi: () => { this.form(x); } }, { teks: 'Simpan kartu', ikon: 'save', kelas: 'btn-utama', aksi: async () => { const r = await API.tulis('siswa.kartu', { id_siswa: x.id_siswa, status_kartu: $('#dKartu').value, uid_rfid_nfc: $('#dUid').value.trim() }, ['boot']); if (!r.success) throw new Error(r.message); UI.toast('Kartu diperbarui', x.nama_siswa); await App.segarkanBoot(); if (this.t) this.muat(this.t); } }] : []).concat([{ teks: 'Cetak kartu', ikon: 'badge', aksi: () => App.pergi('cetak', { tab: 'kartu', siswa: x.id_siswa }) }].filter(() => App.boleh('cetak')))
    });
    UI.muatFoto(m.el);
    if (!App.boleh('presensi')) { $('#dRiw', m.el).innerHTML = ''; return; }
    API.swr('presensi.riwayat', { id_siswa: x.id_siswa }, (d) => {
      const el = $('#dRiw', m.el); if (!el) return;
      const rk = { H: 0, S: 0, I: 0, A: 0 }; d.rows.forEach((r) => { if (r.jenis === 'Masuk') rk[r.status] = (rk[r.status] || 0) + 1; });
      el.innerHTML = '<div class="sebaran" style="margin-bottom:14px"><div><span class="label">Hadir</span><b class="teal">' + rk.H + '</b></div><div><span class="label">Sakit</span><b>' + rk.S + '</b></div><div><span class="label">Izin</span><b>' + rk.I + '</b></div><div><span class="label">Alpa</span><b class="pink">' + rk.A + '</b></div></div>' +
        (d.rows.length ? '<div class="tbl-wrap" style="max-height:300px;overflow:auto"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Waktu</th><th>Status</th></tr></thead><tbody>' + d.rows.slice(0, 60).map((r) => '<tr><td class="w">' + tglPendek(r.tanggal) + '</td><td>' + esc(r.jenis) + (r.mapel ? ' · ' + esc(r.mapel) : '') + '</td><td class="num">' + esc(r.waktu || '--:--') + '</td><td>' + UI.status(r.status, r.keterlambatan) + (r.ket ? ' <small class="muted">' + esc(r.ket) + '</small>' : '') + '</td></tr>').join('') + '</tbody></table></div>' : UI.kosong('Belum ada presensi'));
    }, { ttl: 30 }).catch((e) => { const el = $('#dRiw', m.el); if (el) el.innerHTML = UI.kosong(e.message); });
  },
  form(x) {
    x = x || { status: 'Aktif', jk: 'L' };
    let foto = '';
    const f = (n, l, val, ext) => '<div class="field ' + (ext || '') + '"><label>' + l + '</label><input class="inp" name="' + n + '" value="' + esc(val || '') + '"></div>';
    const m = UI.modal({ judul: x.id_siswa ? 'Ubah Data Siswa' : 'Tambah Siswa', lebar: true,
      isi: '<form class="form-grid" id="fSiswa" onsubmit="return false">' + f('nama_siswa', 'Nama lengkap', x.nama_siswa, 'penuh') + f('nis', 'NIS', x.nis) + f('nisn', 'NISN (10 digit)', x.nisn) +
        '<div class="field"><label>Kelas</label><select class="inp" name="id_kelas">' + UI.opsiKelas(x.id_kelas, '— pilih —') + '</select></div><div class="field"><label>Jenis kelamin</label><select class="inp" name="jk">' + UI.opsi([['L', 'Laki-laki'], ['P', 'Perempuan']], x.jk) + '</select></div>' +
        f('tempat_tgl_lahir', 'Tempat, tanggal lahir', x.tempat_tgl_lahir) + f('agama', 'Agama', x.agama) + f('alamat', 'Alamat', x.alamat, 'penuh') + f('nama_ortu', 'Nama orang tua/wali', x.nama_ortu) + f('hp_ortu', 'HP orang tua', x.hp_ortu) + f('email_ortu', 'Email orang tua', x.email_ortu) +
        '<div class="field"><label>Status</label><select class="inp" name="status">' + UI.opsi(['Aktif', 'Lulus', 'Mutasi', 'Keluar'], x.status || 'Aktif') + '</select></div>' + f('uid_rfid_nfc', 'UID kartu RFID/NFC (opsional)', x.uid_rfid_nfc) +
        '<div class="field"><label>Pas foto (dikompres otomatis)</label><input type="file" accept="image/*" class="inp" id="fFoto" style="padding-top:12px"></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', ikon: 'save', kelas: 'btn-utama', aksi: async () => {
        const d = nilaiForm($('#fSiswa', m.el)); d.id_siswa = x.id_siswa; d.foto_url = x.foto_url;
        if (foto) d.foto_data = foto;
        const r = await API.tulis('master.save', { entitas: 'siswa', data: d }, ['boot', 'presensi', 'dashboard']);
        if (!r.success) throw new Error(r.message);
        UI.toast('Tersimpan', d.nama_siswa); if (UI._foto && x.foto_url) delete UI._foto[x.foto_url];
        await App.segarkanBoot(); if (this.t) this.muat(this.t);
      } }]
    });
    $('#fFoto', m.el).onchange = async (e) => { try { foto = await bacaFileGambar(e.target.files[0], 420, 120000); UI.toast('Foto siap', Math.round(foto.length * .75 / 1024) + ' KB'); } catch (er) { UI.galat(er); } };
  },
  impor() {
    let rows = [];
    const m = UI.modal({ judul: 'Import Siswa dari Excel', sub: 'Kolom: nis, nisn, nama, jk, kelas, tempat_tgl_lahir, alamat, agama, nama_ortu, hp_ortu, uid_rfid_nfc', lebar: true,
      isi: '<div class="baris-aksi" style="margin-bottom:16px"><button class="btn btn-garis btn-kecil" id="iTpl">' + ic('download') + 'Unduh template</button><input type="file" id="iFile" accept=".xlsx,.xls,.csv" class="inp" style="flex:1;padding-top:12px;min-width:220px"></div><div id="iHasil" class="muted">Pilih berkas, sistem akan memindai dulu (tidak ada data yang ditulis) lalu menampilkan ringkasan. NIS & NISN wajib unik; nama kelas harus sama persis dengan data Kelas.</div>',
      tombol: [{ teks: 'Tutup' }, { teks: 'Jalankan import', ikon: 'upload', kelas: 'btn-utama', aksi: async () => {
        if (!rows.length) throw new Error('Pilih berkas dan tunggu hasil pindai.');
        const r = await API.tulis('siswa.import', { rows }, ['boot']); if (!r.success) throw new Error(r.message);
        UI.toast('Import selesai', r.data.insert + ' baru, ' + r.data.update + ' diperbarui, ' + r.data.skip + ' dilewati'); await App.segarkanBoot(); if (this.t) this.muat(this.t);
      } }]
    });
    $('#iTpl', m.el).onclick = () => eksporXlsx('Template Import Siswa', ['nis', 'nisn', 'nama', 'jk', 'kelas', 'tempat_tgl_lahir', 'alamat', 'agama', 'nama_ortu', 'hp_ortu', 'uid_rfid_nfc'], [['24250101', '0084512934', 'Contoh Nama Siswa', 'L', (S.M.kelasUrut[0] || {}).nama_kelas || 'X RPL 1', 'Bula, 1 Januari 2010', 'Bula', 'Islam', 'Nama Ortu', '0812…', '']]);
    $('#iFile', m.el).onchange = async (e) => {
      const el = $('#iHasil', m.el); el.innerHTML = UI.sk(3);
      try {
        rows = await bacaXlsx(e.target.files[0]);
        const r = await API.tulis('siswa.import', { rows, dryRun: true }, []); if (!r.success) throw new Error(r.message);
        el.innerHTML = '<div class="sebaran"><div><span class="label">Baris</span><b>' + rows.length + '</b></div><div><span class="label">Baru</span><b class="teal">' + r.data.insert + '</b></div><div><span class="label">Diperbarui</span><b>' + r.data.update + '</b></div><div><span class="label">Dilewati</span><b class="pink">' + r.data.skip + '</b></div></div>' +
          (r.data.galat.length ? '<div class="kartu rapat" style="margin-top:14px;max-height:200px;overflow:auto;background:var(--pink-muda)"><b>Perlu diperiksa:</b><ul style="margin:8px 0 0;padding-left:18px">' + r.data.galat.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ul></div>' : '<p class="teal tebal">Semua baris valid. Klik "Jalankan import".</p>');
      } catch (er) { rows = []; el.innerHTML = '<span class="pink">' + esc(er.message) + '</span>'; }
    };
  }
};

/* ======================= DATA GURU (guru, mapel, ampu, kelas) ======================= */
HAL.guru = {
  render(v, prm) {
    const kelola = bisaPenuh(), kelolaAmpu = peran('superadmin', 'admin', 'kurikulum');
    this.tab = this.tab || 'guru';
    App.kepala({ sapa: 'Data induk pendidik', judul: 'Data Guru', sub: 'Guru, mata pelajaran, pembagian jam mengajar, kelas dan wali kelas.' });
    v.innerHTML = '<div class="baris-aksi" style="justify-content:space-between;margin-bottom:20px"><div class="pills" id="gTab">' + [['guru', 'Guru'], ['mapel', 'Mata Pelajaran'], ['ampu', 'Pembagian Mengajar'], ['kelas', 'Kelas & Wali']].map((t) => '<button data-t="' + t[0] + '" class="' + (this.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>').join('') + '</div><div class="baris-aksi" id="gAksi"></div></div>' +
      '<section class="kartu filter" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr);margin-bottom:20px"><div class="inp-ikon">' + ic('search') + '<input class="inp" id="gQ" placeholder="Cari…" value="' + esc(prm.q || '') + '"></div><select class="inp" id="gF"></select></section><section class="kartu tabel"><div id="gTbl"></div></section>';
    $$('#gTab button').forEach((b) => b.onclick = () => { this.tab = b.dataset.t; this.render(v, {}); });
    const tab = this.tab, aksiEl = $('#gAksi'), fSel = $('#gF');
    const tombolTambah = (teks) => { aksiEl.innerHTML = '<button class="btn btn-utama" id="gTambah">+ ' + teks + '</button>'; return $('#gTambah'); };
    let t;
    if (tab === 'guru') {
      fSel.innerHTML = UI.opsi(['Aktif', 'Nonaktif'], '', 'Semua status');
      const ampuGuru = {}; (S.boot.ampu || []).forEach((a) => { (ampuGuru[a.id_guru] = ampuGuru[a.id_guru] || []).push(a); });
      const wali = {}; S.M.kelasUrut.forEach((k) => { if (k.id_wali_kelas) wali[k.id_wali_kelas] = k.nama_kelas; });
      t = UI.tabel($('#gTbl'), { satuan: 'guru', urut: 'nama_guru', cari: (r) => r.nama_guru + ' ' + r.nip,
        kolom: [{ k: 'nama_guru', label: 'Nama Guru', render: (r) => '<span style="display:inline-flex;gap:12px;align-items:center"><span class="lencana l' + (r.nama_guru.length % 6) + '">' + esc(inisial(r.nama_guru)) + '</span><span class="nama"><b>' + esc(r.nama_guru) + '</b><small>' + esc(r.jabatan || '') + '</small></span></span>' },
          { k: 'nip', label: 'NIP', cls: 'num sembunyi-hp' }, { label: 'Mengajar', sort: false, render: (r) => { const a = ampuGuru[r.id_guru] || []; return a.length ? '<span class="chip cyan">' + a.length + ' kelas-mapel</span>' : '<span class="muted">-</span>'; } },
          { label: 'Wali Kelas', sort: false, cls: 'sembunyi-hp', render: (r) => wali[r.id_guru] ? '<span class="chip ungu">' + esc(wali[r.id_guru]) + '</span>' : '-' },
          { k: 'status', label: 'Status', render: (r) => '<span class="chip ' + (r.status === 'Nonaktif' ? 'abu' : 'cyan') + '"><i class="dot"></i>' + esc(r.status || 'Aktif') + '</span>' },
          { label: 'Aksi', cls: 'r w', sort: false, render: () => (kelola ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button><button class="aksi-ikon merah" data-aksi="hapus">' + ic('delete') + '</button>' : '<button class="aksi-ikon" data-aksi="lihat">' + ic('visibility') + '</button>') }],
        aksi: (a, r) => a === 'hapus' ? this.hapus('guru', r.id_guru, r.nama_guru) : a === 'lihat' ? this.lihatGuru(r, ampuGuru[r.id_guru] || []) : this.formGuru(r) });
      t.set(S.boot.guru || []); fSel.onchange = (e) => t.saring('status', e.target.value);
      if (kelola) tombolTambah('Tambah Guru').onclick = () => this.formGuru();
    } else if (tab === 'mapel') {
      fSel.innerHTML = UI.opsi(['Umum', 'Kejuruan', 'Muatan Lokal'], '', 'Semua kelompok');
      t = UI.tabel($('#gTbl'), { satuan: 'mapel', urut: 'nama_mapel', cari: (r) => r.kode_mapel + ' ' + r.nama_mapel,
        kolom: [{ k: 'kode_mapel', label: 'Kode', cls: 'w' }, { k: 'nama_mapel', label: 'Mata Pelajaran', render: (r) => '<b>' + esc(r.nama_mapel) + '</b>' }, { k: 'kelompok', label: 'Kelompok', render: (r) => '<span class="chip ' + ({ Umum: 'ungu', Kejuruan: 'cyan', 'Muatan Lokal': 'pink' }[r.kelompok] || 'abu') + '">' + esc(r.kelompok || '-') + '</span>' }, { k: 'kkm', label: 'KKTP', cls: 'c num' },
          { label: 'Aksi', cls: 'r w', sort: false, render: () => kelola ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button><button class="aksi-ikon merah" data-aksi="hapus">' + ic('delete') + '</button>' : '' }],
        aksi: (a, r) => a === 'hapus' ? this.hapus('mapel', r.kode_mapel, r.nama_mapel) : this.formMapel(r) });
      t.set(S.boot.mapel || []); fSel.onchange = (e) => t.saring('kelompok', e.target.value);
      if (kelola) tombolTambah('Tambah Mapel').onclick = () => this.formMapel();
    } else if (tab === 'ampu') {
      fSel.innerHTML = UI.opsiKelas('', 'Semua kelas');
      t = UI.tabel($('#gTbl'), { satuan: 'pembagian', urut: 'kelas', perHal: 15, cari: (r) => r.nama_guru + ' ' + r.nama_mapel + ' ' + r.kelas,
        kolom: [{ k: 'kelas', label: 'Kelas', render: (r) => '<span class="chip putih">' + esc(r.kelas) + '</span>' }, { k: 'nama_mapel', label: 'Mata Pelajaran', render: (r) => '<b>' + esc(r.nama_mapel) + '</b>' }, { k: 'nama_guru', label: 'Guru Pengampu' }, { k: 'jp_minggu', label: 'JP/Minggu', cls: 'c num sembunyi-hp' },
          { label: 'Aksi', cls: 'r w', sort: false, render: () => kelolaAmpu ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button><button class="aksi-ikon merah" data-aksi="hapus">' + ic('delete') + '</button>' : '' }],
        aksi: async (a, r) => {
          if (a === 'edit') return this.formAmpu(r);
          if (await UI.konfirm('Hapus pembagian', r.nama_mapel + ' · ' + r.kelas + ' (' + r.nama_guru + ')', 'Hapus', true)) { const res = await API.tulis('ampu.delete', { id_ampu: r.id_ampu }, ['boot']); if (!res.success) return UI.galat(res.message); await App.segarkanBoot(); this.render(v, {}); }
        } });
      t.set((S.boot.ampu || []).map((a) => Object.assign({ kelas: namaKelas(a.id_kelas) }, a))); fSel.onchange = (e) => t.saring('id_kelas', e.target.value);
      if (kelolaAmpu) tombolTambah('Tambah Pembagian').onclick = () => this.formAmpu();
    } else {
      fSel.innerHTML = UI.opsi(['X', 'XI', 'XII'], '', 'Semua tingkat');
      const jml = {}; (S.boot.siswa || []).forEach((x) => { if (x.status === 'Aktif') jml[x.id_kelas] = (jml[x.id_kelas] || 0) + 1; });
      t = UI.tabel($('#gTbl'), { satuan: 'kelas', perHal: 20, cari: (r) => r.nama_kelas + ' ' + r.konsentrasi_keahlian + ' ' + r.wali,
        kolom: [{ k: 'nama_kelas', label: 'Kelas', render: (r, i) => '<span style="display:inline-flex;gap:12px;align-items:center"><span class="lencana l' + (i % 6) + '">' + esc(lencanaKelas(r.nama_kelas)) + '</span><b>' + esc(r.nama_kelas) + '</b></span>' },
          { k: 'fase', label: 'Fase', cls: 'c' }, { k: 'konsentrasi_keahlian', label: 'Konsentrasi Keahlian', cls: 'sembunyi-hp' }, { k: 'wali', label: 'Wali Kelas' }, { k: 'jumlah', label: 'Siswa', cls: 'c num' },
          { label: 'Aksi', cls: 'r w', sort: false, render: () => kelola ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button><button class="aksi-ikon merah" data-aksi="hapus">' + ic('delete') + '</button>' : '' }],
        aksi: (a, r) => a === 'hapus' ? this.hapus('kelas', r.id_kelas, r.nama_kelas) : this.formKelas(r) });
      t.set(S.M.kelasUrut.map((k) => Object.assign({ wali: (S.M.guru[k.id_wali_kelas] || {}).nama_guru || '-', jumlah: jml[k.id_kelas] || 0 }, k))); fSel.onchange = (e) => t.saring('tingkat', e.target.value);
      if (kelola) tombolTambah('Tambah Kelas').onclick = () => this.formKelas();
    }
    $('#gQ').oninput = debounce((e) => t.cari(e.target.value), 120); if (prm.q) t.cari(prm.q);
  },
  async hapus(ent, id, nama) {
    if (!await UI.konfirm('Hapus data', 'Hapus ' + nama + '?', 'Hapus', true)) return;
    const r = await API.tulis('master.delete', { entitas: ent, ids: [id] }, ['boot']); if (!r.success) return UI.galat(r.message);
    UI.toast('Dihapus', nama); await App.segarkanBoot(); App.navigasi();
  },
  async simpan(ent, data) { const r = await API.tulis('master.save', { entitas: ent, data }, ['boot', 'jadwal', 'dashboard']); if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); await App.segarkanBoot(); App.navigasi(); },
  lihatGuru(g, a) { UI.modal({ judul: g.nama_guru, sub: 'NIP ' + (g.nip || '-') + ' · ' + (g.jabatan || ''), isi: a.length ? '<div class="daftar-scan">' + a.map((x) => '<div><span class="lencana l1">' + esc(lencanaKelas(namaKelas(x.id_kelas))) + '</span><div class="info"><b>' + esc(x.nama_mapel) + '</b><small class="muted">' + esc(namaKelas(x.id_kelas)) + '</small></div></div>').join('') + '</div>' : UI.kosong('Belum ada pembagian mengajar') }); },
  formGuru(g) {
    g = g || { status: 'Aktif' };
    const f = (n, l) => '<div class="field"><label>' + l + '</label><input class="inp" name="' + n + '" value="' + esc(g[n] || '') + '"></div>';
    const m = UI.modal({ judul: g.id_guru ? 'Ubah Guru' : 'Tambah Guru', isi: '<form class="form-grid" onsubmit="return false">' + f('nama_guru', 'Nama lengkap & gelar') + f('nip', 'NIP') + '<div class="field"><label>Jenis kelamin</label><select class="inp" name="jk">' + UI.opsi([['L', 'Laki-laki'], ['P', 'Perempuan']], g.jk) + '</select></div>' + f('jabatan', 'Jabatan') + f('email', 'Email (notifikasi)') + f('hp', 'No. HP') + '<div class="field"><label>Status</label><select class="inp" name="status">' + UI.opsi(['Aktif', 'Nonaktif'], g.status) + '</select></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: () => this.simpan('guru', Object.assign(nilaiForm(m.el), { id_guru: g.id_guru })) }] });
  },
  formMapel(x) {
    x = x || { kelompok: 'Umum', kkm: 75 };
    const m = UI.modal({ judul: x.kode_mapel ? 'Ubah Mapel' : 'Tambah Mapel', isi: '<form class="form-grid" onsubmit="return false"><div class="field"><label>Kode</label><input class="inp" name="kode_mapel" value="' + esc(x.kode_mapel || '') + '"' + (x.kode_mapel ? ' readonly' : '') + '></div><div class="field"><label>KKTP / KKM</label><input class="inp" type="number" name="kkm" value="' + esc(x.kkm) + '"></div><div class="field penuh"><label>Nama mata pelajaran</label><input class="inp" name="nama_mapel" value="' + esc(x.nama_mapel || '') + '"></div><div class="field penuh"><label>Kelompok</label><select class="inp" name="kelompok">' + UI.opsi(['Umum', 'Kejuruan', 'Muatan Lokal'], x.kelompok) + '</select></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: () => this.simpan('mapel', nilaiForm(m.el)) }] });
  },
  formKelas(k) {
    k = k || {};
    const m = UI.modal({ judul: k.id_kelas ? 'Ubah Kelas' : 'Tambah Kelas', isi: '<form class="form-grid" onsubmit="return false"><div class="field"><label>Nama kelas (mis. XI RPL 1)</label><input class="inp" name="nama_kelas" value="' + esc(k.nama_kelas || '') + '"></div><div class="field"><label>Tingkat</label><select class="inp" name="tingkat">' + UI.opsi(['X', 'XI', 'XII'], k.tingkat || 'X') + '</select></div>' +
      '<div class="field"><label>Fase</label><select class="inp" name="fase">' + UI.opsi([['E', 'E (Kelas X)'], ['F', 'F (Kelas XI–XII)']], k.fase || 'E') + '</select></div><div class="field"><label>Ruang</label><input class="inp" name="ruang" value="' + esc(k.ruang || '') + '"></div><div class="field penuh"><label>Konsentrasi keahlian</label><input class="inp" name="konsentrasi_keahlian" value="' + esc(k.konsentrasi_keahlian || '') + '"></div><div class="field penuh"><label>Wali kelas</label><select class="inp" name="id_wali_kelas">' + UI.opsiGuru(k.id_wali_kelas, '— belum ditetapkan —') + '</select></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: () => this.simpan('kelas', Object.assign(nilaiForm(m.el), { id_kelas: k.id_kelas })) }] });
    $('[name=tingkat]', m.el).onchange = (e) => { $('[name=fase]', m.el).value = e.target.value === 'X' ? 'E' : 'F'; };
  },
  formAmpu(a) {
    a = a || {};
    const m = UI.modal({ judul: a.id_ampu ? 'Ubah Pembagian Mengajar' : 'Tambah Pembagian Mengajar', isi: '<form class="form-grid" onsubmit="return false"><div class="field penuh"><label>Guru</label><select class="inp" name="id_guru">' + UI.opsiGuru(a.id_guru, '— pilih guru —') + '</select></div><div class="field"><label>Kelas</label><select class="inp" name="id_kelas">' + UI.opsiKelas(a.id_kelas, '— pilih —') + '</select></div><div class="field"><label>JP / minggu</label><input class="inp" type="number" name="jp_minggu" value="' + esc(a.jp_minggu || 2) + '"></div><div class="field penuh"><label>Mata pelajaran</label><select class="inp" name="kode_mapel">' + UI.opsi((S.boot.mapel || []).map((x) => [x.kode_mapel, x.nama_mapel]), a.kode_mapel, '— pilih —') + '</select></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: async () => { const r = await API.tulis('ampu.save', { data: Object.assign(nilaiForm(m.el), { id_ampu: a.id_ampu }) }, ['boot']); if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); await App.segarkanBoot(); App.navigasi(); } }] });
  }
};

/* ======================= JADWAL TERPADU ======================= */
HAL.jadwal = {
  prefetch() { API.prefetch('jadwal.list', {}, 120); },
  render(v, prm) {
    const kelola = peran('superadmin', 'admin', 'kurikulum'), siswa = S.profil.role === 'siswa';
    const ta = S.M.ta;
    App.kepala({ sapa: '', judul: 'Jadwal Terpadu', sub: 'Semester ' + (ta.semester || '') + ' ' + (ta.tahun || '') + ' · ' + namaHariIni() + ', ' + tglPanjang(hariIni()) });
    this.mode = this.mode || 'Pelajaran';
    const meSiswa = siswa ? (S.boot.siswa[0] || {}) : null;
    let kelasAwal = prm.kelas || this.kelas || (meSiswa ? meSiswa.id_kelas : '') || (S.profil.kelasWali || [])[0] || '';
    let guruAwal = this.guru !== undefined ? this.guru : (!kelasAwal && S.profil.id_ref && S.M.guru[S.profil.id_ref] ? S.profil.id_ref : '');
    if (!kelasAwal && !guruAwal) kelasAwal = (S.M.kelasUrut[0] || {}).id_kelas || '';
    v.innerHTML = '<section class="kartu" style="margin-bottom:20px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:18px;align-items:end" id="jFilter"><div class="field"><label>Pilih Kelas</label><select class="inp" id="jKelas"' + (siswa ? ' disabled' : '') + '>' + UI.opsiKelas(kelasAwal, 'Semua kelas') + '</select></div>' +
      '<div class="field"><label>Pilih Guru</label><select class="inp" id="jGuru"' + (siswa ? ' disabled' : '') + '>' + UI.opsiGuru(guruAwal, 'Semua Guru') + '</select></div><div class="field"><label style="text-align:right">Mode Jadwal</label><div class="pills" id="jMode"><button data-m="Pelajaran">Jadwal Pelajaran</button><button data-m="Sumatif">Jadwal Sumatif</button></div></div></section>' +
      '<section class="kartu" id="jIsi">' + UI.sk(8, 40) + '</section>';
    if (window.innerWidth <= 900) $('#jFilter').style.gridTemplateColumns = '1fr';
    const gambar = () => { this.kelas = $('#jKelas').value; this.guru = $('#jGuru').value; $$('#jMode button').forEach((b) => b.classList.toggle('aktif', b.dataset.m === this.mode)); if (this.data) this.isi(kelola); };
    $('#jKelas').onchange = () => { if ($('#jKelas').value) $('#jGuru').value = ''; gambar(); };
    $('#jGuru').onchange = () => { if ($('#jGuru').value) $('#jKelas').value = ''; gambar(); };
    $$('#jMode button').forEach((b) => b.onclick = () => { this.mode = b.dataset.m; gambar(); });
    gambar();
    API.swr('jadwal.list', {}, (d) => { this.data = d; gambar(); }, { ttl: 120 }).catch((e) => { $('#jIsi').innerHTML = UI.kosong(e.message, 'cloud_off'); });
  },
  isi(kelola) {
    const d = this.data, el = $('#jIsi'), idK = $('#jKelas').value, idG = $('#jGuru').value;
    const bentrok = new Set(); const alasan = {}; d.bentrok.forEach((b) => b.ids.forEach((i) => { bentrok.add(i); alasan[i] = b.alasan; }));
    let rows = d.rows.filter((r) => r.jenis === this.mode && (!idK || r.id_kelas === idK) && (!idG || r.id_guru === idG));
    const judul = idK ? namaKelas(idK) : idG ? (S.M.guru[idG] || {}).nama_guru : 'Semua';
    if (this.mode === 'Sumatif') return this.sumatif(el, rows, kelola, judul);
    const hari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], jam = (S.boot.jampel || []).slice().sort((a, b) => a.jam_ke - b.jam_ke);
    const sel = {}; rows.forEach((r) => { const k = r.hari_tanggal + '|' + r.jam_ke; (sel[k] = sel[k] || []).push(r); });
    const kls = (r) => ({ Kejuruan: 'kejuruan', 'Muatan Lokal': 'mulok' }[(S.M.mapel[r.kode_mapel] || {}).kelompok] || 'umum');
    const bisaTambah = kelola && (idK || idG);
    el.innerHTML = '<div class="kartu-h"><h2 style="display:flex;gap:12px;align-items:center">' + ic('view_week', 'teal') + 'Jadwal Mingguan — ' + esc(judul) + '</h2><div class="legenda"><span><i style="background:#E9E4FF;border:1px solid #CFC5FF"></i>Umum</span><span><i style="background:#B9F3EF;border:1px solid #8EE4DD"></i>Kejuruan</span><span><i style="background:#FCE0E4;border:1px solid #F7C6CE"></i>Muatan Lokal</span><span class="pink"><i style="border:2px solid var(--pink)"></i>Bentrok</span></div></div>' +
      (d.bentrok.length && kelola ? '<p class="chip pink" style="margin:0 0 14px;height:auto;padding:8px 14px;white-space:normal">' + ic('warning') + d.bentrok.length + ' bentrok terdeteksi: ' + esc(d.bentrok.slice(0, 3).map((b) => b.alasan).join(' · ')) + '</p>' : '') +
      '<div class="tbl-wrap"><div class="jadwal-grid"><div class="hd">Jam</div>' + hari.map((h) => '<div class="hd">' + h + '</div>').join('') +
      jam.map((j) => '<div class="jam"><b>Jam ke-' + j.jam_ke + '</b><small>' + esc(j.mulai + ' - ' + j.selesai) + '</small></div>' + hari.map((h) => {
        const isi = sel[h + '|' + j.jam_ke] || [];
        return '<div class="sel">' + (isi.length ? isi.map((r) => '<button class="blok ' + kls(r) + (bentrok.has(r.id_jadwal) ? ' bentrok' : '') + '" data-id="' + r.id_jadwal + '" title="' + esc(alasan[r.id_jadwal] || '') + '"><b>' + esc(r.nama_mapel) + '</b><span>' + esc(idK ? r.nama_guru : namaKelas(r.id_kelas)) + '</span>' + (!idK && !idG ? '<span>' + esc(r.nama_guru) + '</span>' : '') + '<span class="ruang">' + esc(r.ruang || '-') + '</span></button>').join('') : bisaTambah ? '<button class="sel-kosong" data-h="' + h + '" data-j="' + j.jam_ke + '" aria-label="Tambah">' + ic('add') + '</button>' : '<div class="c muted" style="padding-top:30px">—</div>') + '</div>';
      }).join('')).join('') + '</div></div>' +
      '<div class="baris-aksi" style="margin-top:18px;justify-content:flex-end">' + UI.tombolUnduh('jU') + '</div>';
    $$('.blok', el).forEach((b) => b.onclick = () => this.formSlot(d.rows.find((r) => r.id_jadwal === b.dataset.id), kelola));
    $$('.sel-kosong', el).forEach((b) => b.onclick = () => this.formSlot({ hari_tanggal: b.dataset.h, jam_ke: Number(b.dataset.j), id_kelas: idK, id_guru: idG, jenis: 'Pelajaran' }, kelola));
    const ekspor = () => { const out = []; jam.forEach((j) => out.push(['Jam ke-' + j.jam_ke + ' (' + j.mulai + '-' + j.selesai + ')'].concat(hari.map((h) => (sel[h + '|' + j.jam_ke] || []).map((r) => r.nama_mapel + ' / ' + (idK ? r.nama_guru : namaKelas(r.id_kelas)) + ' / ' + (r.ruang || '-')).join('; '))))); return out; };
    $('#jUX').onclick = () => eksporXlsx('Jadwal ' + judul, ['Jam'].concat(hari), ekspor(), 'Jadwal Pelajaran ' + judul);
    $('#jUP').onclick = () => UI.pdfTabel('Jadwal Pelajaran ' + judul, ['Jam'].concat(hari), ekspor(), 'Semester ' + S.M.ta.semester + ' ' + S.M.ta.tahun);
    if (d.bentrok.length && kelola && !this._diberitahu) { this._diberitahu = 1; UI.toast('Guru atau kelas bentrok', d.bentrok[0].alasan, 'err'); }
  },
  sumatif(el, rows, kelola, judul) {
    rows.sort((a, b) => String(a.hari_tanggal).localeCompare(b.hari_tanggal) || a.jam_ke - b.jam_ke);
    el.innerHTML = '<div class="kartu-h"><div><h2>Jadwal Sumatif — ' + esc(judul) + '</h2><p>STS, SAS, dan UKK lengkap dengan ruang & pengawas.</p></div>' + (kelola ? '<button class="btn btn-utama btn-kecil" id="jsTambah">+ Tambah Jadwal Ujian</button>' : '') + '</div><div id="jsTbl"></div>';
    const t = UI.tabel($('#jsTbl', el), { satuan: 'jadwal', perHal: 20, kolom: [
      { k: 'hari_tanggal', label: 'Tanggal', render: (r) => '<b>' + esc(/^\d{4}-/.test(r.hari_tanggal) ? tglPendek(r.hari_tanggal) : r.hari_tanggal) + '</b>' }, { k: 'jam_ke', label: 'Jam', cls: 'c', render: (r) => 'ke-' + r.jam_ke + '<br><small class="muted">' + esc((S.M.jam[r.jam_ke] || {}).mulai || '') + '</small>' },
      { k: 'jenis_ujian', label: 'Ujian', render: (r) => '<span class="chip oranye">' + esc(r.jenis_ujian) + '</span>' }, { k: 'nama_mapel', label: 'Mapel', render: (r) => '<b>' + esc(r.nama_mapel) + '</b><br><small class="muted">' + esc(r.nama_guru) + '</small>' },
      { label: 'Kelas', render: (r) => esc(namaKelas(r.id_kelas)) }, { k: 'ruang', label: 'Ruang' }, { label: 'Pengawas', render: (r) => esc((S.M.guru[r.pengawas] || {}).nama_guru || '-') },
      { label: '', cls: 'r', sort: false, render: () => kelola ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button>' : '' }],
      aksi: (a, r) => this.formSlot(r, kelola) });
    t.set(rows);
    if (kelola) $('#jsTambah', el).onclick = () => this.formSlot({ jenis: 'Sumatif', jenis_ujian: 'SAS', hari_tanggal: hariIni(), jam_ke: 1, id_kelas: $('#jKelas').value }, kelola);
  },
  formSlot(r, kelola) {
    if (!kelola) { UI.modal({ judul: r.nama_mapel, sub: r.hari_tanggal + ' · Jam ke-' + r.jam_ke, isi: '<p>' + esc(namaKelas(r.id_kelas)) + ' · ' + esc(r.nama_guru) + '<br>Ruang: ' + esc(r.ruang || '-') + '</p>' }); return; }
    const sum = r.jenis === 'Sumatif';
    const ampuList = (S.boot.ampu || []).filter((a) => (!r.id_kelas || a.id_kelas === r.id_kelas) && (!r.id_guru || a.id_guru === r.id_guru || r.id_jadwal));
    const jam = (S.boot.jampel || []).map((j) => [j.jam_ke, 'Jam ke-' + j.jam_ke + ' (' + j.mulai + ')']);
    const m = UI.modal({ judul: r.id_jadwal ? 'Ubah Jadwal' : 'Tambah Jadwal ' + (sum ? 'Sumatif' : 'Pelajaran'), sub: 'Sistem menolak otomatis bila guru, kelas, ruang, atau pengawas bentrok.',
      isi: '<form class="form-grid" onsubmit="return false"><div class="field penuh"><label>Kelas · Mata pelajaran (guru)</label><select class="inp" name="id_ampu">' + UI.opsi(ampuList.map((a) => [a.id_ampu, namaKelas(a.id_kelas) + ' · ' + a.nama_mapel + ' (' + a.nama_guru + ')']).sort((a, b) => urutKelas(a[1], b[1])), r.id_ampu, '— pilih —') + '</select></div>' +
        (sum ? '<div class="field"><label>Tanggal</label><input class="inp" type="date" name="hari_tanggal" value="' + esc(/^\d{4}-/.test(r.hari_tanggal) ? r.hari_tanggal : hariIni()) + '"></div><div class="field"><label>Jenis ujian</label><select class="inp" name="jenis_ujian">' + UI.opsi(['STS', 'SAS', 'UKK', 'Sumatif Lingkup Materi'], r.jenis_ujian) + '</select></div>'
          : '<div class="field"><label>Hari</label><select class="inp" name="hari_tanggal">' + UI.opsi(['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], r.hari_tanggal) + '</select></div>') +
        '<div class="field"><label>Jam ke-' + (r.id_jadwal ? '' : ' (bisa pilih beberapa)') + '</label><select class="inp" name="jam_ke" ' + (r.id_jadwal ? '' : 'multiple style="height:120px;padding-top:8px"') + '>' + UI.opsi(jam, r.jam_ke) + '</select></div><div class="field"><label>Ruang</label><input class="inp" name="ruang" value="' + esc(r.ruang || (S.M.kelas[r.id_kelas] || {}).ruang || '') + '" placeholder="R.101 / Lab RPL"></div>' +
        (sum ? '<div class="field penuh"><label>Pengawas</label><select class="inp" name="pengawas">' + UI.opsiGuru(r.pengawas, '— pilih —') + '</select></div>' : '') + '<div class="penuh" id="fsBentrok"></div></form>',
      tombol: [r.id_jadwal ? { teks: 'Hapus', kelas: 'btn-hapus', ikon: 'delete', aksi: async () => { const x = await API.tulis('jadwal.delete', { ids: [r.id_jadwal] }, ['jadwal', 'dashboard']); if (!x.success) throw new Error(x.message); UI.toast('Dihapus', ''); this.muatUlang(); } } : null, { teks: 'Batal' },
        { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: async () => {
          const f = $('form', m.el), d = nilaiForm(f);
          d.jam_ke = r.id_jadwal ? Number(d.jam_ke) : $$('[name=jam_ke] option', f).filter((o) => o.selected).map((o) => Number(o.value));
          d.jenis = sum ? 'Sumatif' : 'Pelajaran'; d.id_jadwal = r.id_jadwal;
          const x = await API.tulis('jadwal.save', { data: d }, ['jadwal', 'dashboard']);
          if (!x.success) { $('#fsBentrok', m.el).innerHTML = '<div class="kartu rapat" style="background:var(--pink-muda);color:#8A1631"><b>' + ic('warning') + ' ' + esc(x.message) + '</b>' + (x.bentrok ? '<ul style="margin:8px 0 0;padding-left:18px">' + x.bentrok.map((b) => '<li>' + esc(b) + '</li>').join('') + '</ul>' : '') + '</div>'; UI.beep(false); return false; }
          UI.toast('Jadwal tersimpan', x.message); this.muatUlang();
        } }].filter(Boolean) });
  },
  muatUlang() { API.swr('jadwal.list', {}, (d) => { this.data = d; this._diberitahu = 0; if (S.rute === 'jadwal') this.isi(peran('superadmin', 'admin', 'kurikulum')); }, { ttl: 0 }); }
};

/* ======================= PROFIL ======================= */
HAL.profil = {
  render(v) {
    const p = S.profil;
    App.kepala({ judul: 'Profil Saya', sub: p.roleLabel });
    const kelasW = (p.kelasWali || []).map(namaKelas).join(', '), ampu = (p.ampu || []).map((a) => S.M.ampu[a]).filter(Boolean);
    v.innerHTML = '<div class="grid g2"><section class="kartu"><div style="display:flex;gap:18px;align-items:center"><span class="avatar" style="width:72px;height:72px;font-size:22px">' + esc(inisial(p.nama)) + '</span><div><h2 style="margin:0;font-size:22px">' + esc(p.nama) + '</h2><span class="chip cyan">' + esc(p.roleLabel) + '</span></div></div>' +
      (kelasW ? '<p><span class="label">Wali kelas</span><br>' + esc(kelasW) + '</p>' : '') + (ampu.length ? '<p><span class="label">Mengajar</span><br>' + ampu.map((a) => esc(namaKelas(a.id_kelas) + ' · ' + a.nama_mapel)).join('<br>') + '</p>' : '') +
      '<div class="baris-aksi" style="margin-top:18px"><button class="btn btn-utama" id="pSandi">' + ic('lock_reset') + 'Ganti password</button><button class="btn btn-garis" id="pKeluar">' + ic('logout') + 'Keluar</button></div></section>' +
      '<section class="kartu"><div class="kartu-h"><h2>Sesi & perangkat</h2></div><p class="muted">Sesi berlaku 12 jam sejak masuk dan tersimpan hanya di browser ini. Data yang sudah dimuat disimpan sementara agar halaman terbuka instan.</p><p>Berakhir: <b>' + esc(new Date(p.exp).toLocaleString('id-ID')) + '</b></p><button class="btn btn-garis btn-kecil" id="pBersih">' + ic('cleaning_services') + 'Bersihkan cache perangkat</button></section></div>';
    $('#pSandi').onclick = () => this.gantiSandi(); $('#pKeluar').onclick = () => App.keluar();
    $('#pBersih').onclick = () => { LS.bersihCache(); UI.toast('Cache dibersihkan', 'Data akan dimuat ulang dari server.'); };
  },
  gantiSandi() {
    const m = UI.modal({ judul: 'Ganti Password', isi: '<form class="form-grid" onsubmit="return false"><div class="field penuh"><label>Password lama</label><input class="inp" type="password" name="lama" autocomplete="current-password"></div><div class="field"><label>Password baru (min. 8)</label><input class="inp" type="password" name="baru" autocomplete="new-password"></div><div class="field"><label>Ulangi</label><input class="inp" type="password" name="ulang" autocomplete="new-password"></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', aksi: async () => { const d = nilaiForm(m.el); if (d.baru !== d.ulang) throw new Error('Ulangan password tidak sama.'); const r = await API.tulis('me.password', d); if (!r.success) throw new Error(r.message); UI.toast('Password diganti', 'Silakan masuk kembali.'); App.keluar(); } }] });
  }
};
