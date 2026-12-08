/* core.js — Lapisan data: API GAS (POST text/plain anti-CORS), cache SWR (memori + localStorage), dedup request in-flight,
   batcher otomatis, invalidasi terarah setelah tulis, status sesi, peta data master, utilitas tanggal & format. */
'use strict';
const S = { token: '', boot: null, profil: null, M: {}, rute: '', hal: null };
const LS = {
  get(k, d) { try { const v = localStorage.getItem('siakad.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('siakad.' + k, JSON.stringify(v)); } catch (e) { LS.bersihCache(); } },
  del(k) { try { localStorage.removeItem('siakad.' + k); } catch (e) { } },
  bersihCache() { try { Object.keys(localStorage).filter((k) => k.indexOf('siakad.c:') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { } }
};

/* ================= API ================= */
const API = (() => {
  const url = () => (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
  const inflight = {}, mem = new Map();
  let antre = [], timer = null, epoch = 0;
  const BACA = /^(boot|dashboard|siswa\.foto|.*\.(list|get|rekap|riwayat|harian|terbaru|sesi|statistik|templates|config|info))$/;

  async function kirim(action, data, opts = {}) {
    if (!/^https?:\/\//.test(url())) throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js');
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), opts.timeout || 45000);
    let res;
    try {
      res = await fetch(url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, token: S.token, data: data || {} }), signal: ctrl.signal, redirect: 'follow' });
    } catch (e) { throw new Error(e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa internet.'); }
    finally { clearTimeout(to); }
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Server membalas tidak valid. Periksa URL /exec & akses "Siapa saja".'); }
    if (j.authError) { App.keluar(true); throw new Error(j.message); }
    return j;
  }
  /* batcher: beberapa baca dalam satu tick → satu eksekusi server */
  function viaBatch(action, data) {
    return new Promise((ok, no) => {
      antre.push({ action, data, ok, no });
      if (!timer) timer = setTimeout(async () => {
        const q = antre; antre = []; timer = null;
        if (q.length === 1) { kirim(q[0].action, q[0].data).then(q[0].ok, q[0].no); return; }
        try {
          const r = await kirim('batch', { calls: q.map((c) => ({ action: c.action, data: c.data })) });
          if (!r.success) throw new Error(r.message);
          q.forEach((c, i) => c.ok(r.data[i]));
        } catch (e) { q.forEach((c) => c.no(e)); }
      }, 0);
    });
  }
  const kunci = (a, d) => a + ':' + JSON.stringify(d || {});

  /** Baca dengan dedup in-flight + batch. Mengembalikan objek respons {success,data,...}. */
  function baca(action, data) {
    const k = epoch + '|' + kunci(action, data);
    if (inflight[k]) return inflight[k];
    const p = (BACA.test(action) ? viaBatch(action, data) : kirim(action, data)).finally(() => { delete inflight[k]; });
    inflight[k] = p;
    return p;
  }
  /** Tulis. hapus = daftar awalan action yang cachenya dibuang (invalidasi terarah). */
  async function tulis(action, data, hapus) {
    epoch++;
    const r = await kirim(action, data, { timeout: 90000 });
    if (r.success) buang(hapus || []);
    return r;
  }
  function buang(prefixes) {
    [...mem.keys()].forEach((k) => { if (prefixes.some((p) => k.indexOf(p) === 0)) mem.delete(k); });
    try { Object.keys(localStorage).forEach((k) => { if (k.indexOf('siakad.c:') === 0 && prefixes.some((p) => k.slice(9).indexOf(p) === 0)) localStorage.removeItem(k); }); } catch (e) { }
  }
  /**
   * SWR: panggil cb(data, dariCache) segera bila ada cache, lalu ambil versi segar (bila basi) dan panggil cb lagi bila berubah.
   * opts.ttl detik (default 60) · opts.simpan = simpan ke localStorage (default true)
   */
  async function swr(action, data, cb, opts = {}) {
    const k = kunci(action, data), ttl = (opts.ttl === undefined ? 60 : opts.ttl) * 1000;
    let c = mem.get(k);
    if (!c && opts.simpan !== false) { c = LS.get('c:' + k + ':' + (S.profil || {}).id_user); if (c) mem.set(k, c); }
    if (c) cb(c.d, true);
    if (c && Date.now() - c.t < ttl && !opts.paksa) return c.d;
    try {
      const r = await baca(action, data);
      if (!r.success) throw new Error(r.message);
      const sama = c && c.s === JSON.stringify(r.data);
      const isi = { d: r.data, t: Date.now(), s: sama ? c.s : JSON.stringify(r.data) };
      mem.set(k, isi);
      if (opts.simpan !== false && isi.s.length < 400000) LS.set('c:' + k + ':' + (S.profil || {}).id_user, isi);
      if (!sama) cb(r.data, false);
      return r.data;
    } catch (e) {
      if (!c) throw e;
      UI.toast('Mode luring', 'Menampilkan data tersimpan. ' + e.message, 'warn');
      return c.d;
    }
  }
  function prefetch(action, data, ttl) { const k = kunci(action, data), c = mem.get(k); if (c && Date.now() - c.t < (ttl || 60) * 1000) return; swr(action, data, () => { }, { ttl }).catch(() => { }); }
  return { kirim, baca, tulis, swr, buang, prefetch, url };
})();

/* ================= Data master (dari boot) ================= */
function bangunPeta(b) {
  const M = { kelas: {}, siswa: {}, guru: {}, mapel: {}, ampu: {}, jam: {}, kodeSiswa: {} };
  (b.kelas || []).forEach((x) => { M.kelas[x.id_kelas] = x; });
  (b.guru || []).forEach((x) => { M.guru[x.id_guru] = x; });
  (b.mapel || []).forEach((x) => { M.mapel[x.kode_mapel] = x; });
  (b.ampu || []).forEach((x) => { M.ampu[x.id_ampu] = x; });
  (b.jampel || []).forEach((x) => { M.jam[x.jam_ke] = x; });
  (b.siswa || []).forEach((x) => {
    M.siswa[x.id_siswa] = x;
    [x.kode_barcode, x.nisn, x.nis, 'SBT4-' + x.nis].forEach((k) => { if (k) M.kodeSiswa[String(k).toUpperCase()] = x; });
    if (x.uid_rfid_nfc) M.kodeSiswa['UID:' + normUid(x.uid_rfid_nfc)] = x;
  });
  M.kelasUrut = (b.kelas || []).slice().sort((a, c) => urutKelas(a.nama_kelas, c.nama_kelas));
  M.ta = (b.ta || []).find((t) => t.id_ta === b.taAktif) || {};
  S.M = M;
  return M;
}
function urutKelas(a, b) { const t = { X: 1, XI: 2, XII: 3, XIII: 4 }; const pa = String(a).split(' '), pb = String(b).split(' '); return (t[pa[0]] || 9) - (t[pb[0]] || 9) || String(a).localeCompare(String(b), 'id', { numeric: true }); }
function normUid(u) { return String(u || '').toUpperCase().replace(/[^0-9A-F]/g, '').replace(/^0+/, ''); }
function cariSiswaKode(k) {
  k = String(k || '').trim(); if (!k) return null;
  return S.M.kodeSiswa[k.toUpperCase()] || S.M.kodeSiswa['UID:' + normUid(k)] || (/^\d+$/.test(k) ? S.M.kodeSiswa['UID:' + normUid(Number(k).toString(16))] : null) || null;
}
const namaKelas = (id) => (S.M.kelas[id] || {}).nama_kelas || '-';
const peran = (...r) => S.profil && r.includes(S.profil.role);
const bisaPenuh = () => peran('superadmin', 'admin');
const isWali = () => S.profil && (S.profil.role === 'wali' || (S.profil.kelasWali || []).length > 0);
const isGuru = () => S.profil && ((S.profil.ampu || []).length > 0 || peran('guru', 'wali'));
const set = (k) => ((S.boot || {}).setting || {})[k] || '';

/* ================= Utilitas ================= */
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLN = BULAN.map((b) => b.slice(0, 3)).map((b) => (b === 'Agu' ? 'Agu' : b));
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const TZ = 'Asia/Jayapura';
function bagianWaktu(d) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hour12: false }).formatToParts(d || new Date()).forEach((x) => { p[x.type] = x.value; });
  return p;
}
function hariIni() { const p = bagianWaktu(); return p.year + '-' + p.month + '-' + p.day; }
function jamKini() { const p = bagianWaktu(); return (p.hour === '24' ? '00' : p.hour) + ':' + p.minute; }
function namaHariIni() { return HARI[new Date(hariIni() + 'T12:00:00').getDay()]; }
function tglPanjang(t) { if (!t) return '-'; const [y, m, d] = String(t).slice(0, 10).split('-'); return Number(d) + ' ' + BULAN[Number(m) - 1] + ' ' + y; }
function tglPendek(t) { if (!t) return '-'; const [y, m, d] = String(t).slice(0, 10).split('-'); return ('0' + Number(d)).slice(-2) + ' ' + BULAN[Number(m) - 1].slice(0, 3) + ' ' + y; }
function waktuRelatif(iso) {
  if (!iso) return '-'; const t = String(iso), tgl = t.slice(0, 10), jam = t.slice(11, 16);
  if (tgl === hariIni()) return 'Hari ini, ' + jam + ' WIT';
  const kmrn = new Date(new Date(hariIni() + 'T12:00:00').getTime() - 864e5).toISOString().slice(0, 10);
  return (tgl === kmrn ? 'Kemarin' : tglPendek(tgl)) + (jam ? ', ' + jam + ' WIT' : '');
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 250); }; };
const inisial = (n) => String(n || '?').replace(/^(drs?|dr|h|hj|ir|prof)\.?\s+/i, '').split(/[\s,]+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const lencanaKelas = (nama) => { const p = String(nama || '').split(' '); return (p[0] || '').replace('XII', 'X').slice(0, 1) + (p[1] || '').slice(0, 1) + (p[2] || p[0] || '').slice(-1); };
const angka = (n, d) => (n === '' || n === null || n === undefined || isNaN(n) ? '-' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 1 : d }));
function muatSkrip(src) {
  muatSkrip.c = muatSkrip.c || {};
  if (!muatSkrip.c[src]) muatSkrip.c[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete muatSkrip.c[src]; no(new Error('Gagal memuat pustaka: ' + src.split('/').pop())); }; document.head.appendChild(s); });
  return muatSkrip.c[src];
}
const LIB = {
  xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  qr: 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
  qrscan: 'https://cdnjs.cloudflare.com/ajax/libs/html5-qrcode/2.3.8/html5-qrcode.min.js'
};

