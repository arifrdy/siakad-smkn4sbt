/* hal-akademik.js — Analisis CP berbasis AI (TP & ATP, tabel dapat disunting, Bank ATP), Penilaian & Rapor Kurikulum Merdeka
   (input nilai TP/SLM/SAS + nilai akhir otomatis, deskripsi capaian, catatan wali, pratinjau rapor A4, validasi kepsek), Laporan & Statistik. */
'use strict';

/* ======================= ANALISIS CP AI ======================= */
HAL.cp = {
  contoh: { E: 'Pada akhir fase E, peserta didik mampu menerapkan konsep dasar algoritma pemrograman, struktur data sederhana, serta penggunaan bahasa pemrograman terstruktur untuk menyelesaikan permasalahan logika dan komputasi secara sistematis.', F: 'Pada akhir fase F, peserta didik mampu merancang, membangun, dan menguji aplikasi berbasis web dan perangkat bergerak dengan memperhatikan prinsip rekayasa perangkat lunak, keamanan data, serta kebutuhan pengguna di dunia kerja.' },
  ampuSaya() {
    if (peran('superadmin', 'kurikulum', 'admin', 'kepsek')) return S.boot.ampu || [];
    return (S.profil.ampu || []).map((a) => S.M.ampu[a]).filter(Boolean);
  },
  render(v) {
    const bisa = peran('superadmin', 'kurikulum') || (S.profil.ampu || []).length > 0;
    App.kepala({ sapa: 'Kurikulum Merdeka • Perangkat Ajar Cerdas', judul: 'Analisis CP Berbasis AI' });
    this.fase = this.fase || 'E'; this.rows = this.rows || [];
    const ampu = this.ampuSaya();
    v.innerHTML = '<div class="grid" style="grid-template-columns:minmax(0,.85fr) minmax(0,1.25fr);align-items:start" id="cpGrid">' +
      '<section class="kartu"><div style="display:flex;gap:14px;margin-bottom:22px"><div class="tile ungu" style="width:44px;height:44px;border-radius:12px">' + ic('edit_document') + '</div><div><h2 style="margin:0;font-size:18px;font-weight:500">Input Capaian Pembelajaran</h2><p class="muted" style="margin:4px 0 0">Tempelkan teks CP resmi untuk diurai menjadi TP & ATP</p></div></div>' +
      '<div class="field"><label>Pilih Fase</label><div class="pills penuh" id="cpFase"><button data-f="E">Fase E (Kelas X)</button><button data-f="F">Fase F (Kelas XI–XII)</button></div></div>' +
      '<div class="field" style="margin-top:18px"><label>Mata Pelajaran</label><select class="inp" id="cpAmpu">' + UI.opsiAmpu(ampu, this.ampu, ampu.length ? undefined : '— belum ada pembagian mengajar —') + '</select></div>' +
      '<div class="field" style="margin-top:18px"><label>Total alokasi (JP, opsional)</label><input class="inp" type="number" id="cpJp" value="' + (this.jp || '') + '" placeholder="mis. 72"></div>' +
      '<div class="field" style="margin-top:18px"><div style="display:flex;justify-content:space-between;gap:10px"><label>Teks Capaian Pembelajaran (CP)</label><a href="#" id="cpContoh" class="kecil tebal">Gunakan Contoh CP</a></div><textarea class="inp" id="cpTeks" rows="9" placeholder="Tempel teks CP di sini…">' + esc(this.teks || '') + '</textarea></div>' +
      '<button class="btn btn-utama btn-lebar" id="cpAnalisis" style="margin-top:24px"' + (bisa ? '' : ' disabled') + '>' + ic('auto_awesome') + 'Analisis dengan AI</button><p class="muted kecil c" id="cpPenyedia" style="margin:10px 0 0"></p></section>' +
      '<section class="kartu"><div class="kartu-h"><div style="display:flex;gap:14px"><div class="tile teal" style="width:44px;height:44px;border-radius:12px">' + ic('table_chart') + '</div><div><h2>Hasil Pemetaan TP & ATP</h2><p>Klik langsung pada sel tabel untuk menyunting teks</p></div></div>' + (bisa ? '<button class="btn btn-utama" id="cpSimpan">' + ic('bookmark_add') + 'Simpan ke Bank ATP</button>' : '') + '</div>' +
      '<div class="baris-aksi" id="cpChips" style="margin-bottom:16px"></div><div class="kartu rapat" style="background:rgba(255,255,255,.55);padding:0;overflow:hidden"><div class="tbl-wrap" id="cpTbl"></div></div>' +
      '<div class="baris-aksi" style="margin-top:14px;justify-content:space-between"><button class="btn btn-ghost btn-kecil" id="cpBaris">' + ic('add') + 'Tambah baris</button>' + UI.tombolUnduh('cpU') + '</div></section></div>' +
      '<section class="kartu tabel" style="margin-top:20px"><div class="kartu-h"><div><h2>Riwayat Bank ATP</h2><p>Hasil tersimpan per mapel & fase. Klik untuk membuka dan menyunting.</p></div></div><div id="cpRiw">' + UI.sk(3) + '</div></section>';
    if (window.innerWidth <= 1100) $('#cpGrid').style.gridTemplateColumns = 'minmax(0,1fr)';
    const atur = () => { $$('#cpFase button').forEach((b) => b.classList.toggle('aktif', b.dataset.f === this.fase)); this.chip(); };
    $$('#cpFase button').forEach((b) => b.onclick = () => { this.fase = b.dataset.f; atur(); });
    $('#cpAmpu').onchange = () => { this.ampu = $('#cpAmpu').value; const k = S.M.kelas[(S.M.ampu[this.ampu] || {}).id_kelas]; if (k && k.fase) this.fase = k.fase; atur(); };
    if (!this.ampu && ampu[0]) { this.ampu = $('#cpAmpu').value; const k = S.M.kelas[(S.M.ampu[this.ampu] || {}).id_kelas]; if (k) this.fase = k.fase || 'E'; }
    $('#cpJp').oninput = (e) => { this.jp = e.target.value; this.chip(); };
    $('#cpTeks').oninput = (e) => { this.teks = e.target.value; };
    $('#cpContoh').onclick = (e) => { e.preventDefault(); this.teks = this.contoh[this.fase]; $('#cpTeks').value = this.teks; };
    $('#cpAnalisis').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      const a = S.M.ampu[$('#cpAmpu').value] || {};
      const r = await API.tulis('cp.analisis', { fase: this.fase, kode_mapel: a.kode_mapel, nama_mapel: a.nama_mapel, teks: $('#cpTeks').value, jp: $('#cpJp').value }, []);
      if (!r.success) throw new Error(r.message);
      this.rows = r.data.rows; this.gambarTabel(); this.chip();
      $('#cpPenyedia').textContent = 'Dianalisis oleh ' + r.data.penyedia + (r.cached ? ' (hasil cache)' : '') + '. Periksa & sunting sebelum disimpan.';
      UI.toast('Analisis selesai', this.rows.length + ' tujuan pembelajaran dihasilkan.');
    });
    if (bisa) $('#cpSimpan').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      this.ambilTabel();
      if (!$('#cpAmpu').value) throw new Error('Pilih mata pelajaran.');
      const r = await API.tulis('cp.save', { id_ampu: $('#cpAmpu').value, fase: this.fase, teks: $('#cpTeks').value, rows: this.rows }, ['cp.', 'nilai.', 'dashboard']);
      if (!r.success) throw new Error(r.message); UI.toast('Tersimpan', r.message); this.muatRiwayat();
    });
    $('#cpBaris').onclick = () => { this.ambilTabel(); this.rows.push({ elemen: '', konten: '', kompetensi: '', kalimat_tp: 'Peserta didik mampu …', atp: '', alokasi_jp: '' }); this.gambarTabel(); };
    const hd = ['No', 'Elemen', 'Konten', 'Kompetensi', 'Kalimat TP', 'ATP', 'JP'];
    const baris = () => { this.ambilTabel(); return this.rows.map((r, i) => [i + 1, r.elemen, r.konten, r.kompetensi, r.kalimat_tp, r.atp, r.alokasi_jp]); };
    const nm = () => 'ATP ' + ((S.M.ampu[$('#cpAmpu').value] || {}).nama_mapel || '') + ' Fase ' + this.fase;
    $('#cpUX').onclick = () => eksporXlsx(nm(), hd, baris(), nm());
    $('#cpUP').onclick = () => UI.pdfTabel(nm(), hd, baris(), namaKelas((S.M.ampu[$('#cpAmpu').value] || {}).id_kelas));
    atur(); this.gambarTabel(); this.muatRiwayat();
  },
  chip() {
    const a = S.M.ampu[this.ampu] || {}, jp = this.rows.reduce((s, r) => s + (Number(r.alokasi_jp) || 0), 0) || this.jp || 0;
    $('#cpChips').innerHTML = '<span class="chip"><i class="dot"></i>Fase ' + this.fase + '</span>' + (a.nama_mapel ? '<span class="chip ungu">' + esc(a.nama_mapel) + '</span>' : '') + '<span class="chip putih">Total Alokasi: <b style="margin-left:4px">' + esc(jp) + ' JP</b></span>';
  },
  gambarTabel() {
    const ed = (i, k, v, cls) => '<td contenteditable="true" data-i="' + i + '" data-k="' + k + '" class="' + (cls || '') + '" style="min-width:' + ({ kalimat_tp: 240, atp: 130, elemen: 140 }[k] || 110) + 'px;line-height:1.6;outline:none">' + esc(v) + '</td>';
    $('#cpTbl').innerHTML = '<table class="tbl"><thead><tr><th>Elemen</th><th>Konten</th><th>Kompetensi</th><th>Kalimat TP</th><th>ATP</th><th>JP</th><th></th></tr></thead><tbody>' +
      (this.rows.length ? this.rows.map((r, i) => '<tr style="vertical-align:top">' + ed(i, 'elemen', r.elemen, 'teal') + ed(i, 'konten', r.konten) + ed(i, 'kompetensi', r.kompetensi) + ed(i, 'kalimat_tp', r.kalimat_tp) + ed(i, 'atp', r.atp) + ed(i, 'alokasi_jp', r.alokasi_jp, 'c num') + '<td><button class="aksi-ikon merah" data-hapus="' + i + '">' + ic('delete') + '</button></td></tr>').join('')
        : '<tr><td colspan="7">' + UI.kosong('Hasil analisis AI akan tampil di sini', 'psychology') + '</td></tr>') + '</tbody></table>';
    $$('#cpTbl [data-hapus]').forEach((b) => b.onclick = () => { this.ambilTabel(); this.rows.splice(Number(b.dataset.hapus), 1); this.gambarTabel(); this.chip(); });
    $$('#cpTbl [contenteditable]').forEach((c) => { c.onfocus = () => { c.style.background = '#fff'; }; c.onblur = () => { c.style.background = ''; this.ambilTabel(); this.chip(); }; });
  },
  ambilTabel() { $$('#cpTbl [contenteditable]').forEach((c) => { const r = this.rows[c.dataset.i]; if (r) r[c.dataset.k] = c.innerText.trim(); }); },
  muatRiwayat() {
    API.swr('cp.list', {}, (d) => {
      const el = $('#cpRiw'); if (!el) return;
      const ampuSaya = new Set(this.ampuSaya().map((a) => a.id_ampu));
      const list = d.riwayat.filter((g) => ampuSaya.has(g.id_ampu) || peran('superadmin', 'kurikulum', 'kepsek', 'admin'));
      const t = UI.tabel(el, { satuan: 'bank ATP', perHal: 8, kosong: 'Belum ada ATP tersimpan', kolom: [
        { label: 'Kelas · Mapel', render: (g) => { const a = S.M.ampu[g.id_ampu] || {}; return '<b>' + esc(a.nama_mapel || g.kode_mapel) + '</b><br><small class="muted">' + esc(namaKelas(a.id_kelas)) + ' · ' + esc(a.nama_guru || '') + '</small>'; } },
        { k: 'fase', label: 'Fase', cls: 'c', render: (g) => '<span class="chip">Fase ' + esc(g.fase) + '</span>' }, { k: 'jumlah', label: 'TP', cls: 'c num' }, { k: 'jp', label: 'JP', cls: 'c num' },
        { k: 'dibuat', label: 'Disimpan', cls: 'sembunyi-hp', render: (g) => esc(waktuRelatif(g.dibuat)) + '<br><small class="muted">' + esc(g.oleh) + '</small>' },
        { label: '', cls: 'r w', sort: false, render: () => '<button class="btn btn-garis btn-kecil" data-aksi="buka">Buka</button>' }],
        aksi: (a, g) => { const rows = d.rows.filter((r) => r.id_ampu === g.id_ampu && r.fase === g.fase); this.ampu = g.id_ampu; this.fase = g.fase; this.rows = rows.map((r) => ({ elemen: r.elemen, konten: r.konten, kompetensi: r.kompetensi, kalimat_tp: r.kalimat_tp, atp: r.atp, alokasi_jp: r.alokasi_jp })); this.teks = (rows.find((r) => r.teks_cp) || {}).teks_cp || ''; this.render($('#view')); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
      t.set(list);
    }, { ttl: 60 }).catch((e) => { $('#cpRiw').innerHTML = UI.kosong(e.message); });
  }
};

/* ======================= PENILAIAN & RAPOR ======================= */
HAL.nilai = {
  prefetch() { if (S.profil.role === 'siswa') API.prefetch('rapor.get', {}, 120); },
  tabSaya() {
    const t = [];
    if (peran('superadmin', 'admin', 'kurikulum', 'kepsek') || (S.profil.ampu || []).length) t.push(['input', 'Input Nilai']);
    if (isWali() || peran('superadmin')) t.push(['catatan', 'Catatan Wali']);
    t.push(['rapor', 'Pratinjau Rapor']);
    if (peran('superadmin', 'kepsek')) t.push(['validasi', 'Validasi']);
    return t;
  },
  render(v, prm) {
    if (S.profil.role === 'siswa') return this.raporSiswa(v);
    const tabs = this.tabSaya(); if (prm.tab) this.tab = prm.tab;
    if (!this.tab || !tabs.some((t) => t[0] === this.tab)) this.tab = tabs[0][0];
    const ta = S.M.ta, b = { tp: set('BOBOT_TP'), slm: set('BOBOT_SLM'), sas: set('BOBOT_SAS') };
    App.kepala({ sapa: '', judul: 'Penilaian & Rapor', sub: 'Kurikulum Merdeka • Semester ' + (ta.semester || '') + ' TA ' + (ta.tahun || '') });
    v.innerHTML = '<div class="baris-aksi" style="justify-content:space-between;margin-bottom:20px"><div class="pills" id="nTab">' + tabs.map((t) => '<button data-t="' + t[0] + '" class="' + (this.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>').join('') + '</div><span class="muted sembunyi-hp" style="display:inline-flex;gap:8px;align-items:center">' + ic('info') + 'Bobot TP (' + b.tp + '%) • Sumatif LM (' + b.slm + '%) • Sumatif Akhir (' + b.sas + '%)</span></div><div id="nIsi"></div>';
    $$('#nTab button').forEach((bt) => bt.onclick = () => { if (this.belumSimpan && !confirm('Ada nilai yang belum disimpan. Tinggalkan?')) return; this.belumSimpan = false; this.tab = bt.dataset.t; this.render(v, {}); });
    this[this.tab]($('#nIsi'), prm);
  },
  tinggalkan() { if (this.belumSimpan) UI.toast('Perhatian', 'Ada nilai yang belum disimpan pada halaman sebelumnya.', 'warn'); this.belumSimpan = false; },

  /* ---------- Input nilai */
  input(el) {
    const penuhBaca = peran('superadmin', 'admin', 'kurikulum', 'kepsek');
    const ampu = penuhBaca ? (S.boot.ampu || []) : (S.profil.ampu || []).map((a) => S.M.ampu[a]).filter(Boolean);
    const kelasIds = [...new Set(ampu.map((a) => a.id_kelas))];
    if (!this.iKelas || !kelasIds.includes(this.iKelas)) this.iKelas = kelasIds.sort((a, b) => urutKelas(namaKelas(a), namaKelas(b)))[0];
    el.innerHTML = '<section class="kartu" style="margin-bottom:20px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:end"><div class="form-grid" style="flex:1;min-width:260px;max-width:560px;grid-template-columns:1fr"><div class="field" style="max-width:240px"><label>Pilih Kelas</label><select class="inp" id="iKelas">' + UI.opsiKelas(this.iKelas, null, (k) => kelasIds.includes(k.id_kelas)) + '</select></div><div class="field"><label>Mata Pelajaran</label><select class="inp" id="iMapel"></select></div></div>' +
      '<div style="display:grid;gap:14px;justify-items:end"><span class="chip cyan" id="iStatus">' + ic('check_circle') + 'Tersimpan</span><div class="baris-aksi"><button class="btn btn-garis" id="iDesk">' + ic('auto_awesome') + 'Deskripsi</button><button class="btn btn-garis" id="iKirim">' + ic('send') + 'Kirim ke Wali Kelas</button><button class="btn btn-utama" id="iSimpan">' + ic('save') + 'Simpan</button></div></div></section>' +
      '<section class="kartu"><div class="kartu-h"><div><h2 id="iJudul">Daftar Nilai Siswa</h2><p>Klik pada kolom angka untuk mengubah nilai (skala 0–100). Nilai Akhir dihitung otomatis.</p></div><span class="chip putih" id="iJml">' + ic('group') + '0 Siswa Ditampilkan</span></div><div id="iTbl">' + UI.sk(8) + '</div></section>';
    const isiMapel = () => { const l = ampu.filter((a) => a.id_kelas === $('#iKelas').value); $('#iMapel').innerHTML = UI.opsi(l.map((a) => [a.id_ampu, a.nama_mapel + (penuhBaca && (S.profil.ampu || []).indexOf(a.id_ampu) < 0 ? ' (' + a.nama_guru + ')' : '')]), this.iAmpu); };
    $('#iKelas').onchange = () => { this.iKelas = $('#iKelas').value; isiMapel(); this.muatNilai(); };
    $('#iMapel').onchange = () => this.muatNilai();
    $('#iSimpan').onclick = (e) => prosesTombol(e.currentTarget, () => this.simpanNilai(false));
    $('#iKirim').onclick = (e) => prosesTombol(e.currentTarget, () => this.simpanNilai(true));
    $('#iDesk').onclick = () => this.deskripsi();
    isiMapel(); this.muatNilai();
  },
  muatNilai() {
    this.iAmpu = $('#iMapel').value;
    if (!this.iAmpu) { $('#iTbl').innerHTML = UI.kosong('Tidak ada mapel di kelas ini.'); return; }
    API.swr('nilai.get', { id_ampu: this.iAmpu }, (d) => { if (this.belumSimpan) return; this.dataNilai = d; this.gambarNilai(); }, { ttl: 20 }).catch((e) => { $('#iTbl').innerHTML = UI.kosong(e.message); });
  },
  gambarNilai() {
    const d = this.dataNilai, bisa = (S.profil.ampu || []).includes(d.ampu.id_ampu) || peran('superadmin'), b = d.bobot, n = d.kolomTp;
    $('#iJudul').textContent = 'Daftar Nilai Siswa — ' + d.kelas; $('#iJml').innerHTML = ic('group') + d.rows.length + ' Siswa Ditampilkan';
    ['iSimpan', 'iKirim', 'iDesk'].forEach((id) => { $('#' + id).hidden = !bisa; });
    const terkirim = d.rows.some((r) => r.status === 'terkirim');
    this.status(terkirim ? 'terkirim' : 'tersimpan');
    const inp = (i, k, v, j, kunci) => '<input class="inp angka" inputmode="numeric" data-i="' + i + '" data-k="' + k + '"' + (j !== undefined ? ' data-j="' + j + '"' : '') + ' value="' + esc(v === undefined || v === null ? '' : v) + '"' + (!bisa || kunci ? ' readonly tabindex="-1" style="background:transparent;border-color:transparent"' : '') + '>';
    $('#iTbl').innerHTML = '<div class="tbl-wrap"><table class="tbl tbl-nilai"><thead><tr><th>No</th><th>Nama Siswa</th>' + Array.from({ length: n }, (_, j) => '<th class="c" title="' + esc(d.tp[j] || '') + '">TP ' + (j + 1) + '</th>').join('') + '<th class="c">Sumatif Lingkup<br>Materi</th><th class="c">Sumatif Akhir</th><th class="c teal">Nilai Akhir</th><th class="c">Deskripsi</th></tr></thead><tbody>' +
      d.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td class="nama" style="min-width:200px"><b>' + esc(r.nama) + (r.kunci ? ' ' + ic('lock', 'kunci-ikon') : '') + '</b><small>NISN: ' + esc(r.nisn) + '</small></td>' + Array.from({ length: n }, (_, j) => '<td class="c">' + inp(i, 'tp', r.tp[j], j, r.kunci) + '</td>').join('') + '<td class="c">' + inp(i, 'slm', r.slm, undefined, r.kunci) + '</td><td class="c">' + inp(i, 'sas', r.sas, undefined, r.kunci) + '</td><td class="akhir num" id="ak' + i + '">' + esc(r.akhir === '' || r.akhir === undefined ? '-' : r.akhir) + '</td><td class="c"><button class="aksi-ikon" data-desk="' + i + '" title="' + esc(r.deskripsi || 'Belum ada deskripsi') + '">' + ic(r.deskripsi ? 'task_alt' : 'edit_note', r.deskripsi ? 'teal' : '') + '</button></td></tr>').join('') + '</tbody></table></div>' +
      (d.tp.length ? '<details style="margin-top:14px"><summary class="teal tebal" style="cursor:pointer">Lihat ' + d.tp.length + ' tujuan pembelajaran dari Bank ATP</summary><ol class="muted" style="line-height:1.8">' + d.tp.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol></details>' : '<p class="muted kecil" style="margin-top:14px">' + ic('info') + ' TP belum diambil dari Bank ATP. Simpan hasil Analisis CP AI agar judul TP tampil & deskripsi lebih spesifik.</p>');
    const hitung = (i) => {
      const r = d.rows[i], tps = r.tp.map(Number).filter((x, j) => r.tp[j] !== '' && r.tp[j] !== undefined && !isNaN(x));
      const avg = tps.length ? tps.reduce((a, c) => a + c, 0) / tps.length : null;
      const komp = [[avg, Number(b.tp)], [r.slm === '' || r.slm === undefined ? null : Number(r.slm), Number(b.slm)], [r.sas === '' || r.sas === undefined ? null : Number(r.sas), Number(b.sas)]].filter((x) => x[0] !== null && !isNaN(x[0]));
      const tot = komp.reduce((a, c) => a + c[1], 0);
      r.akhir = komp.length ? Math.round(komp.reduce((a, c) => a + c[0] * c[1], 0) / tot) : '';
      $('#ak' + i).textContent = r.akhir === '' ? '-' : r.akhir; $('#ak' + i).style.color = r.akhir !== '' && r.akhir < (Number(d.kkm) || 75) ? 'var(--pink)' : '';
    };
    d.rows.forEach((_, i) => hitung(i));
    $$('#iTbl input.angka').forEach((e) => {
      e.oninput = () => {
        let v = e.value.replace(/[^\d]/g, ''); if (v !== '' && Number(v) > 100) v = '100'; e.value = v;
        const r = d.rows[e.dataset.i];
        if (e.dataset.k === 'tp') { r.tp[e.dataset.j] = v; } else r[e.dataset.k] = v;
        r.ubah = true; this.belumSimpan = true; this.status('belum'); hitung(Number(e.dataset.i));
      };
      e.onkeydown = (ev) => {
        if (ev.key === 'Enter' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
          ev.preventDefault(); const i = Number(e.dataset.i) + (ev.key === 'ArrowUp' ? -1 : 1);
          const nx = $('#iTbl input[data-i="' + i + '"][data-k="' + e.dataset.k + '"]' + (e.dataset.j !== undefined ? '[data-j="' + e.dataset.j + '"]' : '')); if (nx) { nx.focus(); nx.select(); }
        }
      };
      e.onfocus = () => e.select();
    });
    $$('#iTbl [data-desk]').forEach((btn) => btn.onclick = () => {
      const r = d.rows[btn.dataset.desk];
      const m = UI.modal({ judul: 'Deskripsi Capaian', sub: r.nama + ' · Nilai akhir ' + (r.akhir || '-'), isi: '<textarea class="inp" rows="5" id="dkT">' + esc(r.deskripsi || '') + '</textarea>', tombol: bisa && !r.kunci ? [{ teks: 'Batal' }, { teks: 'Pakai', kelas: 'btn-utama', aksi: () => { r.deskripsi = $('#dkT', m.el).value; r.ubah = true; this.belumSimpan = true; this.status('belum'); this.gambarNilaiIkon(); } }] : [] });
    });
  },
  gambarNilaiIkon() { $$('#iTbl [data-desk]').forEach((b) => { const r = this.dataNilai.rows[b.dataset.desk]; b.innerHTML = ic(r.deskripsi ? 'task_alt' : 'edit_note', r.deskripsi ? 'teal' : ''); b.title = r.deskripsi || ''; }); },
  status(s) { const el = $('#iStatus'); if (!el) return; el.className = 'chip ' + (s === 'belum' ? 'oranye' : 'cyan'); el.innerHTML = ic(s === 'belum' ? 'edit' : s === 'terkirim' ? 'send' : 'check_circle') + (s === 'belum' ? 'Belum disimpan' : s === 'terkirim' ? 'Terkirim ke wali' : 'Tersimpan'); },
  async simpanNilai(kirim) {
    const d = this.dataNilai;
    if (kirim && !await UI.konfirm('Kirim ke wali kelas', 'Nilai ' + d.ampu.nama_mapel + ' ' + d.kelas + ' akan ditandai final dan dapat dipakai wali kelas untuk rapor. Lanjutkan?', 'Kirim')) return;
    const rows = d.rows.filter((r) => !r.kunci).map((r) => ({ id_siswa: r.id_siswa, tp: r.tp, slm: r.slm, sas: r.sas, deskripsi: r.deskripsi }));
    const r = await API.tulis('nilai.save', { id_ampu: d.ampu.id_ampu, rows, kirim }, ['nilai.', 'rapor.', 'leger.', 'dashboard', 'laporan.', 'catatan.']);
    if (!r.success) throw new Error(r.message);
    this.belumSimpan = false; this.status(kirim ? 'terkirim' : 'tersimpan'); UI.toast(kirim ? 'Terkirim' : 'Tersimpan', r.message);
  },
  deskripsi() {
    const d = this.dataNilai;
    const m = UI.modal({ judul: 'Generator Deskripsi Capaian', sub: 'Dari TP nilai tertinggi & TP yang masih perlu bimbingan. Hasil bisa disunting sebelum disimpan.',
      isi: '<div class="pilih-mode"><label><input type="radio" name="mode" value="aturan" checked><span><b>Aturan baku (instan)</b><span class="muted">Kalimat standar berdasarkan predikat & TP.</span></span></label><label><input type="radio" name="mode" value="ai"><span><b>AI (lebih natural)</b><span class="muted">Memakai API AI yang dikonfigurasi Superadmin; ±2 detik per siswa.</span></span></label></div>',
      tombol: [{ teks: 'Batal' }, { teks: 'Buat deskripsi', kelas: 'btn-utama', ikon: 'auto_awesome', aksi: async () => {
        if (this.belumSimpan) await this.simpanNilai(false);
        const r = await API.tulis('nilai.deskripsi', { id_ampu: d.ampu.id_ampu, mode: $('[name=mode]:checked', m.el).value }, []);
        if (!r.success) throw new Error(r.message);
        const peta = {}; r.data.forEach((x) => { peta[x.id_siswa] = x.deskripsi; });
        d.rows.forEach((x) => { if (peta[x.id_siswa] && !x.kunci) { x.deskripsi = peta[x.id_siswa]; x.ubah = true; } });
        this.belumSimpan = true; this.status('belum'); this.gambarNilaiIkon(); UI.toast('Deskripsi dibuat', r.message);
      } }] });
  },

  /* ---------- Catatan wali kelas */
  catatan(el) {
    const kelas = peran('superadmin') ? S.M.kelasUrut.map((k) => k.id_kelas) : (S.profil.kelasWali || []);
    if (!this.cKelas || !kelas.includes(this.cKelas)) this.cKelas = kelas[0];
    el.innerHTML = '<section class="kartu" style="margin-bottom:20px;display:flex;gap:18px;align-items:end;flex-wrap:wrap;justify-content:space-between"><div class="field" style="min-width:240px"><label>Kelas perwalian</label><select class="inp" id="cKelas">' + UI.opsiKelas(this.cKelas, null, (k) => kelas.includes(k.id_kelas)) + '</select></div><p class="muted" style="margin:0;max-width:520px">Lengkapi kokurikuler (P5), ekstrakurikuler, PKL (kelas XII), prestasi, catatan, dan keputusan. Data terkunci setelah divalidasi kepala sekolah.</p></section>' +
      '<section class="kartu tabel"><div class="kartu-h"><h2>Data Pelengkap Rapor</h2><span class="chip putih" id="cInfo"></span></div><div id="cTbl">' + UI.sk(6) + '</div></section>';
    const t = UI.tabel($('#cTbl'), { satuan: 'siswa', perHal: 40, kolom: [
      { k: 'nama', label: 'Nama Siswa', render: (r) => '<span class="nama"><b>' + esc(r.nama) + '</b><small>' + esc(r.nisn) + '</small></span>' },
      { label: 'Nilai', cls: 'c', sort: false, render: (r) => '<span class="chip ' + (r.mapelTerisi >= r.mapelTotal && r.mapelTotal ? 'cyan' : 'oranye') + '">' + r.mapelTerisi + '/' + r.mapelTotal + '</span>' },
      { label: 'S / I / A', cls: 'c num sembunyi-hp', sort: false, render: (r) => r.S + ' / ' + r.I + ' / <span class="pink">' + r.A + '</span>' },
      { label: 'Catatan & Keputusan', sort: false, render: (r) => (r.catatan_wali ? '<span class="muted kecil">' + esc(r.catatan_wali.slice(0, 70)) + (r.catatan_wali.length > 70 ? '…' : '') + '</span><br>' : '<span class="chip abu">Belum diisi</span> ') + (r.keputusan ? '<span class="chip ungu">' + esc(r.keputusan) + '</span>' : '') },
      { label: 'Status', cls: 'c', sort: false, render: (r) => r.status_validasi === 'valid' ? '<span class="chip cyan">' + ic('verified') + 'Valid</span>' : '<span class="chip abu">Draf</span>' },
      { label: '', cls: 'r', sort: false, render: (r) => r.status_validasi === 'valid' ? '' : '<button class="btn btn-garis btn-kecil" data-aksi="ubah">' + ic('edit') + 'Isi</button>' }],
      aksi: (a, r) => this.formCatatan(r, muat) });
    const muat = () => { this.cKelas = $('#cKelas').value; API.swr('catatan.get', { id_kelas: this.cKelas }, (d) => { t.set(d.rows); $('#cInfo').textContent = d.rows.filter((r) => r.catatan_wali && r.keputusan).length + '/' + d.rows.length + ' lengkap'; }, { ttl: 0, simpan: false }).catch(UI.galat); };
    $('#cKelas').onchange = muat; muat();
  },
  formCatatan(r, selesai) {
    const xii = /^XII/.test(namaKelas(S.M.siswa[r.id_siswa] ? S.M.siswa[r.id_siswa].id_kelas : this.cKelas));
    const ek = (r.ekskul || []).map((e) => e.nama + ':' + (e.predikat || '')).join('; '), pr = (r.prestasi || []).map((p) => p.nama || p).join('; ');
    const m = UI.modal({ judul: 'Data Pelengkap Rapor', sub: r.nama, lebar: true, isi: '<form class="form-grid" onsubmit="return false"><div class="field penuh"><label>Kokurikuler (Projek P5)</label><textarea class="inp" name="kokurikuler" rows="3" placeholder="Capaian projek penguatan profil pelajar Pancasila…">' + esc(r.kokurikuler) + '</textarea></div>' +
      '<div class="field penuh"><label>Ekstrakurikuler (format Nama:Predikat; pisahkan titik koma)</label><input class="inp" name="ekskul" value="' + esc(ek) + '" placeholder="Pramuka:Baik; Futsal:Sangat Baik"></div>' +
      (xii ? '<div class="field"><label>PKL — Tempat/Mitra</label><input class="inp" name="pkl_mitra" value="' + esc((r.pkl_info || {}).mitra || '') + '"></div><div class="field"><label>PKL — Lama (bulan) & predikat</label><input class="inp" name="pkl_ket" value="' + esc((r.pkl_info || {}).ket || '') + '" placeholder="3 bulan · Baik"></div>' : '') +
      '<div class="field penuh"><label>Prestasi (pisahkan titik koma)</label><input class="inp" name="prestasi" value="' + esc(pr) + '"></div><div class="field penuh"><label>Catatan wali kelas</label><textarea class="inp" name="catatan_wali" rows="3">' + esc(r.catatan_wali) + '</textarea></div>' +
      '<div class="field penuh"><label>Keputusan</label><select class="inp" name="keputusan">' + UI.opsi(xii ? ['', 'Lulus', 'Belum lulus'] : S.M.ta.semester === 'Genap' ? ['', 'Naik ke kelas ' + ({ X: 'XI', XI: 'XII' }[String(namaKelas(this.cKelas)).split(' ')[0]] || ''), 'Tinggal di kelas ' + String(namaKelas(this.cKelas)).split(' ')[0]] : ['', 'Melanjutkan ke semester genap'], r.keputusan) + '</select></div></form>',
      tombol: [{ teks: 'Batal' }, { teks: 'Simpan', kelas: 'btn-utama', ikon: 'save', aksi: async () => {
        const f = nilaiForm(m.el);
        const row = { id_siswa: r.id_siswa, kokurikuler: f.kokurikuler, catatan_wali: f.catatan_wali, keputusan: f.keputusan,
          ekskul: f.ekskul.split(';').map((s) => s.trim()).filter(Boolean).map((s) => { const [n, p] = s.split(':'); return { nama: n.trim(), predikat: (p || '').trim() }; }),
          prestasi: f.prestasi.split(';').map((s) => s.trim()).filter(Boolean).map((n) => ({ nama: n })), pkl_info: xii ? { mitra: f.pkl_mitra, ket: f.pkl_ket } : {} };
        const res = await API.tulis('catatan.save', { rows: [row] }, ['catatan.', 'rapor.']); if (!res.success) throw new Error(res.message);
        UI.toast('Tersimpan', r.nama); selesai();
      } }] });
  },

  /* ---------- Pratinjau rapor A4 */
  rapor(el) {
    const kelasBoleh = peran('superadmin', 'admin', 'kurikulum', 'kepsek') ? S.M.kelasUrut.map((k) => k.id_kelas) : (S.profil.kelasWali || []).concat(S.profil.kelasAmpu || []);
    if (!this.pKelas || !kelasBoleh.includes(this.pKelas)) this.pKelas = (S.profil.kelasWali || [])[0] || kelasBoleh[0];
    el.innerHTML = '<div class="grid" style="grid-template-columns:320px minmax(0,1fr);align-items:start" id="pGrid"><section class="kartu rapat"><div class="kartu-h"><h3>Daftar Kelas & Siswa</h3><span class="chip" id="pJml"></span></div><div class="field"><label style="text-transform:none;letter-spacing:0;font-size:13px">Pilih Kelas</label><select class="inp kecil" id="pKelas">' + UI.opsiKelas(this.pKelas, null, (k) => kelasBoleh.includes(k.id_kelas)) + '</select></div>' +
      '<div class="inp-ikon" style="margin:12px 0">' + ic('search') + '<input class="inp kecil" id="pQ" placeholder="Cari nama atau NISN siswa…" style="padding-left:48px"></div><div class="daftar-siswa" id="pList">' + UI.sk(5) + '</div></section>' +
      '<section><div class="baris-aksi" style="justify-content:flex-end;margin-bottom:14px">' + (peran('superadmin', 'kepsek') ? '<button class="btn btn-garis btn-kecil" id="pVal">' + ic('verified') + 'Validasi</button>' : '') + '<button class="btn btn-garis btn-kecil" id="pArsip">' + ic('cloud_upload') + 'Arsip ke Drive</button><button class="btn btn-utama btn-kecil" id="pCetak">' + ic('picture_as_pdf') + 'Cetak PDF</button></div><div class="kertas" id="pKertas"><div style="padding:40px">' + UI.sk(10) + '</div></div></section></div>';
    if (window.innerWidth <= 1100) $('#pGrid').style.gridTemplateColumns = 'minmax(0,1fr)';
    let data = [], aktif = 0;
    const tampil = async () => {
      const r = data[aktif]; if (!r) { $('#pKertas').innerHTML = UI.kosong('Pilih siswa'); return; }
      $$('#pList button').forEach((b) => b.classList.toggle('aktif', Number(b.dataset.i) === aktif));
      $('#pKertas').innerHTML = '<div class="skala-a4">' + await DOK.rapor(r, null) + '</div>';
      DOK.skalakan($('#pKertas'));
    };
    const daftar = () => {
      const q = $('#pQ').value.toLowerCase();
      $('#pList').innerHTML = data.map((r, i) => { const lengkap = r.nilai.length && r.nilai.every((n) => n.akhir !== '' && n.akhir !== undefined) && r.catatan.catatan_wali; return (!q || (r.siswa.nama + r.siswa.nisn).toLowerCase().includes(q)) ? '<button data-i="' + i + '"><span><b>' + esc(r.siswa.nama) + '</b><small>NISN: ' + esc(r.siswa.nisn) + '</small></span>' + (r.catatan.status_validasi === 'valid' ? '<span class="chip cyan">Valid</span>' : lengkap ? '<span class="chip" style="background:#D6EFEC">Lengkap</span>' : '<span class="chip pink">Belum</span>') + '</button>' : ''; }).join('');
      $$('#pList button').forEach((b) => b.onclick = () => { aktif = Number(b.dataset.i); tampil(); if (window.innerWidth <= 1100) $('#pKertas').scrollIntoView({ behavior: 'smooth' }); });
    };
    const muat = () => {
      this.pKelas = $('#pKelas').value;
      API.swr('rapor.get', { id_kelas: this.pKelas }, (d) => { data = d; $('#pJml').textContent = d.length + ' Siswa'; daftar(); tampil(); }, { ttl: 30, simpan: false }).catch((e) => { $('#pKertas').innerHTML = UI.kosong(e.message); });
    };
    $('#pKelas').onchange = () => { aktif = 0; muat(); }; $('#pQ').oninput = debounce(daftar, 100);
    $('#pCetak').onclick = (e) => prosesTombol(e.currentTarget, async () => { const pilih = await UI.konfirm('Cetak rapor', 'Cetak rapor ' + data[aktif].siswa.nama + ' saja? Pilih "Satu kelas" di Pusat Cetak untuk mencetak semua.', 'Cetak'); if (pilih) await HAL.cetak.cetakRapor([data[aktif]]); });
    $('#pArsip').onclick = (e) => prosesTombol(e.currentTarget, () => HAL.cetak.arsipRapor(data[aktif]));
    if ($('#pVal')) $('#pVal').onclick = () => App.pergi('nilai', { tab: 'validasi' });
    muat();
  },

  /* ---------- Validasi kepala sekolah */
  validasi(el) {
    el.innerHTML = '<section class="kartu tabel"><div class="kartu-h"><div><h2>Validasi Rapor per Kelas</h2><p>Rapor yang divalidasi terkunci: nilai & catatan tidak dapat diubah, dan siswa/orang tua dapat mengunduh rapornya.</p></div></div><div id="vTbl"></div></section>';
    const t = UI.tabel($('#vTbl'), { satuan: 'kelas', perHal: 30, kolom: [{ k: 'nama_kelas', label: 'Kelas', render: (k, i) => '<span style="display:inline-flex;gap:12px;align-items:center"><span class="lencana l' + (i % 6) + '">' + esc(lencanaKelas(k.nama_kelas)) + '</span><b>' + esc(k.nama_kelas) + '</b></span>' }, { label: 'Wali Kelas', render: (k) => esc((S.M.guru[k.id_wali_kelas] || {}).nama_guru || '-') }, { label: 'Status', cls: 'c', render: (k) => '<span id="vs' + k.id_kelas + '" class="muted kecil">…</span>' },
      { label: 'Aksi', cls: 'r w', sort: false, render: () => '<button class="btn btn-garis btn-kecil" data-aksi="lihat">Pratinjau</button> <button class="btn btn-utama btn-kecil" data-aksi="valid">' + ic('verified') + 'Validasi</button> <button class="aksi-ikon merah" data-aksi="batal" title="Buka kembali">' + ic('lock_open') + '</button>' }],
      aksi: async (a, k) => {
        if (a === 'lihat') { this.pKelas = k.id_kelas; this.tab = 'rapor'; return this.render($('#view'), {}); }
        if (!await UI.konfirm(a === 'valid' ? 'Validasi rapor' : 'Buka kembali rapor', (a === 'valid' ? 'Validasi seluruh rapor ' : 'Buka kunci rapor ') + k.nama_kelas + '?', a === 'valid' ? 'Validasi' : 'Buka kembali', a !== 'valid')) return;
        const r = await API.tulis('rapor.validasi', { id_kelas: k.id_kelas, status: a === 'valid' ? 'valid' : 'batal' }, ['rapor.', 'catatan.', 'nilai.']); if (!r.success) return UI.galat(r.message);
        UI.toast('Berhasil', r.message); cekStatus(k);
      } });
    t.set(S.M.kelasUrut);
    const cekStatus = (k) => API.swr('catatan.get', { id_kelas: k.id_kelas }, (d) => { const v = d.rows.filter((r) => r.status_validasi === 'valid').length, el2 = $('#vs' + k.id_kelas); if (el2) el2.outerHTML = '<span id="vs' + k.id_kelas + '" class="chip ' + (v === d.rows.length && v ? 'cyan' : v ? 'oranye' : 'abu') + '">' + v + '/' + d.rows.length + ' valid</span>'; }, { ttl: 0, simpan: false }).catch(() => { });
    S.M.kelasUrut.forEach(cekStatus);
  },

  /* ---------- Siswa / orang tua: rapor sendiri */
  raporSiswa(v) {
    App.kepala({ judul: 'Rapor Saya', sub: 'Semester ' + (S.M.ta.semester || '') + ' ' + (S.M.ta.tahun || '') });
    v.innerHTML = '<div class="baris-aksi" style="justify-content:flex-end;margin-bottom:14px"><button class="btn btn-utama" id="rsUnduh" disabled>' + ic('download') + 'Unduh / Cetak PDF</button></div><div class="kertas" id="rsK"><div style="padding:40px">' + UI.sk(8) + '</div></div>';
    API.swr('rapor.get', {}, async (d) => { $('#rsK').innerHTML = '<div class="skala-a4">' + await DOK.rapor(d[0], null) + '</div>'; DOK.skalakan($('#rsK')); $('#rsUnduh').disabled = false; $('#rsUnduh').onclick = (e) => prosesTombol(e.currentTarget, () => HAL.cetak.cetakRapor(d)); }, { ttl: 300 })
      .catch((e) => { $('#rsK').innerHTML = UI.kosong(e.message, 'lock_clock'); });
  }
};

/* ======================= LAPORAN & STATISTIK ======================= */
HAL.laporan = {
  prefetch() { API.prefetch('laporan.statistik', {}, 120); },
  render(v) {
    App.kepala({ sapa: 'Rekapitulasi akademik & presensi', judul: 'Laporan & Statistik' });
    const kf = peran('superadmin', 'admin', 'kurikulum', 'kepsek') ? null : (k) => (S.profil.kelasWali || []).concat(S.profil.kelasAmpu || []).includes(k.id_kelas);
    v.innerHTML = '<div class="baris-aksi" style="justify-content:space-between;margin-bottom:20px"><div class="pills"><button class="aktif">Laporan Akademik</button><button id="lkRekap">Rekap Presensi Bulanan</button></div><div class="baris-aksi"><select class="inp kecil" id="lKelas" style="width:auto">' + UI.opsiKelas(this.kelas || '', kf ? null : 'Semua Kelas', kf) + '</select><select class="inp kecil" id="lTa" style="width:auto">' + UI.opsi((S.boot.ta || []).map((t) => [t.id_ta, t.semester + ' ' + t.tahun]), S.boot.taAktif) + '</select></div></div>' +
      '<div class="grid g3" id="lAtas"><section class="kartu" id="lTren">' + UI.sk(5) + '</section><section class="kartu" id="lCp">' + UI.sk(5) + '</section><section class="kartu" id="lSeb">' + UI.sk(5) + '</section></div>' +
      '<section class="kartu tabel" style="margin-top:20px"><div class="kartu-h"><div><h2>Rekapitulasi Laporan Akademik</h2><p>Per kelas: wali, rata-rata nilai rapor, kehadiran, dan siswa yang melewati batas Alpa.</p></div>' + UI.tombolUnduh('lU') + '</div><div id="lTbl"></div></section>' +
      '<section class="kartu tabel" style="margin-top:20px"><div class="kartu-h"><div><h2>Siswa Melewati Batas Alpa</h2><p>Otomatis terhubung ke surat peringatan.</p></div></div><div id="lSp"></div></section>';
    if (window.innerWidth <= 1280) $('#lAtas').style.gridTemplateColumns = window.innerWidth <= 900 ? '1fr' : '1fr 1fr';
    $('#lkRekap').onclick = () => App.pergi('presensi', { tab: 'rekap' });
    const t = UI.tabel($('#lTbl'), { satuan: 'kelas', perHal: 20, kolom: [{ k: 'kelas', label: 'Kelas', render: (r) => '<b>' + esc(r.kelas) + '</b>' }, { k: 'wali', label: 'Wali Kelas' }, { k: 'siswa', label: 'Siswa', cls: 'c num' }, { k: 'rata', label: 'Rata Nilai', cls: 'c num teal tebal' }, { k: 'hadir', label: 'Kehadiran', cls: 'c num', render: (r) => '<span class="' + (r.hadir < 85 ? 'pink' : 'teal') + ' tebal">' + angka(r.hadir) + '%</span>' }, { k: 'A', label: 'Alpa', cls: 'c num' }, { k: 'peringatan', label: 'Perlu SP', cls: 'c num', render: (r) => r.peringatan ? '<span class="chip pink">' + r.peringatan + '</span>' : '0' }] });
    const tsp = UI.tabel($('#lSp'), { satuan: 'siswa', perHal: 10, kosong: 'Tidak ada siswa melewati batas', kolom: [{ k: 'nama', label: 'Nama', render: (r) => '<b>' + esc(r.nama) + '</b>' }, { k: 'kelas', label: 'Kelas' }, { k: 'A', label: 'Alpa', cls: 'c pink tebal' }, { k: 'persen', label: 'Hadir %', cls: 'c', render: (r) => angka(r.persen) + '%' }, { label: '', cls: 'r', sort: false, render: () => '<button class="btn btn-hapus btn-kecil" data-aksi="sp">' + ic('mail') + 'Cetak SP</button>' }], aksi: (a, r) => HAL.presensi.suratPeringatan(r) });
    const muat = () => {
      this.kelas = $('#lKelas').value;
      API.swr('laporan.statistik', { id_kelas: this.kelas, id_ta: $('#lTa').value }, (d) => {
        const tren = d.tren.slice(-6), naik = tren.length > 1 ? tren[tren.length - 1].persen - tren[tren.length - 2].persen : 0;
        $('#lTren').innerHTML = '<div class="kartu-h"><div><h2>Tren Kehadiran Bulanan</h2><p>Semester ' + esc(($('#lTa').selectedOptions[0] || {}).textContent || '') + '</p></div>' + (tren.length > 1 ? '<span class="chip ' + (naik >= 0 ? 'cyan' : 'pink') + '">' + (naik >= 0 ? '+' : '') + angka(naik) + '%</span>' : '') + '</div>' + (tren.length ? UI.batang(tren.map((x, i) => ({ label: BULAN[Number(x.bulan.slice(5)) - 1].slice(0, 3), nilai: x.persen, teks: angka(x.persen, 0) + '%', sorot: i === tren.length - 1 })), { maks: 100 }) : UI.kosong('Belum ada data presensi'));
        $('#lCp').innerHTML = '<div class="kartu-h"><div><h2>Ketercapaian CP per Mapel</h2><p>Persentase siswa tuntas (≥ KKTP)</p></div>' + ic('psychology', 'teal') + '</div>' + (d.cp.length ? UI.progres(d.cp.slice(0, 6).map((c) => ({ label: c.mapel, nilai: c.persen, batas: 75 }))) : UI.kosong('Belum ada nilai'));
        const s = d.sebaran, tot = Math.max(1, d.totalNilai);
        $('#lSeb').innerHTML = '<div class="kartu-h"><div><h2>Sebaran Nilai Rapor</h2><p>Distribusi predikat siswa</p></div><b class="teal" style="font-size:24px">' + d.totalNilai + '</b></div><div class="sebaran">' + [['A', '90-100', 'teal'], ['B', '80-89', 'ungu'], ['C', '70-79', ''], ['D', '<70', 'pink']].map((x) => '<div><span class="kecil tebal ' + x[2] + '">' + x[0] + ' (' + x[1] + ')</span><b class="' + x[2] + '">' + s[x[0]] + '</b><span class="kecil muted">' + angka(s[x[0]] / tot * 100) + '%</span></div>').join('') + '</div>';
        t.set(d.kelas); tsp.set(d.siswaPeringatan);
        const hd = ['Kelas', 'Wali Kelas', 'Siswa', 'Rata Nilai', 'Kehadiran %', 'Sakit', 'Izin', 'Alpa', 'Perlu SP'];
        const rows = () => d.kelas.map((r) => [r.kelas, r.wali, r.siswa, r.rata, r.hadir, r.S, r.I, r.A, r.peringatan]);
        $('#lUX').onclick = () => eksporXlsx('Laporan Akademik', hd, rows(), 'Rekapitulasi Laporan Akademik ' + set('SEKOLAH_NAMA'));
        $('#lUP').onclick = () => UI.pdfTabel('Rekapitulasi Laporan Akademik', hd, rows(), ($('#lTa').selectedOptions[0] || {}).textContent);
      }, { ttl: 120 }).catch((e) => { $('#lTren').innerHTML = UI.kosong(e.message); });
    };
    $('#lKelas').onchange = muat; $('#lTa').onchange = muat; muat();
  }
};
