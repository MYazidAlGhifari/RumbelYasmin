'use strict';
const $ = s => document.querySelector(s);
const layar = $('#layar');
const PROFIL = ['🐱','🐰','🐼','🦊','🐸','🐯','🐨','🐵'];   // ikon, bukan nama anak
const PETA = {
  baca:   {ikon:'📖', nama:'Baca',   TK:['bahasa'], SD:['membaca']},
  tulis:  {ikon:'✏️', nama:'Tulis',  TK:['motorik'], SD:['menulis']},
  hitung: {ikon:'🔢', nama:'Hitung', TK:['angka','pola','bentuk','ukuran','logika'],
           SD:['bilangan','aljabar','pecahan','geometri','pengukuran','data','cerita','penalaran','pola']},
  gerak:  {ikon:'🤸', nama:'Gerak dan Sikap', TK:['eksekutif','sosial','mandiri'], SD:[]}
};
const PETUNJUK = {membaca:'Baca pelan-pelan, satu suku kata dulu.', bahasa:'Ucapkan katanya pelan-pelan. Dengarkan bunyinya.',
  menulis:'Perhatikan huruf besar, spasi, dan tanda titik.', angka:'Hitung satu per satu dengan jarimu.',
  pola:'Lihat apa yang berulang atau bertambah.', bilangan:'Pakai benda, jari, atau gambar.',
  cerita:'Apa yang diketahui? Apa yang ditanya? Coba gambar.'};
const TANPA_LAYAR = {baca:'Tepuk suku kata benda di sekitar, lalu baca buku bersama.',
  tulis:'Meremas plastisin, menjepit biji, menulis huruf di nampan pasir.',
  hitung:'Hitung kancing atau lidi, main warung-warungan.', gerak:'Patung musik atau lompat angka di lantai.'};
const CEK = ['Menyebut bunyi huruf','Membaca 10 kata baru','Menulis satu kalimat dikte',
  'Menunjukkan bilangan dengan benda','Tambah-kurang sampai 20','Menjelaskan caranya sendiri'];

let SOAL = [], profil = null, sesi = null, cadangan = {};

/* ---------- penyimpanan (hanya di perangkat ini) ---------- */
function muat(p){
  try { const d = JSON.parse(localStorage.getItem('calistung:' + p)); if (d) return d; } catch(e) {}
  return cadangan[p] || {riwayat:[], buka:[], ulang:{}, cek:{}};
}
function simpan(d){
  cadangan[profil] = d;
  try { localStorage.setItem('calistung:' + profil, JSON.stringify(d)); } catch(e) {}
}

/* ---------- kotak dialog di dalam halaman ---------- */
function dialog(teks, {isian = false, batal = false} = {}){
  return new Promise(selesaiDialog => {
    const isi = isian ? el('input', {type:'text', inputmode:'numeric', autocomplete:'off', 'aria-label':'Jawaban orang dewasa'}) : null;
    const d = el('dialog', {});
    const tutup = hasil => { d.close(); d.remove(); selesaiDialog(hasil); };
    const ok = () => tutup(isian ? isi.value.trim() : true);
    if (isi) isi.onkeydown = e => { if (e.key === 'Enter') ok(); };
    d.oncancel = () => tutup(null);
    d.append(el('p', {}, teks), ...(isi ? [isi] : []),
      el('div', {class:'baris'}, tombol('OK', ok), batal ? tombol('Batal', () => tutup(null), 'polos') : ''));
    document.body.append(d); d.showModal();
  });
}

/* ---------- suara ---------- */
function ucap(teks){
  if (!('speechSynthesis' in window)) return;
  const bersih = teks.replace(/(\d)\s*\+/g,'$1 ditambah ').replace(/(\d)\s*-\s*(?=\d)/g,'$1 dikurang ')
    .replace(/\.\.\./g,' titik titik ').replace(/=/g,' sama dengan ').replace(/__/g,' titik titik ');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(bersih);
  u.lang = 'id-ID'; u.rate = .85;
  const v = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('id'));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* ---------- pembantu tampilan ---------- */