/* ================= Barcode Code 128 (SVG, tanpa pustaka) ================= */
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
function code128(teks) {
  teks = String(teks || '');
  let kode;
  if (/^\d+$/.test(teks) && teks.length % 2 === 0 && teks.length >= 4) { // set C (angka berpasangan, lebih rapat)
    kode = [105]; for (let i = 0; i < teks.length; i += 2) kode.push(Number(teks.substr(i, 2)));
  } else { kode = [104]; for (const ch of teks) { const c = ch.charCodeAt(0); if (c < 32 || c > 126) continue; kode.push(c - 32); } }
  let cek = kode[0]; for (let i = 1; i < kode.length; i++) cek += kode[i] * i;
  kode.push(cek % 103, 106);
  return kode.map((k) => C128[k]).join('');
}
function barcodeSvg(teks, opt = {}) {
  const pola = code128(teks), modul = opt.modul || 2, tinggi = opt.tinggi || 60, sunyi = 10 * modul;
  let x = sunyi, rects = '';
  for (let i = 0; i < pola.length; i++) { const w = Number(pola[i]) * modul; if (i % 2 === 0) rects += '<rect x="' + x + '" y="0" width="' + w + '" height="' + tinggi + '"/>'; x += w; }
  const lebar = x + sunyi, teksH = opt.teks === false ? 0 : 16;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + lebar + ' ' + (tinggi + teksH) + '" preserveAspectRatio="none" class="barcode" role="img" aria-label="Barcode ' + esc(teks) + '"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">' + rects + '</g>' +
    (teksH ? '<text x="' + lebar / 2 + '" y="' + (tinggi + 13) + '" text-anchor="middle" font-family="monospace" font-size="13" letter-spacing="2">' + esc(teks) + '</text>' : '') + '</svg>';
}

