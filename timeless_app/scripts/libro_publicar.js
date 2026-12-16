'use strict';
// Publica un libro terminado en la biblioteca (Firestore).
//
//   node scripts/libro_publicar.js <libro>            simulacro: valida y muestra qué se escribiría
//   node scripts/libro_publicar.js <libro> --apply    escribe books/<id> y books_full/<id>
//
// Exige: plan (outline.json), todos los capítulos y que cada uno apruebe el
// detector de prosa. La firma es siempre "Timeless Editorial".
const L = require('./libro_lib');
(async () => {
  const [slug, flag] = process.argv.slice(2);
  const d = L.dir(slug);
  const enc = L.readJson(d, 'encargo.json');
  const outline = L.readJson(d, 'outline.json');
  const { lintProse } = await L.lint();
  const fmt = L.formatOf(enc);
  const kind = fmt.expository ? 'expository' : 'narrative';
  const total = outline.chapters.length;
  const raw = [];
  const problems = [];
  for (let n = 1; n <= total; n++) {
    const p = L.capFile(d, n);
    if (!L.fs.existsSync(p)) { problems.push(`falta el capítulo ${n}`); continue; }
    const text = L.fs.readFileSync(p, 'utf8').trim();
    const r = lintProse(text, { kind, words: fmt.words });
    if (!r.pass) problems.push(`el capítulo ${n} no aprueba el detector (${r.score}/100): corregilo con libro_revisar.js`);
    if (!L.fs.existsSync(L.path.join(d, `cap-${L.pad(n)}.resumen.txt`))) problems.push(`falta la ficha de continuidad del capítulo ${n} (libro_prompt.js ${slug} resumen ${n})`);
    raw.push(text);
  }
  { const { checkContinuity } = await L.lint(); const ref = JSON.stringify(outline) + JSON.stringify(enc); raw.forEach((t, k) => { const known = ref + raw.slice(0, k).join(' '); checkContinuity(t, known).filter(c => c.level === 'error').forEach(c => problems.push(`cap ${k + 1}: ${c.msg}`)); }); }
  // El resumen de cada capítulo lo ve el lector: se publica `teaser` (sin revelar la trama), nunca `arc`.
  if (outline.chapters.some(c => !c.teaser)) problems.push('falta el adelanto sin revelaciones (campo "teaser") en algún capítulo de outline.json');
  // Control editorial: corrección, legal, arte y aprobación del comité (ficha.json).
  const fichaPath = L.path.join(d, 'ficha.json');
  if (!L.fs.existsSync(fichaPath)) problems.push('falta ficha.json (copiala desde libros/_plantilla/ficha.json y completala tras la revisión)');
  else {
    const f = JSON.parse(L.fs.readFileSync(fichaPath, 'utf8'));
    const open = (obj, pre) => Object.entries(obj).flatMap(([k, v]) => typeof v === 'object' ? open(v, pre + k + '.') : (v === false || v === '') ? [pre + k] : []);
    const pend = open(f, '');
    if (pend.length) problems.push('ficha editorial incompleta: ' + pend.join(', '));
  }
  if (!enc.reemplaza && enc.cat !== 'kids' && !L.fs.existsSync(L.path.join(d, 'portada.jpg'))) problems.push('falta portada.jpg, la portada optimizada de 720 px (node scripts/libro_portada.js ' + slug + ' arma el encargo de arte)');
  if (problems.length) { console.error('✘ No se puede publicar:\n - ' + problems.join('\n - ')); process.exit(1); }

  const html = raw.map(t => t.split('\n').map(p => p.trim()).filter(Boolean).map(p => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('\n'));
  const totalWords = raw.join(' ').split(/\s+/).filter(Boolean).length;
  const pages = Math.max(32, Math.round(totalWords / 260));
  const minutes = Math.round(totalWords / 200);
  const idx = [...slug].reduce((a, c) => a + c.charCodeAt(0), 0);
  const pick = (arr) => arr[idx % arr.length];
  const isKids = enc.cat === 'kids';
  const accents = [{ p: '#e0a96d', s: '#c8945a' }, { p: '#84a98c', s: '#a3b18a' }, { p: '#fbc2eb', s: '#a6c1ee' }, { p: '#84c7d0', s: '#5a9ba6' }];
  const accent = pick(accents);
  const coverFile = `tl-${enc.cat}-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
  const mkPath = L.path.join(d, 'marketing.json');
  const mk = L.fs.existsSync(mkPath) ? JSON.parse(L.fs.readFileSync(mkPath, 'utf8')) : {};
  const doc = {
    title: outline.title,
    author: 'Timeless Editorial',
    cat: enc.cat,
    genre: enc.genreLabel,
    cover: isKids ? (mk.emoji || pick(['🦊', '🐉', '🌙', '🦁', '🐢', '🦉', '🌊', '🍄', '🐋', '⭐'])) : `assets/covers/${coverFile}`,
    badge: 'new', badgeText: 'Nuevo',
    pages,
    duration: isKids ? `${minutes}min` : `${Math.floor(minutes / 60)}h ${minutes % 60}min`,
    desc: mk.desc || outline.premise,
    tagline: mk.tagline || outline.premise.split('.')[0] + '.',
    themes: mk.temas || outline.themes || [],
    previewChapter: html[0].split('\n').slice(0, 3).join('\n'),
    outline: { title: outline.title, chapters: outline.chapters.map(c => ({ title: c.title, arc: c.teaser })) },
    ...(isKids ? { ageBadge: mk.age || pick(['4-8 años', '6-10 años', '8-12 años']), collectionTitle: enc.genreLabel.toUpperCase(), coverAccent: accent.p, coverAccentMuted: accent.s } : {}),
  };
  const replacing = typeof enc.reemplaza === 'string' && enc.reemplaza;
  const id = replacing ? enc.reemplaza : `tl-${enc.cat}-${slug.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  console.log(`✔ Validado: "${outline.title}" · ${total} capítulos · ${totalWords} palabras · ${pages} págs · id ${id}`);
  if (flag !== '--apply') return console.log('Simulacro: no se escribió nada. Revisá y corré de nuevo con --apply.');

  if (!isKids && !replacing) { const dest = L.path.join(__dirname, '..', 'assets', 'covers'); L.fs.mkdirSync(dest, { recursive: true }); L.fs.copyFileSync(L.path.join(d, 'portada.jpg'), L.path.join(dest, coverFile)); console.log('✔ Portada copiada a assets/covers/' + coverFile + ' (hay que subirla a git para que se vea en el sitio)'); }
  const { initializeApp, cert } = require('firebase-admin/app');
  const { getFirestore, FieldValue } = require('firebase-admin/firestore');
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT) : require('../serviceAccountKey.json');
  initializeApp({ credential: cert(sa) });
  const db = getFirestore();
  const cur = await db.collection('books').doc(id).get();
  if (replacing) {
    if (!cur.exists) { console.error(`✘ No existe books/${id} para reemplazar.`); process.exit(1); }
    // Respaldo antes de tocar nada.
    const bak = (await db.collection('books_full').doc(id).get()).data() || {};
    const bdir = L.path.join(__dirname, '..', '..', 'Backups'); L.fs.mkdirSync(bdir, { recursive: true });
    const bfile = L.path.join(bdir, `reescritura-${id}-${new Date().toISOString().slice(0, 10)}.json`);
    L.fs.writeFileSync(bfile, JSON.stringify({ books: cur.data(), books_full: bak }, null, 1));
    console.log('✔ Respaldo guardado en ' + bfile);
    // Se conservan id, portada, insignias y fecha de alta: la biblioteca de los lectores no se rompe.
    const { cover, badge, badgeText, createdAt, ...rest } = doc;
    const keepCover = L.fs.existsSync(L.path.join(d, 'portada.jpg')) && !isKids ? { cover } : {};
    await db.collection('books').doc(id).set({ ...rest, ...keepCover, rewrittenAt: FieldValue.serverTimestamp() }, { merge: true });
    await db.collection('books_full').doc(id).set({ chapters: html, production: { voice: enc.writerId || 'libre', format: L.TIMELESS_FORMAT_FOR[enc.cat] || 'novela', rewritten: true } });
    return console.log(`✔ Reescrito: books/${id} y books_full/${id}. Si cambió el número de capítulos, el progreso guardado de algún lector puede apuntar a uno que ya no existe.`);
  }
  if (cur.exists) { console.error(`✘ Ya existe books/${id}. Cambiá el nombre de la carpeta o borralo desde el panel de administración.`); process.exit(1); }
  await db.collection('books').doc(id).set({ ...doc, createdAt: FieldValue.serverTimestamp() });
  await db.collection('books_full').doc(id).set({ chapters: html, production: { voice: enc.writerId || 'libre', format: L.TIMELESS_FORMAT_FOR[enc.cat] || 'novela' } });
  console.log(`✔ Publicado: books/${id} y books_full/${id}`);
})().catch(e => { console.error('ERROR', e.message); process.exit(1); });
