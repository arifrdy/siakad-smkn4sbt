/* hal-cetak.js — Template dokumen resmi (DOK: kop, rapor A4, leger lanskap, kartu pelajar CR80 depan/belakang, lembar kartu A4/F4)
   dan Pusat Cetak & Dokumen: kartu (per kelas / satuan), rapor (QR verifikasi HMAC + arsip PDF ke Drive), leger, rekap presensi, jadwal, arsip. */
'use strict';

const DOK = {
  st() { return S.boot.setting || {}; },
  kop() {
    const st = this.st(), baris = String(st.KOP_ATAS || '').split('|').filter(Boolean);
    return '<div class="kop">' + (st.LOGO_URL ? '<img class="kop-logo" src="' + esc(st.LOGO_URL) + '" alt="">' : '<div class="kop-logo"></div>') + '<div class="kop-teks">' + baris.map((b) => '<div>' + esc(b) + '</div>').join('') + '<b>' + esc(st.SEKOLAH_NAMA) + '</b><small>' + esc(st.SEKOLAH_ALAMAT) + (st.SEKOLAH_TELP ? ' · Telp. ' + esc(st.SEKOLAH_TELP) : '') + (st.SEKOLAH_EMAIL ? ' · ' + esc(st.SEKOLAH_EMAIL) : '') + '</small></div></div>';
  },
  /** r = data rapor dari server; qr = {svg, kode} opsional */
  async rapor(r, qr) {
    const st = this.st(), c = r.catatan || {}, h = r.hadir || {};
    const grup = {}; (r.nilai || []).forEach((n) => { (grup[n.kelompok || 'Umum'] = grup[n.kelompok || 'Umum'] || []).push(n); });
    const label = { Umum: 'A. Kelompok Mata Pelajaran Umum', Kejuruan: 'B. Kelompok Mata Pelajaran Kejuruan', 'Muatan Lokal': 'C. Muatan Lokal' };
    let no = 0;
    const baris = Object.keys(grup).sort((a, b) => Object.keys(label).indexOf(a) - Object.keys(label).indexOf(b)).map((g) => '<tr class="kelompok"><td colspan="4">' + esc(label[g] || g) + '</td></tr>' + grup[g].map((n) => '<tr><td class="no">' + (++no) + '</td><td>' + esc(n.mapel) + '</td><td class="na">' + esc(n.akhir === '' ? '-' : n.akhir) + '</td><td class="desk">' + esc(n.deskripsi || '-') + '</td></tr>').join('')).join('');
    const ek = (c.ekskul || []).length ? c.ekskul.map((e, i) => '<tr><td>' + (i + 1) + '. ' + esc(e.nama) + '</td><td class="r">' + esc(e.predikat || '') + '</td></tr>').join('') : '<tr><td>-</td></tr>';
    const pkl = c.pkl_info && (c.pkl_info.mitra || c.pkl_info.ket) ? '<div class="kotak" style="min-height:0;margin-bottom:8px"><h4>Praktik Kerja Lapangan (PKL)</h4>' + esc(c.pkl_info.mitra || '-') + (c.pkl_info.ket ? ' · ' + esc(c.pkl_info.ket) : '') + '</div>' : '';
    const kota = st.SEKOLAH_KOTA || '', tgl = r.ta.tgl_rapor ? tglPanjang(r.ta.tgl_rapor) : tglPanjang(hariIni());
    const ks = r.ta.kepsek_nama || '……………………', ksNip = r.ta.kepsek_nip || '-';
    return '<div class="hal-a4">' + (c.status_validasi === 'valid' ? '<div class="cap-validasi">TERVALIDASI ' + esc(c.tgl_validasi ? tglPendek(c.tgl_validasi) : '') + '</div>' : '') + this.kop() + '<div class="judul-dok">LAPORAN HASIL BELAJAR (RAPOR)</div>' +
      '<table class="identitas"><tr><td class="l">Nama Peserta Didik</td><td class="v">: ' + esc(r.siswa.nama) + '</td><td class="l">Kelas / Fase</td><td class="v">: ' + esc((r.kelas.nama || '-') + ' / ' + (r.kelas.fase || '-')) + '</td></tr><tr><td class="l">NIS / NISN</td><td class="v">: ' + esc(r.siswa.nis + ' / ' + r.siswa.nisn) + '</td><td class="l">Semester / TA</td><td class="v">: ' + esc(r.ta.semester + ' / ' + r.ta.tahun) + '</td></tr><tr><td class="l">Konsentrasi Keahlian</td><td class="v" colspan="3">: ' + esc(r.kelas.konsentrasi || '-') + '</td></tr></table>' +
      '<table class="nilai"><thead><tr><th>No</th><th>Mata Pelajaran</th><th>Nilai Akhir</th><th>Capaian Kompetensi</th></tr></thead><tbody>' + (baris || '<tr><td colspan="4" style="text-align:center">Belum ada nilai</td></tr>') + '</tbody></table>' +
      (c.kokurikuler ? '<div class="kotak" style="min-height:0;margin-bottom:8px"><h4>Kokurikuler (Projek Penguatan Profil Pelajar Pancasila)</h4>' + esc(c.kokurikuler) + '</div>' : '') + pkl +
      '<table class="dua-kolom"><tr><td><div class="kotak"><h4>Ekstrakurikuler</h4><table>' + ek + '</table></div></td><td><div class="kotak"><h4>Prestasi</h4>' + ((c.prestasi || []).length ? c.prestasi.map((p, i) => (i + 1) + '. ' + esc(p.nama || p)).join('<br>') : '-') + '</div></td></tr>' +
      '<tr><td style="padding-top:8px"><div class="kotak"><h4>Ketidakhadiran</h4><table><tr><td>Sakit</td><td class="r">' + (h.S || 0) + ' hari</td></tr><tr><td>Izin</td><td class="r">' + (h.I || 0) + ' hari</td></tr><tr><td>Tanpa Keterangan (Alpa)</td><td class="r">' + (h.A || 0) + ' hari</td></tr></table></div></td><td style="padding-top:8px"><div class="kotak"><h4>Catatan Wali Kelas</h4><div class="catatan">' + esc(c.catatan_wali ? '"' + c.catatan_wali + '"' : '-') + '</div>' + (c.keputusan ? '<div style="margin-top:6px"><b>Keputusan:</b> ' + esc(c.keputusan) + '</div>' : '') + '</div></td></tr></table>' +
      '<table class="ttd"><tr><td>Mengetahui,<br>Orang Tua / Wali<div class="ruang-ttd"></div>( ................................ )</td><td>' + esc(kota) + ', ' + tgl + '<br>Wali Kelas<div class="ruang-ttd"></div><span class="nm">' + esc(r.wali.nama || '……………………') + '</span><br>NIP. ' + esc(r.wali.nip || '-') + '</td><td>Mengetahui,<br>Kepala Sekolah<span class="qr-wrap">' + (qr ? qr.svg : '<span class="ruang-ttd" style="display:block"></span>') + '</span><span class="nm">' + esc(ks) + '</span><br>NIP. ' + esc(ksNip) + '</td></tr></table>' +
      (qr ? '<div class="verif">Verifikasi keaslian: pindai QR atau buka ' + esc(qr.url.replace(/^https?:\/\//, '').split('?')[0]) + ' · kode ' + esc(qr.kode) + '</div>' : '') + '</div>';
  },
  leger(d, qr) {
    const st = this.st(), kk = (n) => n !== '' && n < 75;
    return '<div class="hal-a4l"><div style="display:table;width:100%"><div style="display:table-cell"><b style="font-size:12pt">LEGER NILAI RAPOR</b><br>' + esc(st.SEKOLAH_NAMA) + ' · Kelas ' + esc(d.kelas) + ' · ' + esc((d.ta.semester || '') + ' ' + (d.ta.tahun || '')) + '<br><span style="color:#555">' + esc(d.konsentrasi || '') + '</span></div><div style="display:table-cell;text-align:right;vertical-align:top">' + (qr ? qr.svg : '') + '</div></div>' +
      '<table class="leger" style="margin-top:6px"><thead><tr><th>No</th><th>NIS</th><th style="text-align:left">Nama Siswa</th>' + d.mapel.map((m) => '<th class="v" title="' + esc(m.nama) + '">' + esc(m.nama.length > 26 ? m.kode : m.nama) + '</th>').join('') + '<th>Jml</th><th>Rata</th><th>Rank</th><th>S</th><th>I</th><th>A</th></tr></thead><tbody>' +
      d.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(r.nis) + '</td><td class="nm">' + esc(r.nama) + '</td>' + r.nilai.map((n) => '<td class="' + (kk(n) ? 'kurang' : '') + '">' + esc(n) + '</td>').join('') + '<td><b>' + esc(r.jumlah || '') + '</b></td><td>' + esc(r.rata) + '</td><td>' + esc(r.rank || '') + '</td><td>' + r.S + '</td><td>' + r.I + '</td><td>' + r.A + '</td></tr>').join('') + '</tbody></table>' +
      '<table class="ttd" style="margin-top:8px"><tr><td></td><td></td><td>' + esc(st.SEKOLAH_KOTA || '') + ', ' + tglPanjang(d.ta.tgl_rapor || hariIni()) + '<br>Wali Kelas<div class="ruang-ttd" style="height:12mm"></div><span class="nm">' + esc(d.wali.nama || '……………') + '</span><br>NIP. ' + esc(d.wali.nip || '-') + '</td></tr></table>' + (qr ? '<div class="verif">Kode verifikasi ' + esc(qr.kode) + '</div>' : '') + '</div>';
  },
  kartuDepan(x, foto) {
    const st = this.st(), k = S.M.kelas[x.id_kelas] || {}, baris = String(st.KOP_ATAS || '').split('|');
    return '<div class="kartu-cr80 depan"><i class="pita"></i>' + (x.status_kartu === 'diganti' ? '<span class="k-status">PENGGANTI</span>' : '') + '<div class="k-head"><span class="k-logo">' + (st.LOGO_URL ? '<img src="' + esc(st.LOGO_URL) + '" alt="">' : ic('school')) + '</span><span style="min-width:0"><small>' + esc(baris[0] || 'KARTU PELAJAR') + '</small><b>' + esc(st.SEKOLAH_NAMA) + '</b><span>' + esc(st.SEKOLAH_ALAMAT) + '</span></span></div>' +
      '<div class="k-body"><span class="k-foto">' + (foto ? '<img src="' + foto + '" alt="">' : esc(inisial(x.nama_siswa))) + '</span><div style="min-width:0;flex:1"><div class="k-nama">' + esc(x.nama_siswa) + '</div><table class="k-data"><tr><td>NIS / NISN</td><td>: ' + esc(x.nis + ' / ' + x.nisn) + '</td></tr><tr><td>TTL</td><td>: ' + esc(x.tempat_tgl_lahir || '-') + '</td></tr><tr><td>Keahlian</td><td>: ' + esc(k.konsentrasi_keahlian || '-') + '</td></tr><tr><td>Berlaku</td><td>: ' + esc(st.KARTU_BERLAKU || 'Selama Menjadi Siswa') + '</td></tr></table></div></div>' +
      '<div class="k-bar-mini">' + barcodeSvg(x.kode_barcode || x.nisn, { tinggi: 30, modul: 1, teks: false }) + '</div><div class="k-ttd">Kepala Sekolah,<div class="gar"></div><b>' + esc(S.M.ta.kepsek_nama || '') + '</b>' + (S.M.ta.kepsek_nip ? 'NIP. ' + esc(S.M.ta.kepsek_nip) : '') + '</div></div>';
  },
  kartuBelakang(x) {
    const st = this.st(), tt = String(st.KARTU_TATA_TERTIB || '').split('|').filter(Boolean);
    return '<div class="kartu-cr80 belakang"><h5>TATA TERTIB & KETENTUAN</h5><ol>' + tt.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ol><div class="kontak"><b>Kontak Sekolah:</b> ' + esc([st.SEKOLAH_TELP, st.SEKOLAH_EMAIL, st.SEKOLAH_WEB].filter(Boolean).join(' • ') || st.SEKOLAH_ALAMAT) + '</div><div class="bar-besar">' + barcodeSvg(x.kode_barcode || x.nisn, { tinggi: 46, modul: 2 }) + '</div></div>';
  },
  /** Lembar A4/F4: 10 kartu (2×5) dengan garis potong. Sisi belakang dicerminkan per baris agar pas saat cetak bolak-balik. */
  lembar(list, sisi, fotos, kertas) {
    const per = kertas === 'F4' ? 12 : 10, out = [];
    for (let i = 0; i < list.length; i += per) {
      let isi = list.slice(i, i + per);
      if (sisi === 'belakang') { const m = []; for (let j = 0; j < isi.length; j += 2) { m.push(isi[j + 1] || null, isi[j]); } isi = m; }
      out.push('<div class="lembar-kartu ' + (kertas === 'F4' ? 'f4' : '') + '"><div class="grid-kartu">' + isi.map((x) => '<div class="sel">' + (x ? (sisi === 'depan' ? this.kartuDepan(x, fotos[x.foto_url]) : this.kartuBelakang(x)) : '') + '</div>').join('') + '</div><div class="info-lembar">Sisi ' + sisi + ' · lembar ' + (Math.floor(i / per) + 1) + ' · potong mengikuti garis putus-putus (85,6 × 54 mm)</div></div>');
    }
    return out.join('');
  },
  async qrUntuk(items, jenis) {
    const r = await API.tulis('dokumen.siapkan', { jenis, items }, []);
    if (!r.success) throw new Error(r.message);
    return Promise.all(r.data.map(async (q) => ({ kode: q.kode, url: q.url, svg: await qrSvg(q.url, 64) })));
  },
  skalakan(wadah) {
    const el = $('.skala-a4', wadah); if (!el) return;
    const hal = el.firstElementChild; if (!hal) return;
    const w = hal.offsetWidth, s = Math.min(1, (wadah.clientWidth - 2) / w);
    el.style.transform = 'scale(' + s + ')'; el.style.height = hal.offsetHeight * s + 'px'; el.style.width = w + 'px';
    wadah.style.height = (hal.offsetHeight * s + 2) + 'px';
  }
};
window.addEventListener('resize', debounce(() => $$('.kertas').forEach((k) => DOK.skalakan(k)), 150));

/* ======================= PUSAT CETAK ======================= */
HAL.cetak = {
  render(v, prm) {
    const tabs = [['kartu', 'Kartu Pelajar', 'CR80 / A4', 'badge', 'teal'], ['rapor', 'Rapor', 'Semester ' + (S.M.ta.semester || ''), 'menu_book', 'ungu'], ['leger', 'Leger Nilai', 'Rekap Kelas', 'table_chart', 'pink'], ['presensi', 'Rekap Presensi', 'Bulanan', 'fact_check', 'cyan'], ['jadwal', 'Jadwal Mengajar', 'Guru & Kelas', 'calendar_month', 'teal2']]
      .filter((t) => t[0] !== 'kartu' || bisaPenuh());
    if (peran('superadmin', 'admin', 'kepsek')) tabs.push(['arsip', 'Arsip Dokumen', 'Google Drive', 'folder_open', 'ungu', 1]);
    if (prm.tab) this.tab = prm.tab;
    if (!this.tab || !tabs.some((t) => t[0] === this.tab)) this.tab = tabs[0][0];
    App.kepala({ sapa: 'Selamat datang kembali, ' + esc(String(S.profil.nama).split(/[ ,]/)[0]), judul: 'Pusat Cetak & Dokumen', aksi: tabs.some((t) => t[5]) ? '<button class="btn btn-garis" id="ctArsip">' + ic('folder_open') + 'Arsip Dokumen</button>' : '' });
    const warna = { teal: 'background:var(--teal);color:#fff', ungu: 'background:var(--ungu-muda);color:#4731A4', pink: 'background:var(--pink-muda);color:#C42D46', cyan: 'background:#A5EFEB;color:#0B4B49', teal2: 'background:#D3F1EE;color:#0B6F73' };
    $$('#ctArsip').forEach((b) => b.onclick = () => { this.tab = 'arsip'; this.render(v, {}); });
    v.innerHTML = '<div class="tab-cetak" style="margin-bottom:20px">' + tabs.filter((t) => !t[5]).map((t) => '<button data-t="' + t[0] + '" class="' + (this.tab === t[0] ? 'aktif' : '') + '"><span class="tile" style="width:52px;height:52px;' + warna[t[4]] + '">' + ic(t[3]) + '</span><span style="min-width:0"><b>' + t[1] + '</b><small>' + esc(t[2]) + '</small></span></button>').join('') + '</div><div id="ctIsi"></div>';
    $$('.tab-cetak button').forEach((b) => b.onclick = () => { this.tab = b.dataset.t; this.render(v, {}); });
    this[this.tab]($('#ctIsi'), prm);
  },
  tata(el, kiri, kanan) {
    el.innerHTML = '<div class="grid" style="grid-template-columns:minmax(0,1.65fr) minmax(300px,.85fr);align-items:start" id="ctGrid"><section class="kartu" id="ctKiri">' + kiri + '</section><section class="kartu" id="ctKanan">' + kanan + '</section></div>';
    if (window.innerWidth <= 1100) $('#ctGrid').style.gridTemplateColumns = 'minmax(0,1fr)';
  },

  /* ---------- Kartu pelajar */
  kartu(el, prm) {
    const awalSiswa = prm.siswa && S.M.siswa[prm.siswa];
    this.kMode = awalSiswa ? 'satuan' : (this.kMode || 'kelas');
    this.kKelas = awalSiswa ? awalSiswa.id_kelas : (this.kKelas || (S.M.kelasUrut[0] || {}).id_kelas);
    this.tata(el, '<div class="kartu-h"><div><h2>Pratinjau Kartu Pelajar (CR80: 85.6 × 54 mm)</h2><p>Tampilan sisi depan dan belakang standar PVC / cetak A4</p></div><span class="chip cyan">' + ic('verified') + 'Format Siap Cetak</span></div><div class="pratinjau-kartu"><div><div class="label" style="margin-bottom:10px">Sisi Depan</div><div id="kDepan"></div></div><div><div class="label" style="margin-bottom:10px">Sisi Belakang</div><div id="kBelakang"></div></div></div><p class="muted kecil">Barcode Code 128 berisi ' + esc(set('KARTU_FORMAT') === 'SBT4-NIS' ? 'SBT4-[NIS]' : 'NISN') + '. Untuk RFID/NFC, daftarkan UID kartu di detail siswa.</p>',
      '<div class="kartu-h"><div><h2>Pengaturan Cetak</h2><p>Pilih mode cetak dan target siswa</p></div></div><div class="label" style="margin-bottom:10px">Mode Tata Letak</div><div class="pilih-mode"><label><input type="radio" name="km" value="kelas"' + (this.kMode === 'kelas' ? ' checked' : '') + '><span><b>Per Kelas (Lembar A4/F4)</b><span class="muted">10–12 kartu per lembar dengan garis potong otomatis</span></span></label><label><input type="radio" name="km" value="satuan"' + (this.kMode === 'satuan' ? ' checked' : '') + '><span><b>Satuan (CR80 PVC)</b><span class="muted">Cetak langsung 1 siswa untuk printer kartu ID / kartu hilang</span></span></label></div>' +
      '<div class="field" style="margin-top:18px"><label>Pilih Kelas / Siswa</label><select class="inp" id="kKelas">' + S.M.kelasUrut.map((k) => '<option value="' + k.id_kelas + '"' + (k.id_kelas === this.kKelas ? ' selected' : '') + '>' + esc(k.nama_kelas) + ' (' + (S.boot.siswa || []).filter((x) => x.id_kelas === k.id_kelas && x.status === 'Aktif').length + ' Siswa)</option>').join('') + '</select></div>' +
      '<div class="field" style="margin-top:14px" id="kSiswaW"><label>Siswa</label><select class="inp" id="kSiswa"></select></div><div class="field" style="margin-top:14px" id="kKertasW"><label>Kertas</label><select class="inp" id="kKertas">' + UI.opsi([['A4', 'A4 (10 kartu)'], ['F4', 'F4 / Folio (12 kartu)']], this.kKertas || 'A4') + '</select></div>' +
      '<label class="cek" style="margin-top:14px"><input type="checkbox" id="kBel" checked> Sertakan sisi belakang</label><button class="btn btn-utama btn-lebar" id="kCetak" style="margin-top:20px">' + ic('print') + 'Cetak Kartu</button>');
    const isiSiswa = () => {
      const l = (S.boot.siswa || []).filter((x) => x.id_kelas === $('#kKelas').value && x.status === 'Aktif').sort((a, b) => a.nama_siswa.localeCompare(b.nama_siswa));
      $('#kSiswa').innerHTML = UI.opsi(l.map((x) => [x.id_siswa, x.nama_siswa + (x.status_kartu !== 'aktif' ? ' · ' + x.status_kartu : '')]), awalSiswa ? awalSiswa.id_siswa : '');
      return l;
    };
    const pratinjau = async () => {
      const x = S.M.siswa[$('#kSiswa').value] || (S.boot.siswa || []).find((s) => s.id_kelas === $('#kKelas').value);
      if (!x) { $('#kDepan').innerHTML = UI.kosong('Tidak ada siswa'); $('#kBelakang').innerHTML = ''; return; }
      $('#kDepan').innerHTML = '<div class="prev-kartu">' + DOK.kartuDepan(x) + '</div>'; $('#kBelakang').innerHTML = '<div class="prev-kartu">' + DOK.kartuBelakang(x) + '</div>'; this.skalaKartu();
      if (x.foto_url) { await UI.muatFoto(document.createElement('div')); const f = (UI._foto || {})[x.foto_url]; if (!f) { const r = await API.baca('siswa.foto', { ids: [x.foto_url] }).catch(() => ({})); if (r.success) { UI._foto = Object.assign(UI._foto || {}, r.data); } } const u = (UI._foto || {})[x.foto_url]; if (u) { $('#kDepan').innerHTML = '<div class="prev-kartu">' + DOK.kartuDepan(x, u) + '</div>'; this.skalaKartu(); } }
    };
    const atur = () => { this.kMode = $('[name=km]:checked').value; $('#kSiswaW').hidden = this.kMode !== 'satuan'; $('#kKertasW').hidden = this.kMode === 'satuan'; };
    $$('[name=km]').forEach((r) => r.onchange = atur);
    $('#kKelas').onchange = () => { this.kKelas = $('#kKelas').value; isiSiswa(); pratinjau(); };
    $('#kSiswa').onchange = pratinjau;
    $('#kCetak').onclick = (e) => prosesTombol(e.currentTarget, async () => {
      const list = this.kMode === 'satuan' ? [S.M.siswa[$('#kSiswa').value]].filter(Boolean) : isiSiswa();
      if (!list.length) throw new Error('Tidak ada siswa.');
      const ids = list.map((x) => x.foto_url).filter(Boolean), fotos = {};
      for (let i = 0; i < ids.length; i += 40) { const r = await API.baca('siswa.foto', { ids: ids.slice(i, i + 40) }).catch(() => ({})); if (r.success) Object.assign(fotos, r.data); }
      this.kKertas = $('#kKertas').value;
      if (this.kMode === 'satuan') {
        const x = list[0];
        UI.cetak('<div style="width:85.6mm;height:54mm;page-break-after:always">' + DOK.kartuDepan(x, fotos[x.foto_url]) + '</div>' + ($('#kBel').checked ? '<div style="width:85.6mm;height:54mm">' + DOK.kartuBelakang(x) + '</div>' : ''), { ukuran: '85.6mm 54mm' });
      } else {
        UI.cetak(DOK.lembar(list, 'depan', fotos, this.kKertas) + ($('#kBel').checked ? DOK.lembar(list, 'belakang', fotos, this.kKertas) : ''), { ukuran: this.kKertas === 'F4' ? '210mm 330mm' : 'A4' });
      }
      UI.toast('Dialog cetak dibuka', list.length + ' kartu. Atur skala 100% / "Ukuran sebenarnya" dan matikan header-footer browser.');
    });
    isiSiswa(); atur(); pratinjau();
  },

  skalaKartu() {
    $$('.prev-kartu').forEach((k) => { const w = k.parentElement.clientWidth, s = Math.min(1.7, Math.max(.6, w / k.offsetWidth)); k.style.transform = 'scale(' + s + ')'; k.style.marginBottom = (k.offsetHeight * (s - 1) + 8) + 'px'; });
  },
  /* ---------- Rapor */
  rapor(el) {
    const kelas = peran('superadmin', 'admin', 'kepsek', 'kurikulum') ? S.M.kelasUrut.map((k) => k.id_kelas) : (S.profil.kelasWali || []);
    if (!this.rKelas || !kelas.includes(this.rKelas)) this.rKelas = kelas[0];
    this.tata(el, '<div class="kartu-h"><div><h2>Pratinjau Rapor</h2><p>Kop sekolah, nilai & capaian, kehadiran, catatan, tanda tangan, dan QR verifikasi HMAC.</p></div><span class="chip putih" id="rpInfo"></span></div><div class="kertas" id="rpK"><div style="padding:30px">' + UI.sk(8) + '</div></div>',
      '<div class="kartu-h"><div><h2>Pengaturan Cetak</h2><p>Satu kelas sekaligus atau satu siswa</p></div></div><div class="field"><label>Kelas</label><select class="inp" id="rpKelas">' + UI.opsiKelas(this.rKelas, null, (k) => kelas.includes(k.id_kelas)) + '</select></div><div class="field" style="margin-top:14px"><label>Siswa</label><select class="inp" id="rpSiswa"></select></div>' +
      '<label class="cek" style="margin-top:14px"><input type="checkbox" id="rpQr" checked> QR verifikasi keaslian (HMAC)</label><button class="btn btn-utama btn-lebar" id="rpCetak" style="margin-top:20px">' + ic('print') + 'Cetak / Simpan PDF</button><button class="btn btn-garis btn-lebar" id="rpArsip" style="margin-top:12px">' + ic('cloud_upload') + 'Arsipkan PDF ke Drive</button><p class="muted kecil" style="margin-top:12px">Arsip membuat PDF resmi di folder Dokumen Resmi/Rapor beserta hash integritas.</p>');
    let data = [];
    const tampil = async () => { const i = Number($('#rpSiswa').value) || 0, r = data[i === -1 ? 0 : i]; if (!r) { $('#rpK').innerHTML = UI.kosong('Tidak ada data'); return; } $('#rpK').innerHTML = '<div class="skala-a4">' + await DOK.rapor(r) + '</div>'; DOK.skalakan($('#rpK')); };
    const muat = () => { this.rKelas = $('#rpKelas').value; API.swr('rapor.get', { id_kelas: this.rKelas }, (d) => { data = d; $('#rpSiswa').innerHTML = '<option value="-1">Semua siswa (' + d.length + ')</option>' + d.map((r, i) => '<option value="' + i + '">' + esc(r.siswa.nama) + '</option>').join(''); $('#rpInfo').textContent = d.filter((r) => r.catatan.status_validasi === 'valid').length + '/' + d.length + ' tervalidasi'; tampil(); }, { ttl: 30, simpan: false }).catch((e) => { $('#rpK').innerHTML = UI.kosong(e.message); }); };
    $('#rpKelas').onchange = muat; $('#rpSiswa').onchange = tampil;
    const pilih = () => { const i = Number($('#rpSiswa').value); return i === -1 ? data : [data[i]]; };
    $('#rpCetak').onclick = (e) => prosesTombol(e.currentTarget, () => this.cetakRapor(pilih(), $('#rpQr').checked));
    $('#rpArsip').onclick = (e) => prosesTombol(e.currentTarget, async () => { const l = pilih(); for (let i = 0; i < l.length; i++) { await this.arsipRapor(l[i], true); $('#rpArsip').innerHTML = ic('progress_activity') + ' ' + (i + 1) + '/' + l.length; } UI.toast('Arsip selesai', l.length + ' rapor tersimpan di Google Drive.'); });
    muat();
  },
  async cetakRapor(list, pakaiQr) {
    if (!list.length) throw new Error('Tidak ada rapor.');
    const qr = pakaiQr === false ? [] : await DOK.qrUntuk(list.map((r) => ({ judul: 'Rapor ' + r.siswa.nama + ' ' + r.ta.semester + ' ' + r.ta.tahun, ref: r.siswa.id_siswa + '|' + r.ta.id_ta })), 'rapor');
    const html = (await Promise.all(list.map((r, i) => DOK.rapor(r, qr[i])))).join('');
    UI.cetak(html, { ukuran: 'A4' });
  },
  async arsipRapor(r, diam) {
    if (!r) throw new Error('Pilih siswa.');
    const [qr] = await DOK.qrUntuk([{ judul: 'Rapor ' + r.siswa.nama + ' ' + r.ta.semester + ' ' + r.ta.tahun, ref: r.siswa.id_siswa + '|' + r.ta.id_ta }], 'rapor');
    let png = ''; try { png = await qrPng(qr.url); } catch (e) { }
    const qrImg = png ? { kode: qr.kode, url: qr.url, svg: '<img src="' + png + '" style="width:17mm;height:17mm" alt="QR">' } : qr;
    const css = await this.css();
    const res = await API.tulis('dokumen.arsip', { kode: qr.kode, html: await DOK.rapor(r, qrImg), css, nama: 'Rapor ' + r.kelas.nama + ' - ' + r.siswa.nama }, ['dokumen.']);
    if (!res.success) throw new Error(res.message);
    if (!diam) UI.toast('Diarsipkan ke Drive', r.siswa.nama + ' · hash ' + res.data.hash);
    return res.data;
  },
  async css() { if (!this._css) { try { this._css = await (await fetch('css/cetak.css')).text(); } catch (e) { this._css = ''; } } return this._css; },

  /* ---------- Leger */
  leger(el) {
    const kelas = peran('superadmin', 'admin', 'kepsek', 'kurikulum') ? S.M.kelasUrut.map((k) => k.id_kelas) : (S.profil.kelasWali || []);
    if (!this.lKelas || !kelas.includes(this.lKelas)) this.lKelas = kelas[0];
    this.tata(el, '<div class="kartu-h"><div><h2>Leger Nilai Kelas</h2><p>Satu halaman lanskap · nilai di bawah KKTP ditandai merah</p></div></div><div class="kertas" id="lgK"><div style="padding:30px">' + UI.sk(6) + '</div></div>',
      '<div class="kartu-h"><h2>Pengaturan</h2></div><div class="field"><label>Kelas</label><select class="inp" id="lgKelas">' + UI.opsiKelas(this.lKelas, null, (k) => kelas.includes(k.id_kelas)) + '</select></div><button class="btn btn-utama btn-lebar" id="lgCetak" style="margin-top:20px">' + ic('print') + 'Cetak Leger (PDF)</button><button class="btn btn-garis btn-lebar" id="lgX" style="margin-top:12px">' + ic('table_view') + 'Unduh Excel</button>');
    let d = null;
    const muat = () => { this.lKelas = $('#lgKelas').value; API.swr('leger.get', { id_kelas: this.lKelas }, (x) => { d = x; $('#lgK').innerHTML = '<div class="skala-a4">' + DOK.leger(d) + '</div>'; DOK.skalakan($('#lgK')); }, { ttl: 60, simpan: false }).catch((e) => { $('#lgK').innerHTML = UI.kosong(e.message); }); };
    $('#lgKelas').onchange = muat;
    $('#lgCetak').onclick = (e) => prosesTombol(e.currentTarget, async () => { if (!d) return; const [qr] = await DOK.qrUntuk([{ judul: 'Leger ' + d.kelas + ' ' + (d.ta.semester || '') + ' ' + (d.ta.tahun || ''), ref: this.lKelas + '|' + (d.ta.id_ta || '') }], 'leger'); UI.cetak(DOK.leger(d, qr), { ukuran: 'A4 landscape' }); });
    $('#lgX').onclick = () => { if (d) eksporXlsx('Leger ' + d.kelas, ['No', 'NIS', 'NISN', 'Nama'].concat(d.mapel.map((m) => m.nama), ['Jumlah', 'Rata-rata', 'Rank', 'S', 'I', 'A']), d.rows.map((r, i) => [i + 1, r.nis, r.nisn, r.nama].concat(r.nilai, [r.jumlah, r.rata, r.rank || '', r.S, r.I, r.A])), 'Leger Nilai ' + d.kelas); };
    muat();
  },

  /* ---------- Rekap presensi (dokumen) */
  presensi(el) {
    const kelasF = peran('superadmin', 'admin', 'kepsek') ? null : (k) => (S.profil.kelasWali || []).includes(k.id_kelas);
    const now = new Date(hariIni() + 'T12:00:00'), bl = [['', 'Semester aktif']];
    for (let i = 0; i < 7; i++) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); bl.push([d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2), BULAN[d.getMonth()] + ' ' + d.getFullYear()]); }
    this.tata(el, '<div class="kartu-h"><div><h2>Rekap Presensi</h2><p>Bulanan atau kumulatif semester, siap tanda tangan wali kelas.</p></div></div><div id="rpTbl">' + UI.sk(6) + '</div>',
      '<div class="kartu-h"><h2>Pengaturan</h2></div><div class="field"><label>Kelas</label><select class="inp" id="rpsKelas">' + UI.opsiKelas((S.profil.kelasWali || [])[0] || '', kelasF ? null : 'Semua kelas', kelasF) + '</select></div><div class="field" style="margin-top:14px"><label>Periode</label><select class="inp" id="rpsBln">' + UI.opsi(bl, bl[1][0]) + '</select></div><button class="btn btn-utama btn-lebar" id="rpsCetak" style="margin-top:20px">' + ic('print') + 'Cetak PDF</button><button class="btn btn-garis btn-lebar" id="rpsX" style="margin-top:12px">' + ic('table_view') + 'Unduh Excel</button>');
    let rows = [];
    const hd = ['No', 'NIS', 'Nama', 'Kelas', 'H', 'S', 'I', 'A', 'Telat', '%'];
    const muat = () => {
      const b = $('#rpsBln').value, q = { id_kelas: $('#rpsKelas').value };
      if (b) { const [y, m] = b.split('-').map(Number); q.dari = b + '-01'; q.sampai = b + '-' + new Date(y, m, 0).getDate(); }
      API.swr('presensi.rekap', q, (d) => { rows = d.rows; const t = UI.tabel($('#rpTbl'), { satuan: 'siswa', perHal: 12, kolom: [{ k: 'nama', label: 'Nama', render: (r) => '<b>' + esc(r.nama) + '</b>' }, { k: 'kelas', label: 'Kelas' }, { k: 'H', label: 'H', cls: 'c' }, { k: 'S', label: 'S', cls: 'c' }, { k: 'I', label: 'I', cls: 'c' }, { k: 'A', label: 'A', cls: 'c pink' }, { k: 'persen', label: '%', cls: 'c', render: (r) => angka(r.persen) + '%' }] }); t.set(rows); }, { ttl: 60 }).catch(UI.galat);
    };
    const tabel = () => rows.map((r, i) => [i + 1, r.nis, r.nama, r.kelas, r.H, r.S, r.I, r.A, r.telat, r.persen]);
    $('#rpsKelas').onchange = muat; $('#rpsBln').onchange = muat;
    $('#rpsCetak').onclick = () => UI.pdfTabel('Rekap Presensi ' + ($('#rpsBln').selectedOptions[0] || {}).textContent, hd, tabel(), $('#rpsKelas').value ? 'Kelas ' + namaKelas($('#rpsKelas').value) : 'Semua kelas');
    $('#rpsX').onclick = () => eksporXlsx('Rekap Presensi', hd, tabel(), 'Rekap Presensi ' + ($('#rpsBln').selectedOptions[0] || {}).textContent);
    muat();
  },

  /* ---------- Kartu jadwal mengajar guru & jadwal kelas */
  jadwal(el) {
    this.tata(el, '<div class="kartu-h"><div><h2>Kartu Jadwal</h2><p>Jadwal mengajar guru atau jadwal kelas dalam satu halaman.</p></div></div><div id="jdPrev">' + UI.sk(6) + '</div>',
      '<div class="kartu-h"><h2>Pengaturan</h2></div><div class="pilih-mode"><label><input type="radio" name="jdm" value="guru" checked><span><b>Jadwal mengajar guru</b></span></label><label><input type="radio" name="jdm" value="kelas"><span><b>Jadwal kelas</b></span></label></div><div class="field" style="margin-top:14px"><label>Pilih</label><select class="inp" id="jdSel"></select></div><button class="btn btn-utama btn-lebar" id="jdCetak" style="margin-top:20px">' + ic('print') + 'Cetak PDF</button>');
    let data = null;
    const isiSel = () => { const g = $('[name=jdm]:checked').value === 'guru'; $('#jdSel').innerHTML = g ? UI.opsiGuru(S.profil.id_ref) : UI.opsiKelas((S.profil.kelasWali || [])[0]); };
    const tabel = () => {
      const g = $('[name=jdm]:checked').value === 'guru', id = $('#jdSel').value, hari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const rows = data.rows.filter((r) => r.jenis === 'Pelajaran' && (g ? r.id_guru === id : r.id_kelas === id));
      return (S.boot.jampel || []).map((j) => ['Jam ke-' + j.jam_ke + ' (' + j.mulai + '-' + j.selesai + ')'].concat(hari.map((h) => rows.filter((r) => r.hari_tanggal === h && Number(r.jam_ke) === Number(j.jam_ke)).map((r) => r.nama_mapel + ' · ' + (g ? namaKelas(r.id_kelas) : r.nama_guru) + ' · ' + (r.ruang || '')).join('; '))));
    };
    const judul = () => ($('[name=jdm]:checked').value === 'guru' ? 'Jadwal Mengajar ' : 'Jadwal Kelas ') + ($('#jdSel').selectedOptions[0] || {}).textContent;
    const prev = () => { if (!data) return; const t = tabel(); $('#jdPrev').innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Jam</th><th>Senin</th><th>Selasa</th><th>Rabu</th><th>Kamis</th><th>Jumat</th><th>Sabtu</th></tr></thead><tbody>' + t.map((r) => '<tr>' + r.map((c, i) => '<td style="' + (i ? 'font-size:12.5px' : 'white-space:nowrap') + '">' + esc(c || '—') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'; };
    $$('[name=jdm]').forEach((r) => r.onchange = () => { isiSel(); prev(); }); $('#jdSel').onchange = prev;
    $('#jdCetak').onclick = () => UI.pdfTabel(judul(), ['Jam', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], tabel(), 'Semester ' + S.M.ta.semester + ' ' + S.M.ta.tahun);
    isiSel();
    API.swr('jadwal.list', {}, (d) => { data = d; prev(); }, { ttl: 120 }).catch(UI.galat);
  },

  /* ---------- Arsip dokumen resmi (Drive) */
  arsip(el) {
    el.innerHTML = '<section class="kartu tabel"><div class="kartu-h"><div><h2>Arsip Dokumen Resmi</h2><p>Dokumen ber-QR yang diterbitkan. Kode dapat diverifikasi publik di halaman verifikasi.</p></div><a class="btn btn-garis btn-kecil" href="verifikasi.html" target="_blank" rel="noopener">' + ic('qr_code_2') + 'Halaman verifikasi</a></div><div id="arTbl">' + UI.sk(6) + '</div></section>';
    API.swr('dokumen.list', {}, (d) => {
      const t = UI.tabel($('#arTbl'), { satuan: 'dokumen', perHal: 15, cari: (r) => r.judul + r.kode, kolom: [{ k: 'judul', label: 'Dokumen', render: (r) => '<b>' + esc(r.judul) + '</b><br><small class="muted num">' + esc(r.kode) + '</small>' }, { k: 'jenis', label: 'Jenis', render: (r) => '<span class="chip ungu">' + esc(r.jenis) + '</span>' }, { k: 'dibuat', label: 'Diterbitkan', render: (r) => esc(waktuRelatif(r.dibuat)) + '<br><small class="muted">' + esc(r.oleh) + '</small>' }, { k: 'status', label: 'Status', render: (r) => '<span class="chip ' + (r.status === 'TERBIT' ? 'cyan' : 'abu') + '">' + esc(r.status === 'TERBIT' ? 'PDF di Drive' : 'Dicetak') + '</span>' }, { label: '', cls: 'r', sort: false, render: (r) => r.url ? '<a class="btn btn-garis btn-kecil" target="_blank" rel="noopener" href="' + esc(r.url) + '">' + ic('open_in_new') + 'Buka</a>' : '' }] });
      t.set(d);
    }, { ttl: 30 }).catch((e) => { $('#arTbl').innerHTML = UI.kosong(e.message); });
  }
};