/* ================= QR (pustaka dimuat saat perlu) ================= */
async function qrSvg(teks, ukuran) {
  try { await muatSkrip(LIB.qr); } catch (e) { return '<div class="qr-cadangan">' + esc(String(teks).split(/[=?]/).pop()) + '</div>'; }
  const q = window.qrcode(0, 'M'); q.addData(teks); q.make();
  return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }).replace('<svg ', '<svg class="qr" style="width:' + (ukuran || 64) + 'px;height:' + (ukuran || 64) + 'px" ');
}
async function qrPng(teks) {
  await muatSkrip(LIB.qr); const q = window.qrcode(0, 'M'); q.addData(teks); q.make();
  return q.createDataURL(6, 2);
}

/* ================= Gambar: kompres foto di browser (±300 KB) ================= */
function kompresGambar(sumber, maxW = 640, target = 290000) {
  const w0 = sumber.videoWidth || sumber.naturalWidth || sumber.width, h0 = sumber.videoHeight || sumber.naturalHeight || sumber.height;
  if (!w0) return '';
  const sk = Math.min(1, maxW / w0), c = document.createElement('canvas');
  c.width = Math.round(w0 * sk); c.height = Math.round(h0 * sk);
  c.getContext('2d').drawImage(sumber, 0, 0, c.width, c.height);
  let q = .8, out = c.toDataURL('image/jpeg', q);
  while (out.length * .75 > target && q > .35) { q -= .1; out = c.toDataURL('image/jpeg', q); }
  return out;
}
function bacaFileGambar(file, maxW, target) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => ok(kompresGambar(img, maxW, target)); img.onerror = () => no(new Error('Berkas bukan gambar.')); img.src = r.result; }; r.readAsDataURL(file); });
}

