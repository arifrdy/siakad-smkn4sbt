/* hal-pengaturan.js — Manajemen pengguna (akun, reset sandi, akun massal), peran & hak akses, tahun ajaran & jam pelajaran,
   pengaturan sekolah/presensi/penilaian/kartu, konfigurasi API AI (kunci tersamar), template Google Docs (doc engine),
   audit log, info sistem & migrasi database dari spreadsheet lama. */
'use strict';
const WARNA_PERAN = { superadmin: 'abu', admin: 'cyan', kurikulum: 'cyan', guru: 'hijau', wali: 'ungu', piket: 'pink', kepsek: 'pink', siswa: 'oranye' };

HAL.pengaturan = {
  tabSaya() {
    const t = [['pengguna', 'Pengguna'], ['peran', 'Peran & Hak Akses'], ['ta', 'Tahun Ajaran'], ['sekolah', 'Sekolah & Presensi'], ['template', 'Template Dokumen']];
    if (peran('superadmin')) t.splice(4, 0, ['ai', 'Konfigurasi AI']), t.push(['audit', 'Audit Log'], ['sistem', 'Sistem & Migrasi']);
    return t;
  },
  render(v, prm) {
    const tabs = this.tabSaya(); if (prm.tab) this.tab = prm.tab;
    if (!this.tab || !tabs.some((t) => t[0] === this.tab)) this.tab = 'pengguna';
    App.kepala({ sapa: '<span style="display:inline-flex;align-items:center;gap:8px"><i style="width:8px;height:8px;border-radius:50%;background:var(--teal);display:inline-block"></i>Akses Terbatas • ' + esc(S.profil.roleLabel) + '</span>', judul: 'Manajemen Pengguna & Pengaturan', judulPendek: 'Pengaturan',
      aksi: this.tab === 'pengguna' ? '<button class="btn btn-utama" id="uTambah">' + ic('add') + '+ Tambah Pengguna</button>' : '' });
    v.innerHTML = '<div class="pills" id="stTab" style="margin-bottom:20px">' + tabs.map((t) => '<button data-t="' + t[0] + '" class="' + (this.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>').join('') + '</div><div id="stIsi"></div>';
    $$('#stTab button').forEach((b) => b.onclick = () => { this.tab = b.dataset.t; this.render(v, {}); });
    $$('#uTambah').forEach((b) => b.onclick = () => this.formUser());
    this[this.tab]($('#stIsi'));
  },

  /* ---------- Pengguna */
  pengguna(el) {
    el.innerHTML = '<section class="kartu filter" style="margin-bottom:20px"><div class="inp-ikon">' + ic('search') + '<input class="inp" id="uQ" placeholder="Cari nama atau username…"></div><select class="inp" id="uPeran">' + UI.opsi(Object.entries(S.boot.peran || {}), '', 'Semua Peran') + '</select><select class="inp" id="uStatus">' + UI.opsi([['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']], '', 'Semua Status') + '</select></section>' +
      '<section class="kartu tabel"><div class="kartu-h"><div><h2>Daftar Pengguna Sistem</h2><p>Kelola akun guru, staf tata usaha, pimpinan sekolah, dan hak akses SIAKAD.</p></div><div class="baris-aksi"><span class="chip cyan" id="uJml">' + ic('verified_user') + '…</span><button class="btn btn-garis btn-kecil" id="uMassal">' + ic('group_add') + 'Akun massal</button></div></div><div id="uTbl">' + UI.sk(6) + '</div></section>';
    const t = UI.tabel($('#uTbl'), { satuan: 'pengguna', perHal: 10, urut: 'nama', cari: (r) => r.nama + ' ' + r.username + ' ' + (r.email || ''),
      kolom: [{ k: 'nama', label: 'Nama Pengguna', render: (r) => '<span style="display:inline-flex;gap:14px;align-items:center"><span class="lencana l' + ({ kepsek: 2, kurikulum: 3, wali: 1, guru: 4, admin: 3, piket: 2 }[r.role] || 0) + '" style="width:44px;height:44px">' + esc(inisial(r.nama)) + '</span><span class="nama"><b>' + esc(r.nama) + '</b><small>' + esc(r.email || '') + '</small></span></span>' },
        { k: 'username', label: 'Username / NIP', cls: 'num' }, { k: 'role', label: 'Peran', render: (r) => '<span class="chip ' + (WARNA_PERAN[r.role] || 'abu') + '">' + esc((S.boot.peran || {})[r.role] || r.role) + '</span>' },
        { k: 'status', label: 'Status', render: (r) => '<span class="chip ' + (r.status === 'nonaktif' ? 'abu' : 'hijau') + '"><i class="dot"></i>' + (r.status === 'nonaktif' ? 'Nonaktif' : 'Aktif') + '</span>' },
        { k: 'last_login', label: 'Terakhir Login', cls: 'sembunyi-hp', render: (r) => esc(r.last_login ? waktuRelatif(r.last_login) : 'Belum pernah') },
        { label: 'Aksi', cls: 'r w', sort: false, render: () => '<button class="aksi-ikon" data-aksi="edit" title="Ubah">' + ic('edit') + '</button><button class="aksi-ikon" data-aksi="reset" title="Reset password">' + ic('lock_reset') + '</button><button class="aksi-ikon merah" data-aksi="hapus" title="Hapus">' + ic('delete') + '</button>' }],
      aksi: async (a, r) => {
        if (a === 'edit') return this.formUser(r);
        if (a === 'reset' && await UI.konfirm('Reset password', 'Buat password baru untuk ' + r.nama + '? Sesi aktifnya akan berakhir.', 'Reset')) {
          const x = await API.tulis('users.reset', { id_user: r.id_user }, ['users.']); if (!x.success) return UI.galat(x.message);
          this.tampilSandi([{ nama: r.nama, username: r.username, sandi: x.data.sandi, role: (S.boot.peran || {})[r.role] }]);
        }
        if (a === 'hapus' && await UI.konfirm('Hapus akun', 'Hapus akun ' + r.username + '?', 'Hapus', true)) { const x = await API.tulis('users.delete', { id_user: r.id_user }, ['users.']); if (!x.success) return UI.galat(x.message); UI.toast('Dihapus', r.username); this.muatUser(t); }
      } });
    this.tUser = t;
    $('#uQ').oninput = debounce((e) => t.cari(e.target.value), 120);
    $('#uPeran').onchange = (e) => t.saring('role', e.target.value);
    $('#uStatus').onchange = (e) => t.saring('status', e.target.value);
    $('#uMassal').onclick = () => this.massal();
    this.muatUser(t);
  },
  muatUser(t) { API.swr('users.list', {}, (d) => { t.set(d.map((u) => Object.assign({}, u, { status: u.status || 'aktif' }))); $('#uJml').innerHTML = ic('verified_user') + d.length + ' Akun Terdaftar'; }, { ttl: 0, simpan: false }).catch(UI.galat); },
  formUser(u) {
    u = u || { role: 'guru', status: 'aktif' };
    const peranOpsi = Object.entries(S.boot.peran || {}).filter(([k]) => k !== 'superadmin' || peran('superadmin'));
    const m = UI.modal({ judul: u.id_user ? 'Ubah Pengguna' : 'Tambah Pengguna', sub: 'Password awal dibuat acak bila dikosongkan dan ditampilkan sekali.',
      isi: '<form class="form-grid" onsubmit="return false"><div class="field"><label>Peran</label><select class="inp" name="role">' + UI.opsi(peranOpsi, u.role) + '</select></div><div class="field"><label>Tautkan ke data</label><select class="inp" name="id_ref"></select></div>' +
        '<div class="field"><label>Nama</label><input class="inp" name="nama" value="' + esc(u.nama || '') + '"></div><div class="field"><label>Username / NIP / NISN</label><input class="inp" name="username" value="' + esc(u.username || '') + '" autocomplete="off"></div>' +
        '<div class="field"><label>Email</label><input class="inp" name="email" value="' + esc(u.email || '') + '"></div><div class="field"><label>Status</label><select class="inp" name="status">' + UI.opsi([['aktif', 'Aktif'], ['nonaktif', 'Nonaktif']], u.status) + '</select></div>' +
        '<div class="field penuh"><label>' + (u.id_user ? 'Password baru (kosongkan bila tidak diubah)' : 'Password (opsional, min. 8)') + '</label><input class="inp" type="text" name="password" autocomplete="new-password"></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: async () => {
        const d = Object.assign(nilaiForm(m.el), { id_user: u.id_user });
        if (d.password && d.password.length < 8) throw new Error('Password minimal 8 karakter.');
        const r = await API.tulis('users.save', d, ['users.']); if (!r.success) throw new Error(r.message);
        UI.toast('Tersimpan', d.username); if (this.tUser) this.muatUser(this.tUser);
        if (r.data && r.data.sandiAwal) this.tampilSandi([{ nama: d.nama, username: d.username, sandi: r.data.sandiAwal, role: S.boot.peran[d.role] }]);
      } }] });
    const ref = () => {
      const role = $('[name=role]', m.el).value, sel = $('[name=id_ref]', m.el);
      if (role === 'siswa') sel.innerHTML = UI.opsi(Object.values(S.M.siswa).map((x) => [x.id_siswa, x.nama_siswa + ' · ' + namaKelas(x.id_kelas)]).sort((a, b) => a[1].localeCompare(b[1])), u.id_ref, '— pilih siswa —');
      else if (['guru', 'wali', 'kurikulum', 'kepsek'].includes(role)) sel.innerHTML = UI.opsiGuru(u.id_ref, '— tidak ditautkan —');
      else sel.innerHTML = '<option value="">— tidak perlu —</option>';
    };
    $('[name=role]', m.el).onchange = ref; ref();
    $('[name=id_ref]', m.el).onchange = (e) => { const n = $('[name=nama]', m.el); if (!n.value) { const g = S.M.guru[e.target.value], x = S.M.siswa[e.target.value]; n.value = g ? g.nama_guru : x ? x.nama_siswa : ''; const un = $('[name=username]', m.el); if (!un.value) un.value = g ? g.nip || '' : x ? x.nisn : ''; } };
  },
  tampilSandi(list) {
    const m = UI.modal({ judul: 'Password Awal', sub: 'Catat atau unduh sekarang — password tidak dapat dilihat lagi.', lebar: list.length > 3,
      isi: '<div class="tbl-wrap" style="max-height:50vh;overflow:auto"><table class="tbl"><thead><tr><th>Nama</th><th>Peran</th><th>Username</th><th>Password</th></tr></thead><tbody>' + list.map((x) => '<tr><td>' + esc(x.nama) + '</td><td>' + esc(x.role || '') + '</td><td class="num tebal">' + esc(x.username) + '</td><td class="num tebal teal">' + esc(x.sandi) + '</td></tr>').join('') + '</tbody></table></div>',
      tombol: [{ teks: 'Unduh Excel', ikon: 'download', aksi: () => { eksporXlsx('Akun SIAKAD ' + hariIni(), ['Nama', 'Peran', 'Username', 'Password'], list.map((x) => [x.nama, x.role, x.username, x.sandi])); return false; } }, { teks: 'Salin', ikon: 'content_copy', aksi: async () => { await navigator.clipboard.writeText(list.map((x) => x.nama + '\t' + x.username + '\t' + x.sandi).join('\n')); UI.toast('Disalin', ''); return false; } }, { teks: 'Selesai', kelas: 'btn-utama' }], wajib: true });
  },
  massal() {
    const m = UI.modal({ judul: 'Buat Akun Massal', sub: 'Akun dibuat hanya untuk yang belum punya. Guru: username = NIP (peran Wali Kelas otomatis bila menjadi wali). Siswa/orang tua: username = NISN.',
      isi: '<div class="pilih-mode"><label><input type="radio" name="mj" value="guru" checked><span><b>Semua guru</b></span></label><label><input type="radio" name="mj" value="siswa"><span><b>Siswa / orang tua</b><span class="muted">opsional per kelas</span></span></label></div><div class="field" style="margin-top:14px"><label>Kelas (untuk siswa)</label><select class="inp" id="mjK">' + UI.opsiKelas('', 'Semua kelas') + '</select></div>',
      tombol: [{ teks: 'Batal' }, { teks: 'Buat akun', kelas: 'btn-utama', ikon: 'group_add', aksi: async () => {
        const r = await API.tulis('users.generate', { jenis: $('[name=mj]:checked', m.el).value, id_kelas: $('#mjK', m.el).value }, ['users.']); if (!r.success) throw new Error(r.message);
        UI.toast('Selesai', r.message); if (this.tUser) this.muatUser(this.tUser); if (r.data.length) setTimeout(() => this.tampilSandi(r.data), 100);
      } }] });
  },

  /* ---------- Matriks peran (PRD 3.2) */
  peran(el) {
    const kol = ['Superadmin', 'Admin/TU', 'Kurikulum', 'Guru Mapel', 'Wali Kelas', 'Piket', 'Kepsek', 'Siswa/Ortu'];
    const M = [['Dashboard', 'Penuh', 'Penuh', 'Penuh', 'Terbatas', 'Terbatas', 'Terbatas', 'Penuh (baca)', 'Pribadi'], ['Data Master', 'Kelola', 'Kelola', 'Baca', 'Baca', 'Baca', 'Baca', 'Baca', 'Pribadi'], ['Cetak Kartu Pelajar', 'Kelola', 'Kelola', 'Baca', '—', '—', '—', '—', '—'], ['Jadwal Terpadu', 'Kelola', 'Kelola', 'Kelola', 'Baca', 'Baca', 'Baca', 'Baca', 'Baca'],
      ['Analisis CP AI', 'Kelola', 'Baca', 'Kelola', 'Kelola (mapel sendiri)', 'Baca', '—', 'Baca', '—'], ['Presensi Gerbang', 'Kelola', 'Baca', '—', '—', 'Baca', 'Kelola', 'Baca', 'Pribadi'], ['Presensi Mapel', 'Kelola', 'Baca', '—', 'Kelola (kelas ampu)', 'Baca (kelas wali)', '—', 'Baca', '—'], ['Foto Presensi', 'Baca', 'Baca', '—', '—', '—', '—', 'Baca', '—'],
      ['Input Nilai & Rapor', 'Kelola', 'Baca', 'Baca', 'Kelola (mapel sendiri)', 'Kelola (kelas wali)', '—', 'Validasi', 'Pribadi'], ['Cetak Rapor & Leger', 'Penuh', 'Penuh', 'Baca', '—', 'Cetak (kelas wali)', '—', 'Cetak', 'Unduh (pribadi)'], ['Pengaturan Tahun Ajaran', 'Kelola', 'Kelola', 'Baca', '—', '—', '—', 'Baca', '—'], ['Manajemen Akun', 'Kelola', 'Kelola', '—', '—', '—', '—', '—', '—'], ['Konfigurasi API AI & Sistem', 'Kelola', '—', '—', '—', '—', '—', '—', '—'], ['Audit Log', 'Baca', '—', '—', '—', '—', '—', '—', '—']];
    const warna = (x) => x === '—' ? 'muted' : /Kelola|Penuh|Validasi/.test(x) ? 'chip cyan' : /Cetak|Unduh/.test(x) ? 'chip ungu' : /Pribadi|Terbatas/.test(x) ? 'chip oranye' : 'chip abu';
    el.innerHTML = '<section class="kartu tabel"><div class="kartu-h"><div><h2>Matriks Hak Akses (RBAC)</h2><p>Diperiksa di server pada setiap panggilan API. Guru yang ditetapkan sebagai wali kelas otomatis mendapat hak Wali Kelas untuk kelasnya.</p></div></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Fitur</th>' + kol.map((k) => '<th class="c">' + k + '</th>').join('') + '</tr></thead><tbody>' + M.map((r) => '<tr><td><b>' + r[0] + '</b></td>' + r.slice(1).map((x) => '<td class="c"><span class="' + warna(x) + '" style="font-size:12px">' + x + '</span></td>').join('') + '</tr>').join('') + '</tbody></table></div></section>';
  },

  /* ---------- Tahun ajaran & jam pelajaran */
  ta(el) {
    el.innerHTML = '<div class="grid g2" style="align-items:start"><section class="kartu tabel"><div class="kartu-h"><div><h2>Tahun Ajaran</h2><p>Mengaktifkan tahun ajaran baru otomatis membuat spreadsheet presensi baru.</p></div>' + (bisaPenuh() ? '<button class="btn btn-utama btn-kecil" id="taBaru">+ Tahun Ajaran</button>' : '') + '</div><div id="taTbl"></div></section>' +
      '<section class="kartu"><div class="kartu-h"><div><h2>Jam Pelajaran</h2><p>Dipakai jadwal, presensi mapel, dan status keterlambatan.</p></div><button class="btn btn-utama btn-kecil" id="jpSimpan">' + ic('save') + 'Simpan</button></div><div id="jpIsi"></div><button class="btn btn-ghost btn-kecil" id="jpTambah">' + ic('add') + 'Tambah jam</button></section></div>';
    const t = UI.tabel($('#taTbl'), { satuan: 'tahun ajaran', perHal: 0, kolom: [{ k: 'tahun', label: 'Tahun', render: (r) => '<b>' + esc(r.tahun) + '</b>' }, { k: 'semester', label: 'Semester' }, { label: 'Status', render: (r) => r.status_aktif === 'YA' ? '<span class="chip cyan"><i class="dot"></i>Aktif</span>' : '<span class="chip abu">Tidak aktif</span>' }, { label: 'Kepala Sekolah', cls: 'sembunyi-hp', render: (r) => esc(r.kepsek_nama || '-') }, { label: '', cls: 'r w', sort: false, render: (r) => bisaPenuh() ? '<button class="aksi-ikon" data-aksi="edit">' + ic('edit') + '</button>' + (r.status_aktif === 'YA' ? '' : '<button class="btn btn-garis btn-kecil" data-aksi="aktif">Aktifkan</button>') : '' }],
      aksi: async (a, r) => {
        if (a === 'edit') return this.formTa(r);
        if (await UI.konfirm('Aktifkan tahun ajaran', 'Aktifkan ' + r.tahun + ' ' + r.semester + '? Presensi & nilai berikutnya tercatat ke periode ini.', 'Aktifkan')) { const x = await API.tulis('ta.aktifkan', { id_ta: r.id_ta }, ['']); if (!x.success) return UI.galat(x.message); UI.toast('Berhasil', x.message); LS.bersihCache(); await App.segarkanBoot(); App.navigasi(); }
      } });
    t.set((S.boot.ta || []).slice().reverse());
    if ($('#taBaru')) $('#taBaru').onclick = () => this.formTa();
    let jp = (S.boot.jampel || []).map((j) => Object.assign({}, j)).sort((a, b) => a.jam_ke - b.jam_ke);
    const gambar = () => { $('#jpIsi').innerHTML = '<table class="tbl"><thead><tr><th>Jam ke</th><th>Mulai</th><th>Selesai</th><th></th></tr></thead><tbody>' + jp.map((j, i) => '<tr><td><input class="inp angka" data-i="' + i + '" data-k="jam_ke" value="' + esc(j.jam_ke) + '"></td><td><input type="time" class="inp kecil" data-i="' + i + '" data-k="mulai" value="' + esc(j.mulai) + '"></td><td><input type="time" class="inp kecil" data-i="' + i + '" data-k="selesai" value="' + esc(j.selesai) + '"></td><td><button class="aksi-ikon merah" data-h="' + i + '">' + ic('delete') + '</button></td></tr>').join('') + '</tbody></table>'; $$('#jpIsi input').forEach((e) => e.oninput = () => { jp[e.dataset.i][e.dataset.k] = e.value; }); $$('#jpIsi [data-h]').forEach((b) => b.onclick = () => { jp.splice(b.dataset.h, 1); gambar(); }); };
    $('#jpTambah').onclick = () => { const l = jp[jp.length - 1] || { jam_ke: 0, selesai: '07:15' }; jp.push({ jam_ke: Number(l.jam_ke) + 1, mulai: l.selesai, selesai: l.selesai }); gambar(); };
    $('#jpSimpan').onclick = (e) => prosesTombol(e.currentTarget, async () => { const r = await API.tulis('jampel.save', { rows: jp }, ['boot', 'jadwal', 'dashboard']); if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); await App.segarkanBoot(); });
    gambar();
  },
  formTa(t) {
    t = t || { semester: 'Ganjil' };
    const m = UI.modal({ judul: t.id_ta ? 'Ubah Tahun Ajaran' : 'Tahun Ajaran Baru', isi: '<form class="form-grid" onsubmit="return false"><div class="field"><label>Tahun (2026/2027)</label><input class="inp" name="tahun" value="' + esc(t.tahun || '') + '"' + (t.id_ta ? ' readonly' : '') + '></div><div class="field"><label>Semester</label><select class="inp" name="semester"' + (t.id_ta ? ' disabled' : '') + '>' + UI.opsi(['Ganjil', 'Genap'], t.semester) + '</select></div>' +
      '<div class="field"><label>Tanggal mulai</label><input class="inp" type="date" name="tgl_mulai" value="' + esc(t.tgl_mulai || '') + '"></div><div class="field"><label>Tanggal selesai</label><input class="inp" type="date" name="tgl_selesai" value="' + esc(t.tgl_selesai || '') + '"></div><div class="field"><label>Tanggal rapor</label><input class="inp" type="date" name="tgl_rapor" value="' + esc(t.tgl_rapor || '') + '"></div><div class="field"></div><div class="field"><label>Nama kepala sekolah</label><input class="inp" name="kepsek_nama" value="' + esc(t.kepsek_nama || '') + '"></div><div class="field"><label>NIP kepala sekolah</label><input class="inp" name="kepsek_nip" value="' + esc(t.kepsek_nip || '') + '"></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', aksi: async () => { const d = nilaiForm(m.el); d.semester = d.semester || t.semester; d.id_ta = t.id_ta; const r = await API.tulis('ta.save', { data: d }, ['boot']); if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); await App.segarkanBoot(); App.navigasi(); } }] });
  },

  /* ---------- Sekolah, presensi, penilaian, kartu, pengingat */
  sekolah(el) {
    const st = S.boot.setting || {};
    const grup = [['Identitas sekolah', [['SEKOLAH_NAMA', 'Nama resmi'], ['SEKOLAH_SINGKAT', 'Nama singkat'], ['SEKOLAH_NPSN', 'NPSN'], ['SEKOLAH_KOTA', 'Kota (tanda tangan)'], ['SEKOLAH_ALAMAT', 'Alamat', 'penuh'], ['KOP_ATAS', 'Baris kop atas (pisahkan |)', 'penuh'], ['SEKOLAH_TELP', 'Telepon'], ['SEKOLAH_EMAIL', 'Email'], ['SEKOLAH_WEB', 'Situs web']]],
      ['Presensi', [['JAM_MASUK', 'Batas jam masuk', '', 'time'], ['TOLERANSI_MENIT', 'Toleransi terlambat (menit)', '', 'number'], ['JAM_PULANG', 'Jam pulang paling awal', '', 'time'], ['HARI_SEKOLAH', 'Hari sekolah (1=Senin … 6=Sabtu)'], ['BATAS_ALPA', 'Batas Alpa → surat peringatan', '', 'number'], ['AUTO_ALPA', 'Alpa otomatis pukul 16.00', '', ['TIDAK', 'YA']], ['NOTIF_EMAIL', 'Email ke wali kelas bila melewati batas', '', ['TIDAK', 'YA']], ['FOTO_SIMPAN_HARI', 'Masa simpan foto presensi (hari, 0=selamanya)', '', 'number']]],
      ['Penilaian', [['BOBOT_TP', 'Bobot rata-rata TP (%)', '', 'number'], ['BOBOT_SLM', 'Bobot sumatif lingkup materi (%)', '', 'number'], ['BOBOT_SAS', 'Bobot sumatif akhir semester (%)', '', 'number'], ['JUMLAH_TP', 'Jumlah kolom TP minimal', '', 'number']]],
      ['Kartu pelajar & dokumen', [['KARTU_FORMAT', 'Isi barcode', '', ['NISN', 'SBT4-NIS']], ['KARTU_BERLAKU', 'Masa berlaku'], ['KARTU_TATA_TERTIB', 'Tata tertib (pisahkan |)', 'penuh'], ['VERIFIKASI_URL', 'Alamat halaman verifikasi dokumen', 'penuh']]],
      ['Banner pengingat dashboard', [['PENGINGAT_LABEL', 'Label'], ['PENGINGAT_TOMBOL', 'Teks tombol'], ['PENGINGAT_TEKS', 'Teks pengingat', 'penuh'], ['PENGINGAT_LINK', 'Halaman tujuan', '', [['nilai', 'Penilaian'], ['jadwal', 'Jadwal'], ['presensi', 'Presensi'], ['cp', 'Analisis CP'], ['cetak', 'Pusat Cetak']]]]]];
    if (!st.VERIFIKASI_URL) st.VERIFIKASI_URL = location.origin + location.pathname.replace(/[^/]*$/, '') + 'verifikasi.html';
    const fld = (f) => { const v = st[f[0]] || ''; const lbl = '<label>' + f[1] + '</label>'; let inp; if (Array.isArray(f[3])) inp = '<select class="inp" name="' + f[0] + '">' + UI.opsi(f[3], v) + '</select>'; else inp = '<input class="inp" name="' + f[0] + '" type="' + (f[3] || 'text') + '" value="' + esc(v) + '">'; return '<div class="field ' + (f[2] || '') + '">' + lbl + inp + '</div>'; };
    el.innerHTML = '<form id="stForm" onsubmit="return false"><div class="grid g2" style="align-items:start">' + grup.map((g, i) => '<section class="kartu"' + (i === 0 ? ' style="grid-row:span 2"' : '') + '><div class="kartu-h"><h2>' + g[0] + '</h2></div><div class="form-grid">' + g[1].map(fld).join('') + (i === 0 ? '<div class="field penuh"><label>Logo sekolah (PNG/JPG, dikecilkan otomatis)</label><div class="baris-aksi"><span class="logo" style="width:64px;height:64px" id="stLogoPrev">' + (st.LOGO_URL ? '<img src="' + esc(st.LOGO_URL) + '">' : ic('school')) + '</span><input type="file" accept="image/*" id="stLogo" class="inp" style="flex:1;padding-top:12px"><button type="button" class="btn btn-ghost btn-kecil" id="stLogoHapus">Hapus</button></div><input type="hidden" name="LOGO_URL" value="' + esc(st.LOGO_URL || '') + '"></div>' : '') + '</div></section>').join('') + '</div>' +
      '<div class="baris-aksi" style="justify-content:flex-end;margin-top:20px;position:sticky;bottom:90px"><button class="btn btn-utama" id="stSimpan">' + ic('save') + 'Simpan Pengaturan</button></div></form>';
    $('#stLogo').onchange = async (e) => { try { const d = await bacaFileGambar(e.target.files[0], 240, 40000); $('[name=LOGO_URL]').value = d; $('#stLogoPrev').innerHTML = '<img src="' + d + '">'; } catch (er) { UI.galat(er); } };
    $('#stLogoHapus').onclick = () => { $('[name=LOGO_URL]').value = ''; $('#stLogoPrev').innerHTML = ic('school'); };
    $('#stSimpan').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      const d = nilaiForm($('#stForm'));
      if (Number(d.BOBOT_TP) + Number(d.BOBOT_SLM) + Number(d.BOBOT_SAS) !== 100) throw new Error('Jumlah bobot TP + SLM + SAS harus 100%.');
      const r = await API.tulis('setting.save', { data: d }, ['boot', 'dashboard']); if (!r.success) throw new Error(r.message);
      UI.toast('Tersimpan', r.message); await App.segarkanBoot();
    });
  },

  /* ---------- Konfigurasi AI (kunci tidak pernah dikirim utuh ke browser) */
  ai(el) {
    el.innerHTML = '<div id="aiIsi">' + UI.sk(6) + '</div>';
    API.swr('ai.config', {}, (c) => {
      const kunci = [['GEMINI_API_KEY', 'Google Gemini', 'gemini'], ['GROQ_API_KEY', 'Groq', 'groq'], ['OPENROUTER_API_KEY', 'OpenRouter', 'openrouter']];
      $('#aiIsi').innerHTML = '<div class="grid g2" style="align-items:start"><section class="kartu"><div class="kartu-h"><div><h2>Kunci API</h2><p>Disimpan di Script Properties server. Kosongkan = tidak berubah, ketik __HAPUS__ untuk menghapus.</p></div>' + ic('key', 'teal') + '</div><div class="grid" style="gap:16px">' +
        kunci.map((k) => '<div class="field"><label>' + k[1] + ' ' + (c.kunci[k[0]].ada ? '<span class="chip cyan" style="height:22px;font-size:11px">' + esc(c.kunci[k[0]].samaran) + '</span>' : '<span class="chip abu" style="height:22px;font-size:11px">belum diisi</span>') + '</label><div class="baris-aksi"><input class="inp" type="password" autocomplete="off" data-k="' + k[0] + '" placeholder="Tempel kunci baru…" style="flex:1"><button class="btn btn-garis btn-kecil" data-tes="' + k[2] + '">Tes</button></div></div>').join('') + '</div></section>' +
        '<section class="kartu"><div class="kartu-h"><div><h2>Penyedia & Model</h2><p>Failover: bila penyedia utama gagal/kuota habis, sistem otomatis mencoba penyedia lain yang kuncinya terisi.</p></div></div><div class="form-grid"><div class="field"><label>Penyedia utama</label><select class="inp" id="aiP">' + UI.opsi([['gemini', 'Gemini'], ['groq', 'Groq'], ['openrouter', 'OpenRouter']], c.penyedia) + '</select></div><div class="field"><label>Failover</label><select class="inp" id="aiF">' + UI.opsi(['YA', 'TIDAK'], c.failover) + '</select></div>' +
        '<div class="field penuh"><label>Model Gemini</label><input class="inp" id="aiMg" value="' + esc(c.model.gemini) + '"></div><div class="field penuh"><label>Model Groq</label><input class="inp" id="aiMq" value="' + esc(c.model.groq) + '"></div><div class="field penuh"><label>Model OpenRouter</label><input class="inp" id="aiMo" value="' + esc(c.model.openrouter) + '"></div></div><button class="btn btn-utama btn-lebar" id="aiSimpan" style="margin-top:20px">' + ic('save') + 'Simpan Konfigurasi AI</button></section></div>';
      $$('[data-tes]').forEach((b) => b.onclick = () => prosesTombol(b, async () => { const r = await API.tulis('ai.tes', { penyedia: b.dataset.tes }); UI.toast(r.success ? 'Terhubung' : 'Gagal', r.message, r.success ? '' : 'err'); }));
      $('#aiSimpan').onclick = (e) => prosesTombol(e.currentTarget, async () => {
        const k = {}; $$('[data-k]').forEach((i) => { if (i.value.trim()) k[i.dataset.k] = i.value.trim(); });
        const r = await API.tulis('ai.save', { kunci: k, penyedia: $('#aiP').value, failover: $('#aiF').value, model: { gemini: $('#aiMg').value, groq: $('#aiMq').value, openrouter: $('#aiMo').value } }, ['ai.']);
        if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); this.ai(el);
      });
    }, { ttl: 0, simpan: false }).catch((e) => { $('#aiIsi').innerHTML = UI.kosong(e.message); });
  },

  /* ---------- Template Google Docs (doc engine) */
  template(el) {
    el.innerHTML = '<div class="grid g2" style="align-items:start"><section class="kartu"><div class="kartu-h"><div><h2>Pindai Template Google Docs</h2><p>Desain sendiri kop & format rapor/surat di Google Docs dengan penanda {{NAMA}}, {{NISN}}, {{KELAS}}, {{QR}}, baris tabel {{#NILAI.mapel}} {{#NILAI.akhir}} {{#NILAI.deskripsi}}.</p></div></div>' +
      '<div class="field"><label>URL / ID Google Docs</label><input class="inp" id="tpUrl" placeholder="https://docs.google.com/document/d/…"></div><button class="btn btn-utama" id="tpPindai" style="margin-top:14px">' + ic('document_scanner') + 'Pindai penanda</button><div id="tpHasil" style="margin-top:16px"></div></section>' +
      '<section class="kartu tabel"><div class="kartu-h"><div><h2>Template Tersimpan</h2><p>Dipakai untuk menerbitkan dokumen langsung ke Drive (PDF ber-QR).</p></div></div><div id="tpTbl">' + UI.sk(4) + '</div></section></div>' +
      '<section class="kartu" style="margin-top:20px"><div class="kartu-h"><div><h2>Daftar penanda yang tersedia untuk rapor</h2></div></div><p class="muted" style="line-height:2">{{NAMA}} {{NIS}} {{NISN}} {{KELAS}} {{FASE}} {{KONSENTRASI}} {{SEMESTER}} {{TAHUN}} {{WALI}} {{NIP_WALI}} {{KEPSEK}} {{NIP_KEPSEK}} {{TANGGAL_RAPOR|tanggal}} {{SAKIT}} {{IZIN}} {{ALPA}} {{CATATAN}} {{KEPUTUSAN}} {{KOKURIKULER}} {{SEKOLAH_NAMA}} {{SEKOLAH_ALAMAT}} {{KODE_VERIFIKASI}} {{QR}} · baris berulang: {{#NILAI.no}} {{#NILAI.mapel}} {{#NILAI.akhir}} {{#NILAI.deskripsi}} · pengubah: |kapital |kecil |judul |tanggal |bawaan:teks</p></section>';
    let scan = null;
    $('#tpPindai').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      const r = await API.tulis('de.pindai', { file_id: $('#tpUrl').value }); if (!r.success) throw new Error(r.message); scan = r.data;
      $('#tpHasil').innerHTML = '<p><b>' + esc(scan.nama) + '</b> · ' + scan.bidang.length + ' penanda</p><div class="baris-aksi" style="margin-bottom:14px">' + scan.bidang.map((b) => '<span class="chip ' + (b.blok ? 'ungu' : 'cyan') + '">' + esc(b.kunci) + '</span>').join('') + '</div><div class="form-grid"><div class="field"><label>Kode</label><input class="inp" id="tpKode" value="RAPOR"></div><div class="field"><label>Jenis</label><select class="inp" id="tpJenis">' + UI.opsi(['rapor', 'leger', 'kartu', 'lain'], 'rapor') + '</select></div><div class="field penuh"><label>Nama</label><input class="inp" id="tpNama" value="' + esc(scan.nama) + '"></div></div><button class="btn btn-utama" id="tpSimpan" style="margin-top:14px">' + ic('save') + 'Simpan template</button>';
      $('#tpSimpan').onclick = (ev) => prosesTombol(ev.currentTarget, async () => { const x = await API.tulis('de.simpan', { kode: $('#tpKode').value, nama: $('#tpNama').value, jenis: $('#tpJenis').value, file_id: scan.file_id, bidang: scan.bidang }, ['de.']); if (!x.success) throw new Error(x.message); UI.toast('Tersimpan', x.message); muat(); });
    });
    const muat = () => API.swr('de.templates', {}, (d) => {
      const t = UI.tabel($('#tpTbl'), { satuan: 'template', perHal: 0, kosong: 'Belum ada template', kolom: [{ k: 'kode', label: 'Kode', render: (r) => '<b>' + esc(r.kode) + '</b>' }, { k: 'nama', label: 'Nama' }, { k: 'jenis', label: 'Jenis', render: (r) => '<span class="chip ungu">' + esc(r.jenis) + '</span>' }, { label: '', cls: 'r', sort: false, render: (r) => r.jenis === 'rapor' ? '<button class="btn btn-garis btn-kecil" data-aksi="terbit">' + ic('send') + 'Terbitkan rapor</button>' : '' }], aksi: (a, r) => this.terbitTemplate(r) });
      t.set(d);
    }, { ttl: 0, simpan: false }).catch((e) => { $('#tpTbl').innerHTML = UI.kosong(e.message); });
    muat();
  },
  terbitTemplate(tpl) {
    const m = UI.modal({ judul: 'Terbitkan Rapor dari Template', sub: tpl.nama, isi: '<div class="form-grid"><div class="field"><label>Kelas</label><select class="inp" id="ttK">' + UI.opsiKelas((S.M.kelasUrut[0] || {}).id_kelas) + '</select></div><div class="field"><label>Siswa</label><select class="inp" id="ttS"></select></div></div><p class="muted kecil" id="ttInfo">PDF dibuat dari salinan template (master tidak diubah) dan disimpan ke Dokumen Resmi/Rapor.</p>',
      tombol: [{ teks: 'Batal' }, { teks: 'Terbitkan', kelas: 'btn-utama', ikon: 'send', aksi: async () => {
        const l = await API.swr('rapor.get', { id_kelas: $('#ttK', m.el).value }, () => { }, { ttl: 30, simpan: false });
        const pilih = $('#ttS', m.el).value === '' ? l : l.filter((r) => r.siswa.id_siswa === $('#ttS', m.el).value);
        for (let i = 0; i < pilih.length; i++) {
          const r = pilih[i]; $('#ttInfo', m.el).textContent = 'Menerbitkan ' + (i + 1) + '/' + pilih.length + ': ' + r.siswa.nama + '…';
          const data = { NAMA: r.siswa.nama, NIS: r.siswa.nis, NISN: r.siswa.nisn, KELAS: r.kelas.nama, FASE: r.kelas.fase, KONSENTRASI: r.kelas.konsentrasi, SEMESTER: r.ta.semester, TAHUN: r.ta.tahun, WALI: r.wali.nama, NIP_WALI: r.wali.nip, KEPSEK: r.ta.kepsek_nama, NIP_KEPSEK: r.ta.kepsek_nip, TANGGAL_RAPOR: r.ta.tgl_rapor || hariIni(),
            SAKIT: r.hadir.S, IZIN: r.hadir.I, ALPA: r.hadir.A, CATATAN: r.catatan.catatan_wali, KEPUTUSAN: r.catatan.keputusan, KOKURIKULER: r.catatan.kokurikuler, NILAI: r.nilai.map((n, j) => ({ no: j + 1, mapel: n.mapel, akhir: n.akhir, deskripsi: n.deskripsi })) };
          let qr = ''; try { qr = await qrPng(location.origin); } catch (e) { }
          const x = await API.tulis('de.render', { id: tpl.id, data, judul: 'Rapor ' + r.kelas.nama + ' - ' + r.siswa.nama, ref: r.siswa.id_siswa + '|' + r.ta.id_ta, qr }, ['dokumen.']);
          if (!x.success) throw new Error(x.message);
        }
        UI.toast('Diterbitkan', pilih.length + ' rapor tersimpan di Drive.');
      } }] });
    const isi = () => { $('#ttS', m.el).innerHTML = '<option value="">Semua siswa</option>' + Object.values(S.M.siswa).filter((x) => x.id_kelas === $('#ttK', m.el).value && x.status === 'Aktif').map((x) => '<option value="' + x.id_siswa + '">' + esc(x.nama_siswa) + '</option>').join(''); };
    $('#ttK', m.el).onchange = isi; isi();
  },

  /* ---------- Audit log */
  audit(el) {
    el.innerHTML = '<section class="kartu tabel"><div class="kartu-h"><div><h2>Audit Log</h2><p>Setiap perubahan nilai, presensi, data, dan akun tercatat (pengguna, waktu, nilai sebelum/sesudah). Rahasia otomatis disamarkan.</p></div><div class="inp-ikon" style="min-width:260px">' + ic('search') + '<input class="inp kecil" id="auQ" placeholder="Cari…" style="padding-left:48px"></div></div><div id="auTbl">' + UI.sk(8) + '</div></section>';
    API.swr('audit.list', { limit: 500 }, (d) => {
      const t = UI.tabel($('#auTbl'), { satuan: 'catatan', perHal: 20, cari: (r) => [r.user, r.aksi, r.entitas, r.id_ref, r.sesudah].join(' '), kolom: [{ k: 'waktu', label: 'Waktu', render: (r) => '<span class="num w">' + esc(waktuRelatif(r.waktu)) + '</span>' }, { k: 'user', label: 'Pengguna', render: (r) => esc(r.user) + '<br><small class="muted">' + esc(r.role) + '</small>' }, { k: 'aksi', label: 'Aksi', render: (r) => '<span class="chip ' + (/HAPUS|BATAL/.test(r.aksi) ? 'pink' : /LOGIN|LIHAT/.test(r.aksi) ? 'abu' : 'cyan') + '">' + esc(r.aksi) + '</span>' }, { k: 'entitas', label: 'Data', render: (r) => esc(r.entitas) + '<br><small class="muted">' + esc(String(r.id_ref).slice(0, 40)) + '</small>' }, { label: 'Detail', sort: false, render: (r) => r.sebelum || r.sesudah ? '<button class="btn btn-ghost btn-kecil" data-aksi="d">Lihat</button>' : '' }],
        aksi: (a, r) => UI.modal({ judul: r.aksi + ' · ' + r.entitas, sub: r.user + ' · ' + r.waktu, lebar: true, isi: '<div class="grid g2"><div><div class="label">Sebelum</div><pre style="white-space:pre-wrap;font-size:12px;background:#fff;border-radius:12px;padding:12px">' + esc(JSON.stringify(json(r.sebelum), null, 2)) + '</pre></div><div><div class="label">Sesudah</div><pre style="white-space:pre-wrap;font-size:12px;background:#fff;border-radius:12px;padding:12px">' + esc(JSON.stringify(json(r.sesudah), null, 2)) + '</pre></div></div>' }) });
      const json = (s) => { try { return JSON.parse(s); } catch (e) { return s || '-'; } };
      t.set(d); $('#auQ').oninput = debounce((e) => t.cari(e.target.value), 150);
    }, { ttl: 0, simpan: false }).catch((e) => { $('#auTbl').innerHTML = UI.kosong(e.message); });
  },

  /* ---------- Sistem & migrasi */
  sistem(el) {
    el.innerHTML = '<div class="grid g2" style="align-items:start"><section class="kartu" id="siInfo">' + UI.sk(6) + '</section><section class="kartu"><div class="kartu-h"><div><h2>Migrasi dari Spreadsheet Lama</h2><p>Spreadsheet lama hanya DIBACA. Pencocokan berdasarkan nama kolom; aman diulang (upsert) untuk sinkronisasi sebelum peralihan.</p></div>' + ic('move_down', 'teal') + '</div><div class="field"><label>URL / ID spreadsheet lama (akun Google yang sama)</label><input class="inp" id="mgSrc" placeholder="https://docs.google.com/spreadsheets/d/…"></div><div class="baris-aksi" style="margin-top:14px"><button class="btn btn-garis" id="mgPindai">' + ic('search') + 'Pindai (dry-run)</button><button class="btn btn-utama" id="mgJalan">' + ic('play_arrow') + 'Jalankan migrasi</button></div><div id="mgHasil" style="margin-top:16px"></div><p class="muted kecil">Sheet yang dibaca: Kelas, Guru, Mapel, Siswa (kolom sesuai skema: nama_kelas, nip, nama_guru, kode_mapel, nis, nisn, nama_siswa, …).</p></section></div>';
    API.swr('sistem.info', {}, (d) => {
      $('#siInfo').innerHTML = '<div class="kartu-h"><div><h2>Info Sistem</h2><p>Versi backend ' + esc(d.versi) + '</p></div><button class="btn btn-garis btn-kecil" id="siCache">' + ic('cleaning_services') + 'Reset cache server</button></div><div class="baris-aksi" style="margin-bottom:16px">' + (d.spreadsheet ? '<a class="btn btn-ghost btn-kecil" target="_blank" rel="noopener" href="' + esc(d.spreadsheet) + '">' + ic('table') + 'Database</a>' : '') + (d.presensi ? '<a class="btn btn-ghost btn-kecil" target="_blank" rel="noopener" href="' + esc(d.presensi) + '">' + ic('event_note') + 'Presensi TA ini</a>' : '') + (d.folder ? '<a class="btn btn-ghost btn-kecil" target="_blank" rel="noopener" href="' + esc(d.folder) + '">' + ic('folder') + 'Folder Drive</a>' : '') + '</div>' +
        '<table class="tbl"><tbody>' + Object.entries(d.baris).map(([k, n]) => '<tr><td>' + esc(k) + '</td><td class="r num tebal">' + angka(n, 0) + ' baris</td></tr>').join('') + '<tr><td>Antrean foto gagal unggah</td><td class="r num">' + d.antrianFoto + '</td></tr><tr><td>Pemicu otomatis</td><td class="r kecil">' + esc(d.triggers.join(', ') || '-') + '</td></tr></tbody></table>';
      $('#siCache').onclick = (e) => prosesTombol(e.currentTarget, async () => { const r = await API.tulis('cache.reset', {}, ['']); UI.toast(r.success ? 'Selesai' : 'Gagal', r.message, r.success ? '' : 'err'); });
    }, { ttl: 0, simpan: false }).catch((e) => { $('#siInfo').innerHTML = UI.kosong(e.message); });
    const tampil = (h) => '<table class="tbl"><thead><tr><th>Sheet</th><th class="c">Baru</th><th class="c">Diperbarui</th><th class="c">Dilewati</th></tr></thead><tbody>' + h.map((r) => '<tr><td><b>' + esc(r.name) + '</b></td>' + (r.ada ? '<td class="c teal tebal">' + r.insert + '</td><td class="c">' + r.update + '</td><td class="c muted">' + r.skip + '</td>' : '<td colspan="3" class="c muted">sheet tidak ada</td>') + '</tr>').join('') + '</tbody></table>';
    $('#mgPindai').onclick = (e) => prosesTombol(e.currentTarget, async () => { const r = await API.tulis('migrasi.pindai', { sumber: $('#mgSrc').value }); if (!r.success) throw new Error(r.message); $('#mgHasil').innerHTML = '<p>Sumber: <b>' + esc(r.data.sumber) + '</b></p>' + tampil(r.data.hasil); });
    $('#mgJalan').onclick = (e) => prosesTombol(e.currentTarget, async () => { if (!await UI.konfirm('Jalankan migrasi', 'Tulis data dari spreadsheet lama ke database SIAKAD? Spreadsheet lama tidak diubah.', 'Jalankan')) return; const r = await API.tulis('migrasi.jalankan', { sumber: $('#mgSrc').value }, ['boot']); if (!r.success) throw new Error(r.message); $('#mgHasil').innerHTML = tampil(r.data); UI.toast('Migrasi selesai', r.message); await App.segarkanBoot(); });
  }
};