function el(tag, attr = {}, ...anak){
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) k.startsWith('on') ? n[k] = v : n.setAttribute(k, v);
  n.append(...anak.filter(a => a !== null && a !== undefined));
  return n;
}
const tombol = (teks, aksi, kelas = '') => el('button', {class:kelas, onclick:aksi}, teks);
const sapaan = ada => { $('#sapaan').hidden = !ada; dispatchEvent(new Event('sapaan')); };
const tampil = (...isi) => { sapaan(false); layar.replaceChildren(...isi.filter(Boolean)); scrollTo(0,0); };
$('#ayo').onclick = () => layar.scrollIntoView({behavior:'smooth'});

/* hujan bintang dan bunga saat jawaban benar */
function rayakan(){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const wadah = el('div', {class:'konfeti', 'aria-hidden':'true'});
  for (let i = 0; i < 24; i++) wadah.append(el('span', {style:`left:${Math.random()*96}%;animation-delay:${Math.random()*.4}s`},
    ['⭐','🌸','🎈','✨','🦋'][i % 5]));
  document.body.append(wadah); setTimeout(() => wadah.remove(), 2200);
}
const acak = a => { a = [...a]; for (let i = a.length-1; i > 0; i--) { const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
const jenjangSoal = (s, j) => s.jenjang.startsWith(j);
const soalPeta = (j, p) => SOAL.filter(s => jenjangSoal(s, j) && PETA[p][j].includes(s.domain));
const levelPeta = (j, p) => [...new Set(soalPeta(j, p).map(s => +s.level))].sort((a,b) => a-b);

/* level berikutnya terbuka bila benar minimal 8 dari 10 jawaban terakhir di level sebelumnya */
function lulus(d, j, p, lv){
  const jumlah = soalPeta(j, p).filter(s => +s.level === lv).length;
  const r = d.riwayat.filter(x => x.j === j && x.p === p && x.lv === lv).slice(-10);
  return r.length >= Math.min(5, jumlah) && r.filter(x => x.benar).length / r.length >= .8;
}
function terbuka(d, j, p, lv){
  const semua = levelPeta(j, p), i = semua.indexOf(lv);
  return i === 0 || d.buka.includes(`${j}-${p}-${lv}`) || lulus(d, j, p, semua[i-1]);
}

/* ---------- beranda: model A, peta petualangan ---------- */
function beranda(){
  menuBeranda(); sapaan(true);
}
function menuBeranda(){
  sesi = null; speechSynthesis?.cancel();
  $('#profil').textContent = profil || '';
  if (!profil) return tampil(el('h1', {}, 'Pilih temanmu'),
    el('div', {class:'kisi'}, ...PROFIL.map(p => tombol(el('span', {class:'ikon'}, p), () => { profil = p; beranda(); }, 'polos'))));
  tampil(el('h1', {}, `Halo ${profil} Mau belajar di mana?`),
    el('div', {class:'kisi'}, ...[['TK','🧸'],['SD','🎒']].map(([j,i]) =>
      tombol(el('div', {}, el('span', {class:'ikon'}, i), j === 'TK' ? 'TK' : 'SD kelas 1–2'), () => pilihPeta(j)))),
    tombol('Ganti teman', () => { profil = null; beranda(); }, 'polos'));
}
function pilihPeta(j){
  tampil(el('h1', {}, `Peta ${j}`), el('div', {class:'kisi'},
    ...Object.entries(PETA).filter(([,v]) => v[j].length).map(([p,v]) =>
      tombol(el('div', {}, el('span', {class:'ikon'}, v.ikon), v.nama), () => peta(j, p)))));
}
function peta(j, p){
  const d = muat(profil), jalur = el('div', {class:'jalur'});
  levelPeta(j, p).forEach((lv, i) => {
    if (i) jalur.append(el('div', {class:'sambung'}));
    const buka = terbuka(d, j, p, lv);
    const b = tombol(buka ? `${lulus(d,j,p,lv) ? '⭐' : '▶️'} ${lv}` : `🔒 ${lv}`, () => mulai(j, p, lv), 'titik');
    b.disabled = !buka; b.setAttribute('aria-label', `Level ${lv} ${buka ? 'terbuka' : 'terkunci'}`);
    jalur.append(b);
  });
  tampil(el('h1', {}, `${PETA[p].ikon} ${PETA[p].nama} ${j}`), jalur, el('p', {}, 'Level terbuka bertahap.'));
}

/* ---------- sesi: 5 soal, soal yang pernah salah diulang setelah 2 hari ---------- */
function mulai(j, p, lv){
  const d = muat(profil), kini = Date.now();
  const bank = acak(soalPeta(j, p).filter(s => +s.level === lv));
  const terakhir = id => d.riwayat.filter(x => x.id === id).length;
  const jatuhTempo = s => d.ulang[s.id] && d.ulang[s.id] <= kini ? 0 : 1;
  const ulangan = acak(soalPeta(j, p).filter(s => +s.level < lv && jatuhTempo(s) === 0)).slice(0, 1);
  bank.sort((a,b) => jatuhTempo(a) - jatuhTempo(b) || terakhir(a.id) - terakhir(b.id));
  sesi = {j, p, lv, daftar:[...ulangan, ...bank].slice(0, 5), i:0, bintang:0};
  tanyakan();
}

function catat(s, benar, kode){
  const d = muat(profil);
  d.riwayat.push({id:s.id, j:sesi.j, p:sesi.p, lv:+s.level, benar, kode, t:Date.now()});
  d.riwayat = d.riwayat.slice(-1500);
  if (benar) delete d.ulang[s.id]; else d.ulang[s.id] = Date.now() + 2*864e5;
  simpan(d);
}

/* ---------- model B: satu soal satu layar ---------- */
function tanyakan(){
  const s = sesi.daftar[sesi.i];
  if (!s) return selesai();
  let salah = 0, sudah = false;
  const emoji = (s.pertanyaan.match(/(\p{Extended_Pictographic}\uFE0F?)+/gu) || []).join(' ')
    || (s.id === 'T09' ? '🧒 🚿 🌷' : '');
  const dikte = s.tipe === 'dikte';
  const teks = dikte ? 'Dengarkan, lalu tulis.' : s.pertanyaan;
  const bunyi = () => ucap(dikte ? `Tulis. ${s.jawaban}` : s.pertanyaan);
  const info = el('div', {'aria-live':'polite'}), jawab = el('div', {});

  function lanjut(){ sesi.i++; tanyakan(); }
  function akhiri(benarPertama, pesan){
    sudah = true; catat(s, benarPertama); if (benarPertama) sesi.bintang++;
    jawab.querySelectorAll('button,input').forEach(n => n.disabled = true);
    info.replaceChildren(el('div', {class:'pesan ok'}, el('p', {}, pesan),
      s.pembahasan ? el('p', {}, '💡 ' + s.pembahasan) : null,
      +s.level === 4 ? el('p', {}, '🗣️ Bagaimana kamu tahu? Ceritakan.') : null),
      tombol('Lanjut ➡️', lanjut, 'hijau'));
  }
  function periksa(benar){
    if (sudah) return;
    if (benar) rayakan();
    if (benar) return akhiri(salah === 0, '✅ Hebat, kamu sudah berusaha!');
    salah++;
    if (salah >= 2) return akhiri(false, `🌱 Tidak apa-apa. Jawabannya: ${s.jawaban}`);
    info.replaceChildren(el('div', {class:'pesan'}, el('p', {}, '🤔 Coba sekali lagi. ' + (PETUNJUK[s.domain] || 'Lihat dan dengarkan lagi soalnya.')),
      alatBantu(s.pertanyaan)));
  }

  if (s.tipe === 'pilihan') {
    const bergambar = /\p{Extended_Pictographic}/u.test(s.pilihan);
    const kotak = el('div', {class:'pilihan'});
    acak(s.pilihan.split('|')).forEach(o => {
      const b = tombol(o, () => { const ok = o === s.jawaban; if (ok) b.classList.add('benar'); else { b.disabled = true; b.classList.add('goyang'); } periksa(ok); }, bergambar ? 'gbr' : '');
      kotak.append(b);
    });
    jawab.append(kotak);
  } else if (s.tipe === 'isian' || dikte) {
    const isi = el('input', {type:'text', autocomplete:'off', spellcheck:'false', 'aria-label':'Jawaban'});
    /* huruf kapital dan titik hanya dinilai bila kunci jawaban memakainya */
    const rapi = t => { t = t.trim().replace(/\s+/g,' '); return /[A-Z.]/.test(s.jawaban) ? t : t.toLowerCase(); };
    const cek = () => { if (isi.value.trim()) periksa(rapi(isi.value) === rapi(s.jawaban)); };
    isi.onkeydown = e => { if (e.key === 'Enter') cek(); };
    jawab.append(isi, tombol('Periksa ✔️', cek));
    if (dikte) jawab.append(el('p', {}, tombol('Tidak ada suara? Pendamping membacakan', () => dialog('Bacakan: ' + s.jawaban), 'polos kecil')));
  } else if (s.tipe === 'urutan') {
    const bagian = s.jawaban.split(/[- ]/), hasil = [];
    const rak = el('div', {class:'baris'}), susunan = el('div', {class:'gambar'}, '…');
    function isiRak(){
      hasil.length = 0; susunan.textContent = '…';
      let campur = acak(bagian); if (campur.join() === bagian.join()) campur.reverse();
      rak.replaceChildren(...campur.map(k => { const b = tombol(k, () => {
        b.disabled = true; hasil.push(k); susunan.textContent = hasil.join(' → ');
        if (hasil.length === bagian.length) { const ok = hasil.join() === bagian.join(); periksa(ok); if (!ok && !sudah) setTimeout(isiRak, 1200); }
      }, 'polos'); return b; }));
    }
    isiRak(); jawab.append(susunan, rak);
  } else {                       // lisan, gerak, praktik, karya: dinilai pendamping
    if (s.tipe === 'karya') jawab.append(el('textarea', {rows:'4', 'aria-label':'Tulisan anak'}));
    const nilai = (kode, pesan) => () => { catat(s, kode === 'M', kode); if (kode === 'M') { sesi.bintang++; rayakan(); } lanjut(); };
    jawab.append(el('div', {class:'pesan'},
      el('p', {}, s.tipe === 'gerak' ? '🤸 Ayo lakukan tanpa melihat layar.' : '👩‍🏫 Kerjakan bersama pendamping.'),
      s.jawaban !== 'observasi' ? el('details', {}, el('summary', {}, 'Jawaban untuk pendamping'), s.jawaban) : null,
      s.pembahasan ? el('details', {}, el('summary', {}, 'Catatan untuk pendamping'), s.pembahasan) : null,
      el('div', {class:'baris'}, tombol('M · Mandiri', nilai('M'), 'hijau'), tombol('B · Dibantu', nilai('B')), tombol('BL · Belum', nilai('BL'), 'polos'))));
  }

  const suara = tombol('🔊', bunyi); suara.setAttribute('aria-label', 'Dengarkan soal');
  tampil(el('p', {}, `Soal ${sesi.i+1} dari ${sesi.daftar.length} · Level ${s.level}`), suara,
    emoji && !dikte ? el('div', {class:'gambar'}, emoji) : null,
    el('p', {class:'tanya'}, teks), jawab, info);
  bunyi();
}

function selesai(){
  const {j, p, bintang} = sesi;
  if (bintang) rayakan();
  tampil(el('h1', {}, 'Selesai!'), el('div', {class:'gambar'}, '⭐'.repeat(bintang) || '🌱'),
    el('p', {class:'tanya'}, 'Kamu sudah berusaha. Sekarang berdiri, regangkan badan, dan minum.'),
    el('div', {class:'baris'}, tombol('Kembali ke peta 🗺️', () => peta(j, p))));
}

/* ---------- kotak sepuluh dan garis bilangan untuk tambah-kurang sampai 20 ---------- */
function alatBantu(teks){
  const m = teks.match(/^(\d+) ([+-]) (\d+) = \.\.\.$/);
  if (!m) return null;
  const a = +m[1], b = +m[3], tambah = m[2] === '+', h = tambah ? a+b : a-b;
  if (Math.max(a, h) > 20) return null;
  const total = tambah ? h : a;
  const kotak = awal => el('div', {class:'sepuluh'}, ...Array.from({length:10}, (_, i) => {
    const n = awal+i; return el('i', {class: n < total ? (!tambah && n >= h ? 'coret' : 'isi') : ''}); }));
  const x = n => 20 + n*28, tengah = (tambah ? a < 10 && h > 10 : a > 10 && h < 10) ? [a, 10, h] : [a, h];
  let svg = `<svg viewBox="0 0 600 100" role="img" aria-label="Garis bilangan"><path d="M20 70H580" stroke="#9CA3AF"/>`;
  for (let n = 0; n <= 20; n++) svg += `<path d="M${x(n)} 64v12" stroke="#9CA3AF"/><text x="${x(n)}" y="94" text-anchor="middle" font-size="13">${n}</text>`;
  for (let i = 1; i < tengah.length; i++) { const p = tengah[i-1], q = tengah[i];
    svg += `<path d="M${x(p)} 64Q${(x(p)+x(q))/2} 10 ${x(q)} 64" fill="none" stroke="#2563EB" stroke-width="3"/>`; }
  const d = el('div', {}, kotak(0), total > 10 ? kotak(10) : null);
  const g = el('div'); g.innerHTML = svg + '</svg>'; d.append(g);
  return d;
}

/* ---------- model D: pojok pendamping ---------- */
function pendamping(){
  sesi = null; speechSynthesis?.cancel();
  if (!profil) { dialog('Pilih dulu ikon teman milik anak di beranda.'); return beranda(); }
  const d = muat(profil);
  const baris = [], perlu = new Set();
  for (const j of ['TK','SD']) for (const [p,v] of Object.entries(PETA)) {
    if (!v[j].length) continue;
    const r = d.riwayat.filter(x => x.j === j && x.p === p);
    const r10 = r.slice(-10), persen = r10.length ? Math.round(100*r10.filter(x => x.benar).length/r10.length) : null;
    const kode = persen === null ? '–' : persen >= 80 ? 'M' : persen >= 50 ? 'B' : 'BL';
    if (kode === 'B' || kode === 'BL') perlu.add(p);
    const kunci = levelPeta(j,p).find(lv => !terbuka(d,j,p,lv));
    baris.push(el('tr', {}, el('td', {}, `${j} ${v.nama}`), el('td', {}, String(r.length)),
      el('td', {}, persen === null ? '–' : `${persen}% (${kode})`),
      el('td', {}, kunci ? tombol(`Buka level ${kunci}`, () => { d.buka.push(`${j}-${p}-${kunci}`); simpan(d); pendamping(); }, 'polos kecil') : 'Semua terbuka')));
  }
  const bantu = d.riwayat.filter(x => x.kode && x.kode !== 'M').slice(-8)
    .map(x => el('li', {}, `${x.kode}: ${SOAL.find(s => s.id === x.id)?.pertanyaan || x.id}`));
  const tabelCek = el('table', {}, el('tr', {}, ...['Kemampuan','Cek 1','Cek 2','Cek 3'].map(t => el('th', {}, t))),
    ...CEK.map((c, i) => el('tr', {}, el('td', {}, c), ...[0,1,2].map(n => {
      const k = `${i}-${n}`, pil = ['–','M','B','BL'];
      return el('td', {}, tombol(d.cek[k] || '–', e => { d.cek[k] = pil[(pil.indexOf(d.cek[k] || '–')+1) % 4]; e.target.textContent = d.cek[k]; simpan(d); }, 'polos kecil'));
    }))));
  tampil(el('h1', {}, `Pojok Pendamping ${profil}`),
    el('table', {}, el('tr', {}, ...['Peta','Dikerjakan','10 terakhir','Level'].map(t => el('th', {}, t))), ...baris),
    el('p', {}, 'Kode otomatis: M ≥ 80%, B 50–79%, BL < 50%. Batas ini usulan aplikasi, bukan alat diagnosis.'),
    bantu.length ? el('h2', {}, 'Tugas yang masih dibantu') : null, bantu.length ? el('ul', {}, ...bantu) : null,
    el('h2', {}, 'Saran kegiatan tanpa layar'),
    el('ul', {}, ...(perlu.size ? [...perlu] : Object.keys(PETA)).map(p => el('li', {}, `${PETA[p].nama}: ${TANPA_LAYAR[p]}`))),
    el('h2', {}, 'Cek 5 menit (tiap dua minggu)'), tabelCek,
    el('p', {}, 'BL dua kali berturut-turut: kembali ke tahap sebelumnya dan latih dalam kelompok kecil.'),
    el('h2', {}, 'Alur satu sesi les (35 menit)'),
    el('ol', {}, ...['Pemanasan, ulang materi lama (5 menit)','Contoh, guru memeragakan (5 menit)','Bersama, coba dibimbing (10 menit)',
      'Mandiri, main atau lembar kerja (10 menit)','Cerita balik, anak menjelaskan (5 menit)'].map(t => el('li', {}, t))),
    el('div', {class:'baris'}, tombol(`Hapus progres ${profil}`, async () => {
      if (await dialog('Hapus semua progres anak ini?', {batal:true})) { delete cadangan[profil]; try { localStorage.removeItem('calistung:' + profil); } catch(e) {} pendamping(); } }, 'polos')));
}

async function gerbang(){
  const a = 12 + Math.floor(Math.random()*8), b = 3 + Math.floor(Math.random()*6);
  if (await dialog(`Khusus orang dewasa: ${a} × ${b} = ?`, {isian:true, batal:true}) === String(a*b)) pendamping();
}
let tahan;
const tp = $('#pendamping');
const mulaiTahan = () => { clearTimeout(tahan); tahan = setTimeout(gerbang, 3000); };
const lepas = () => clearTimeout(tahan);
tp.addEventListener('pointerdown', mulaiTahan);
['pointerup','pointerleave','pointercancel','keyup'].forEach(e => tp.addEventListener(e, lepas));
tp.addEventListener('keydown', e => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) mulaiTahan(); });
tp.addEventListener('contextmenu', e => e.preventDefault());
$('#rumah').onclick = beranda;

/* baca CSV, termasuk isi yang diapit tanda kutip */
function bacaCSV(t){
  const baris = [[]]; let s = '', kutip = false;
  t = t.replace(/^\uFEFF/, '').replace(/\r/g, '');
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (kutip) { if (c !== '"') s += c; else if (t[i+1] === '"') { s += c; i++; } else kutip = false; }
    else if (c === '"') kutip = true;
    else if (c === ',') { baris.at(-1).push(s); s = ''; }
    else if (c === '\n') { baris.at(-1).push(s); s = ''; baris.push([]); }
    else s += c;
  }
  baris.at(-1).push(s);
  const [judul, ...isi] = baris;
  return isi.filter(b => b[0]).map(b => Object.fromEntries(judul.map((k, i) => [k, b[i] || ''])));
}
fetch('soal.csv').then(r => { if (!r.ok) throw 0; return r.text(); }).then(bacaCSV)
  .then(d => { SOAL = d; beranda(); })
  .catch(() => tampil(el('p', {}, 'Soal gagal dimuat. Muat ulang halaman, lalu cek file soal.csv.')));
