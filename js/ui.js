/* ui.js — Komponen antarmuka: toast, modal, konfirmasi, menu, tabel data (cari/filter/urut/halaman), pilihan, grafik ringan,
   status presensi, bunyi beep, cetak dokumen & PDF tabel. */
'use strict';
const ic = (n, cls) => '<span class="ms' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + n + '</span>';

const UI = {
  toast(judul, pesan, jenis) {
    const w = $('#toasts'), t = document.createElement('div');
    t.className = 'toast ' + (jenis || '');
    t.innerHTML = '<div class="ikon">' + ic(jenis === 'err' ? 'error' : jenis === 'warn' ? 'warning' : 'check_circle') + '</div><div><b></b><span></span></div>';
    $('b', t).textContent = judul; $('span', t).textContent = pesan || '';
    w.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, jenis === 'err' ? 6000 : 3200);
  },
  galat(e) { UI.toast('Gagal', e && e.message ? e.message : String(e), 'err'); },

  modal(o) {
    const lp = document.createElement('div');
    lp.className = 'lapis';
    lp.innerHTML = '<div class="modal ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true"><div class="modal-h"><div><h3></h3>' + (o.sub ? '<p></p>' : '') + '</div><button class="aksi-ikon" data-tutup aria-label="Tutup">' + ic('close') + '</button></div><div class="modal-b"></div>' + (o.tombol && o.tombol.length ? '<div class="modal-f"></div>' : '') + '</div>';
    $('h3', lp).textContent = o.judul; if (o.sub) $('p', lp).textContent = o.sub;
    const b = $('.modal-b', lp); if (typeof o.isi === 'string') b.innerHTML = o.isi; else if (o.isi) b.appendChild(o.isi);
    const tutup = () => { lp.remove(); document.removeEventListener('keydown', esc); if (o.saatTutup) o.saatTutup(); };
    const esc = (e) => { if (e.key === 'Escape') tutup(); };
    document.addEventListener('keydown', esc);
    lp.addEventListener('mousedown', (e) => { if (e.target === lp && !o.wajib) tutup(); });
    $('[data-tutup]', lp).onclick = tutup;
    (o.tombol || []).forEach((t) => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (t.kelas || 'btn-garis'); btn.innerHTML = (t.ikon ? ic(t.ikon) : '') + esc(t.teks);
      btn.onclick = async () => { if (!t.aksi) return tutup(); const lama = btn.innerHTML; btn.disabled = true; btn.innerHTML = ic('progress_activity') + ' Memproses…'; try { const r = await t.aksi(ctx); if (r !== false) tutup(); } catch (e) { UI.galat(e); } finally { btn.disabled = false; btn.innerHTML = lama; } };
      $('.modal-f', lp).appendChild(btn);
    });
    document.body.appendChild(lp);
    const ctx = { el: lp, body: b, tutup };
    setTimeout(() => { const f = $('input:not([type=hidden]):not([readonly]), select, textarea', b); if (f && !o.tanpaFokus && window.innerWidth > 900) f.focus(); }, 30);
    return ctx;
  },
  konfirm(judul, pesan, teksOk, bahaya) {
    return new Promise((ok) => {
      UI.modal({ judul, isi: '<p style="margin:0;line-height:1.7">' + esc(pesan) + '</p>', saatTutup: () => ok(false),
        tombol: [{ teks: 'Batal' }, { teks: teksOk || 'Ya, lanjutkan', kelas: bahaya ? 'btn-hapus' : 'btn-utama', aksi: (c) => { c.tutupTanpa = true; ok(true); } }] });
    });
  },
  menu(anchor, items) {
    $$('.menu-pop').forEach((m) => m.remove());
    const m = document.createElement('div'); m.className = 'menu-pop';
    items.forEach((it) => { if (!it) return; const b = document.createElement('button'); b.innerHTML = ic(it.ikon || 'chevron_right') + esc(it.teks); b.onclick = () => { m.remove(); it.aksi(); }; m.appendChild(b); });
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = Math.min(r.bottom + 8, innerHeight - m.offsetHeight - 10) + 'px';
    m.style.left = Math.max(10, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 10)) + 'px';
    setTimeout(() => document.addEventListener('mousedown', function f(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', f); } }), 0);
  },

  /* ---------- pilihan */
  opsiKelas(nilai, semua, filter) {
    const list = S.M.kelasUrut.filter((k) => !filter || filter(k));
    return (semua ? '<option value="">' + esc(semua) + '</option>' : '') + list.map((k) => '<option value="' + esc(k.id_kelas) + '"' + (k.id_kelas === nilai ? ' selected' : '') + '>' + esc(k.nama_kelas) + '</option>').join('');
  },
  opsi(list, nilai, kosong) { return (kosong !== undefined ? '<option value="">' + esc(kosong) + '</option>' : '') + list.map((o) => { const v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(nilai) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); },
  opsiGuru(nilai, kosong) { return UI.opsi(Object.values(S.M.guru).sort((a, b) => String(a.nama_guru).localeCompare(b.nama_guru)).map((g) => [g.id_guru, g.nama_guru]), nilai, kosong); },
  opsiAmpu(list, nilai, kosong) { return UI.opsi(list.map((a) => [a.id_ampu, namaKelas(a.id_kelas) + ' · ' + a.nama_mapel]).sort((a, b) => urutKelas(a[1], b[1])), nilai, kosong); },

  /* ---------- status & chip */
  status(st, ket) {
    const m = { H: ['Hadir', 'cyan'], S: ['Sakit', 'ungu'], I: ['Izin', 'oranye'], A: ['Alpa', 'pink'] }[st] || [st || 'Belum', 'abu'];
    return '<span class="chip ' + m[1] + '">' + m[0] + (ket && ket !== 'Tepat Waktu' ? ' · ' + esc(ket) : '') + '</span>';
  },
  telat(k) { return k === 'Terlambat' ? '<span class="chip pink">Terlambat</span>' : k === 'Pulang Cepat' ? '<span class="chip oranye">Pulang Cepat</span>' : k ? '<span class="chip cyan">Tepat Waktu</span>' : ''; },
  sk(n, tinggi) { return Array.from({ length: n || 4 }, () => '<div class="sk sk-baris" style="' + (tinggi ? 'height:' + tinggi + 'px' : '') + '"></div>').join(''); },
  kosong(teks, ikon) { return '<div class="kosong">' + ic(ikon || 'inbox') + esc(teks || 'Belum ada data') + '</div>'; },
  fotoMini(x, ukuran) { return '<span class="foto-mini" data-foto="' + esc(x.foto_url || '') + '" style="' + (ukuran ? 'width:' + ukuran + 'px;height:' + ukuran + 'px' : '') + '">' + esc(inisial(x.nama_siswa || x.nama)) + '</span>'; },

  /* ---------- Tabel data: cari, filter, urut, halaman. Re-render hanya tbody (tanpa destroy). */
  tabel(wadah, cfg) {
    const st = { data: [], hal: 1, q: '', urut: cfg.urut || null, arah: 1, filter: {} };
    wadah.innerHTML = '<div class="tbl-wrap"><table class="tbl ' + (cfg.kelas || '') + '"><thead><tr>' + cfg.kolom.map((k, i) => '<th class="' + (k.cls || '') + '" data-i="' + i + '" style="' + (k.sort !== false && k.k ? 'cursor:pointer' : '') + (k.lebar ? ';width:' + k.lebar : '') + '">' + esc(k.label) + '</th>').join('') + '</tr></thead><tbody></tbody></table></div>' + (cfg.perHal === 0 ? '' : '<div class="kaki-tabel"><span class="info muted"></span><div class="halaman"></div></div>');
    const tbody = $('tbody', wadah);
    $$('th', wadah).forEach((th) => th.onclick = () => { const k = cfg.kolom[th.dataset.i]; if (!k.k || k.sort === false) return; st.arah = st.urut === k.k ? -st.arah : 1; st.urut = k.k; gambar(); });
    function tersaring() {
      let d = st.data;
      if (st.q && cfg.cari) { const q = st.q.toLowerCase(); d = d.filter((r) => cfg.cari(r).toLowerCase().includes(q)); }
      Object.keys(st.filter).forEach((f) => { const v = st.filter[f]; if (v !== '' && v !== undefined) d = d.filter((r) => String(typeof f === 'function' ? f(r) : r[f]) === String(v)); });
      if (st.urut) { const u = st.urut; d = d.slice().sort((a, b) => { const x = a[u], y = b[u]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true })) * st.arah; }); }
      return d;
    }
    function gambar() {
      const d = tersaring(), per = cfg.perHal === 0 ? d.length || 1 : (cfg.perHal || 10), maks = Math.max(1, Math.ceil(d.length / per));
      st.hal = Math.min(st.hal, maks);
      const awal = (st.hal - 1) * per, isi = d.slice(awal, awal + per);
      tbody.innerHTML = isi.length ? isi.map((r, i) => '<tr data-i="' + (awal + i) + '" class="' + (cfg.kelasBaris ? cfg.kelasBaris(r, awal + i) : '') + '">' + cfg.kolom.map((k) => '<td class="' + (k.cls || '') + '">' + (k.render ? k.render(r, awal + i) : esc(r[k.k])) + '</td>').join('') + '</tr>').join('')
        : '<tr><td colspan="' + cfg.kolom.length + '">' + UI.kosong(cfg.kosong) + '</td></tr>';
      if (cfg.perHal !== 0) {
        $('.info', wadah).innerHTML = d.length ? 'Menampilkan <b>' + (awal + 1) + '–' + Math.min(awal + per, d.length) + '</b> dari <b>' + d.length + '</b> ' + esc(cfg.satuan || 'data') : '';
        $('.halaman', wadah).innerHTML = maks > 1 ? halamanHtml(st.hal, maks) : '';
        $$('.halaman button', wadah).forEach((b) => b.onclick = () => { st.hal = Number(b.dataset.h); gambar(); wadah.scrollIntoView({ block: 'nearest' }); });
      }
      if (cfg.saatGambar) cfg.saatGambar(tbody, isi);
      UI.muatFoto(tbody);
    }
    tbody.addEventListener('click', (e) => { const b = e.target.closest('[data-aksi]'); if (!b || !cfg.aksi) return; const tr = b.closest('tr'); cfg.aksi(b.dataset.aksi, tersaring()[Number(tr.dataset.i)], b); });
    return {
      set(data) { st.data = data || []; gambar(); }, cari(q) { st.q = q; st.hal = 1; gambar(); }, saring(k, v) { st.filter[k] = v; st.hal = 1; gambar(); },
      data: () => tersaring(), semua: () => st.data, gambar
    };
  },

  /* pas foto siswa privat: diambil lewat API (cache lokal sesi) */
  async muatFoto(root) {
    const els = $$('[data-foto]', root).filter((e) => e.dataset.foto && !e.dataset.selesai);
    if (!els.length) return;
    UI._foto = UI._foto || {};
    const perlu = [...new Set(els.map((e) => e.dataset.foto))].filter((id) => !(id in UI._foto));
    if (perlu.length) {
      try { const r = await API.baca('siswa.foto', { ids: perlu.slice(0, 60) }); if (r.success) Object.assign(UI._foto, r.data); } catch (e) { }
    }
    els.forEach((e) => { const u = UI._foto[e.dataset.foto]; if (u) { e.innerHTML = '<img alt="" src="' + u + '" style="width:100%;height:100%;object-fit:cover">'; e.dataset.selesai = 1; } });
  },

  /* ---------- grafik ringan */
  batang(data, opt = {}) {
    const maks = Math.max(opt.maks || 0, ...data.map((d) => d.nilai), 1);
    return '<div class="batang" style="height:' + (opt.tinggi || 190) + 'px">' + data.map((d, i) => '<div><span class="nilai ' + (d.sorot ? 'teal' : '') + '">' + esc(d.teks !== undefined ? d.teks : angka(d.nilai)) + '</span><i class="tb ' + (d.sorot || i === data.length - 1 ? '' : 'muda') + '" style="height:' + Math.max(3, d.nilai / maks * 100) + '%" title="' + esc(d.label + ': ' + d.nilai) + '"></i><span class="lbl ' + (d.sorot ? 'teal tebal' : '') + '">' + esc(d.label) + '</span></div>').join('') + '</div>';
  },
  progres(items) {
    const warna = ['var(--teal)', 'var(--teal)', 'var(--ungu)', 'var(--pink)', '#2BA6A0', '#F9A34A'];
    return '<div class="progres">' + items.map((it, i) => '<div><div class="atas"><span>' + esc(it.label) + '</span><b class="' + (it.nilai < (it.batas || 0) ? 'pink' : 'teal') + '">' + angka(it.nilai, 0) + (it.satuan === undefined ? '%' : it.satuan) + '</b></div><div class="bar"><i style="width:' + Math.min(100, it.nilai) + '%;background:' + (it.nilai < (it.batas || 0) ? 'var(--pink)' : warna[i % warna.length]) + '"></i></div></div>').join('') + '</div>';
  },
  segPresensi(p) {
    const tot = Math.max(1, (p.H || 0) + (p.S || 0) + (p.I || 0) + (p.A || 0) + (p.belum || 0));
    return '<div class="bar-seg"><i class="seg-h" style="width:' + (p.H / tot * 100) + '%"></i><i class="seg-s" style="width:' + ((p.S + p.I) / tot * 100) + '%"></i><i class="seg-a" style="width:' + (p.A / tot * 100) + '%"></i></div>';
  },

  /* ---------- beep (WebAudio) */
  beep(ok) {
    try {
      UI._ac = UI._ac || new (window.AudioContext || window.webkitAudioContext)();
      const ac = UI._ac, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = ok === false ? 220 : ok === 'dup' ? 520 : 1046;
      g.gain.setValueAtTime(.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(.35, ac.currentTime + .01); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + (ok === false ? .45 : .16));
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .5);
      if (navigator.vibrate) navigator.vibrate(ok === false ? [80, 60, 80] : 40);
    } catch (e) { }
  },

  /* ---------- cetak: isi #cetak lalu dialog cetak browser (Simpan sebagai PDF) */
  async cetak(html, opt = {}) {
    const c = $('#cetak');
    c.innerHTML = '<style>@page{size:' + (opt.ukuran || 'A4') + ';margin:' + (opt.margin || '0') + '}</style>' + html;
    try { await document.fonts.ready; } catch (e) { }
    await Promise.all($$('img', c).map((im) => im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; })));
    setTimeout(() => { window.print(); }, 60);
  },
  pdfTabel(judul, header, rows, sub) {
    const st = S.boot.setting || {};
    const html = '<div class="dok-tabel"><div class="kop-ringkas"><b>' + esc(st.SEKOLAH_NAMA) + '</b><span>' + esc(st.SEKOLAH_ALAMAT) + '</span></div><h2>' + esc(judul) + '</h2>' + (sub ? '<p class="sub">' + esc(sub) + '</p>' : '') +
      '<table><thead><tr>' + header.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table><p class="dicetak">Dicetak ' + tglPanjang(hariIni()) + ' ' + jamKini() + ' WIT · SIAKAD</p></div>';
    UI.cetak(html, { ukuran: header.length > 7 ? 'A4 landscape' : 'A4', margin: '12mm' });
  },
  tombolUnduh(id) { return '<div class="baris-aksi"><button class="btn btn-utama btn-kecil" id="' + id + 'X">' + ic('table_view') + 'Unduh Excel</button><button class="btn btn-garis btn-kecil" id="' + id + 'P">' + ic('picture_as_pdf') + 'Unduh PDF</button></div>'; }
};
function halamanHtml(h, maks) {
  const b = (n, t, dis) => '<button data-h="' + n + '"' + (n === h && !t ? ' class="aktif"' : '') + (dis ? ' disabled' : '') + '>' + (t || n) + '</button>';
  let out = b(h - 1, ic('chevron_left'), h === 1);
  const set = new Set([1, maks, h - 1, h, h + 1].filter((x) => x >= 1 && x <= maks));
  let prev = 0;
  [...set].sort((a, c) => a - c).forEach((n) => { if (n - prev > 1) out += '<button disabled>…</button>'; out += b(n); prev = n; });
  return out + b(h + 1, ic('chevron_right'), h === maks);
}
/** Ikat tombol aksi dengan status memproses. */
async function prosesTombol(btn, fn) {
  const lama = btn.innerHTML; btn.disabled = true; btn.innerHTML = ic('progress_activity') + ' Memproses…';
  try { return await fn(); } catch (e) { UI.galat(e); } finally { btn.disabled = false; btn.innerHTML = lama; }
}
/** Ambil nilai form sederhana [name] dalam elemen. */
function nilaiForm(root) { const o = {}; $$('[name]', root).forEach((e) => { o[e.name] = e.type === 'checkbox' ? e.checked : e.value.trim(); }); return o; }
const HAL = {};