/* ================= Ekspor Excel ================= */
async function eksporXlsx(nama, header, rows, judul) {
  try { await muatSkrip(LIB.xlsx); } catch (e) { return eksporCsv(nama, header, rows); }
  const aoa = (judul ? [[judul], []] : []).concat([header], rows);
  const ws = XLSX.utils.aoa_to_sheet(aoa), wb = XLSX.utils.book_new();
  ws['!cols'] = header.map((h, i) => ({ wch: Math.min(40, Math.max(String(h).length, ...rows.slice(0, 200).map((r) => String(r[i] === undefined ? '' : r[i]).length)) + 2) }));
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, nama.replace(/[\\/:*?"<>|]/g, '-') + '.xlsx');
}
function eksporCsv(nama, header, rows) {
  const csv = [header].concat(rows).map((r) => r.map((v) => '"' + String(v === undefined ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = nama + '.csv'; a.click();
  UI.toast('Diunduh sebagai CSV', 'Pustaka Excel tidak dapat dimuat; berkas CSV dapat dibuka di Excel.', 'warn');
}
async function bacaXlsx(file) {
  await muatSkrip(LIB.xlsx);
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json(ws, { defval: '', raw: false }).map((r) => { const o = {}; Object.keys(r).forEach((k) => { o[String(k).trim().toLowerCase().replace(/[\s/]+/g, '_')] = r[k]; }); return o; });
}
