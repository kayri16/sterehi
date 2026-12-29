// Sterehi : calculs purs (aucun accès à l'écran ni à la base).

export const RAYONS = ['Fruits et légumes', 'Viandes et poissons', 'Produits frais', 'Produits laitiers', 'Épicerie', 'Féculents', 'Conserves', 'Surgelés', 'Autres'];
export const UNITES = ['', 'g', 'kg', 'ml', 'cl', 'dl', 'l', 'pièce', 'c. à soupe', 'c. à café', 'gousse', 'botte', 'brin', 'branche', 'feuille', 'tranche', 'boîte', 'sachet', 'pot', 'verre', 'pincée', 'cm'];
export const PROTEINES = ['Poulet', 'Dinde', 'Bœuf', 'Veau', 'Agneau', 'Poisson', 'Saumon', 'Crevettes', 'Autres fruits de mer', 'Œufs', 'Sans viande ni poisson'];
export const ACCOMPAGNEMENTS = ['Riz', 'Pâtes', 'Pommes de terre', 'Légumes', 'Semoule', 'Pain', 'Autre féculent'];
export const CUISSONS = ['Air Fryer', 'Four', 'Poêle', 'Cocotte', 'Vapeur'];
export const DIFFICULTES = ['Facile', 'Moyenne', 'Difficile'];

export const uid = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

// ---------- texte ----------
export const norm = (s) => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set(['de', 'd', 'du', 'des', 'la', 'le', 'les', 'l', 'a', 'au', 'aux', 'en', 'un', 'une']);
export const cleNom = (s) => norm(s).split(' ').filter((m) => m && !VIDES.has(m)).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m)).join(' ');

// ---------- dates (toujours en jour local AAAA-MM-JJ) ----------
export const isoJour = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const numJour = (iso) => { const [a, m, j] = iso.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, j) / 864e5); };
export const joursDepuis = (iso, auj = isoJour()) => numJour(auj) - numJour(iso);
export const dateValide = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s + 'T12:00:00').getTime());

// ---------- nombres et unités ----------
export function parseNombre(t) {
  if (typeof t === 'number') return Number.isFinite(t) && t >= 0 ? t : null;
  let s = String(t ?? '').trim().replace(/\u00a0|\u202f/g, ' ');
  if (!s) return null;
  s = s.replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/⅓/g, ' 1/3').replace(/⅔/g, ' 2/3').trim();
  let m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[3]) ? (Number(m[1] || 0) + Number(m[2]) / Number(m[3])) : null;
  s = s.replace(/(\d) (?=\d{3}(\D|$))/g, '$1').replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
const DIM = { g: ['masse', 1], kg: ['masse', 1000], ml: ['volume', 1], cl: ['volume', 10], dl: ['volume', 100], l: ['volume', 1000], 'c. à café': ['cuillere', 1], 'c. à soupe': ['cuillere', 3] };
// Deux unités ne s'additionnent que si elles ont la même dimension.
export const dimension = (u) => DIM[u] || ['u:' + (u || ''), 1];

const nf = (n, d) => n.toLocaleString('fr-FR', { maximumFractionDigits: d, useGrouping: n >= 10000 });
export const fmtNombre = (n) => nf(n, n >= 100 ? 0 : n >= 10 ? 1 : 2);
const PLURIEL = { pièce: 'pièces', gousse: 'gousses', botte: 'bottes', brin: 'brins', branche: 'branches', feuille: 'feuilles', tranche: 'tranches', boîte: 'boîtes', sachet: 'sachets', pot: 'pots', verre: 'verres', pincée: 'pincées' };
export function fmtQ(q, u) {
  if (q == null) return '';
  if (u === 'g' && q >= 1000) { q /= 1000; u = 'kg'; }
  if (u === 'ml' && q >= 1000) { q /= 1000; u = 'l'; }
  const nom = q >= 2 && PLURIEL[u] ? PLURIEL[u] : u;
  return (fmtNombre(q) + ' ' + (nom || '')).trim();
}
export const facteur = (portions, reference) => (reference > 0 ? portions / reference : 1);

// Additionne des quantités compatibles, laisse les autres côte à côte.
export function additionne(qs) {
  const par = new Map(); const ordre = [];
  for (const { q, u } of qs) {
    if (q == null) continue;
    const [d, f] = dimension(u);
    if (!par.has(d)) { par.set(d, { base: 0, unites: new Set(), u }); ordre.push(d); }
    const e = par.get(d); e.base += q * f; e.unites.add(u);
  }
  return ordre.map((d) => {
    const e = par.get(d);
    if (d === 'masse') return e.base >= 1000 ? { q: arr(e.base / 1000), u: 'kg' } : { q: arr(e.base), u: 'g' };
    if (d === 'volume') {
      if (e.base >= 1000) return { q: arr(e.base / 1000), u: 'l' };
      return e.unites.has('cl') && !e.unites.has('ml') ? { q: arr(e.base / 10), u: 'cl' } : { q: arr(e.base), u: 'ml' };
    }
    if (d === 'cuillere') return e.base >= 3 && e.unites.has('c. à soupe') ? { q: arr(e.base / 3), u: 'c. à soupe' } : { q: arr(e.base), u: 'c. à café' };
    return { q: arr(e.base), u: e.u };
  });
}
const arr = (n) => Math.round(n * 1000) / 1000;
export const fmtQs = (qs) => qs.map((x) => fmtQ(x.q, x.u)).join(' + ');

// ---------- lecture d'une ligne d'ingrédient ----------
const SYN = [
  ['c. à soupe', ['cuillères? à soupe', 'cuill?\\.? à soupe', 'cuilleres? a soupe', 'c\\.? ?à ?s(?:oupe)?\\.?', 'c\\.? ?a ?s(?:oupe)?\\.?', 'càs', 'cas', 'cs']],
  ['c. à café', ['cuillères? à (?:café|thé)', 'cuill?\\.? à café', 'cuilleres? a cafe', 'c\\.? ?à ?c(?:afé)?\\.?', 'c\\.? ?a ?c(?:afe)?\\.?', 'càc', 'cac', 'cc']],
  ['kg', ['kilogrammes?', 'kilos?', 'kg']], ['g', ['grammes?', 'gr', 'g']],
  ['ml', ['millilitres?', 'ml']], ['cl', ['centilitres?', 'cl']], ['dl', ['décilitres?', 'dl']], ['l', ['litres?', 'l']],
  ['pièce', ['pièces?', 'pieces?', 'pcs?']], ['gousse', ['gousses?']], ['botte', ['bottes?', 'bouquets?']], ['brin', ['brins?']], ['branche', ['branches?']],
  ['feuille', ['feuilles?']], ['tranche', ['tranches?']], ['boîte', ['boîtes?', 'boites?']], ['sachet', ['sachets?']], ['pot', ['pots?']], ['verre', ['verres?']], ['pincée', ['pincées?', 'pincees?']], ['cm', ['cm']],
];
const U_RE = SYN.map(([u, l]) => [u, new RegExp('^(?:' + l.join('|') + ')(?=$|[\\s,.;:)])\\.?', 'i')]);
const NB = '(?:\\d+\\s+)?\\d+\\s*/\\s*\\d+|\\d+\\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+(?:[.,]\\d+)?';
const DEBUT = new RegExp('^(?:(?:' + NB + ')\\s*(?:à|-|–)\\s*(?=\\d))?(' + NB + ')\\s*', 'i');
const FIN = new RegExp('^(.+?)\\s*(?::|–|-|\\()\\s*(' + NB + ')\\s*([^)]*)\\)?$', 'i');
const unite = (t) => { for (const [u, re] of U_RE) { const m = t.match(re); if (m) return [u, t.slice(m[0].length).trim()]; } return ['', t]; };
const maj = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function parseIngredient(ligne) {
  let s = String(ligne ?? '').replace(/^[\s•*·▪–—-]+/, '').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  const fait = (q, u, nom) => { nom = maj(nom.replace(/^(?:de |d['’]|du |des )/i, '').trim()); return { nom, q, u: q != null && !u ? 'pièce' : u, rayon: devineRayon(nom) }; };
  let m = s.match(DEBUT);
  if (m) {
    const [u, reste] = unite(s.slice(m[0].length));
    if (reste) return fait(parseNombre(m[1]), u, reste);
  }
  m = s.match(FIN);
  if (m) { const [u, reste] = unite(m[3].trim()); if (!reste) return fait(parseNombre(m[2]), u, m[1]); }
  m = s.match(/^(une?)\s+(.*)$/i);
  if (m) { const [u, reste] = unite(m[2]); if (reste) return fait(1, u, reste); }
  return fait(null, '', s);
}

const MOTS = [
  ['Surgelés', 'surgele surgelee'],
  ['Conserves', 'conserve|en boite|boite|concentre tomate|tomate pelee|tomate concassee|coulis|pulpe tomate|sauce tomate|lait coco|creme coco|coeur palmier|cornichon|capre'],
  ['Épicerie', 'bouillon|fond veau|fumet|huile|vinaigre|sauce soja|sauce huitre|nuoc mam|sauce poisson|beurre cacahuete|sel|poivre|farine|sucre|maizena|fecule|levure|moutarde|miel|curry|cumin|paprika|curcuma|cannelle|ras hanout|massale|epice|herbe provence|origan|laurier|safran|muscade|piment poudre|ail poudre|oignon poudre|gingembre poudre|chapelure|amande|noix cajou|cacahuete|sesame|raisin sec|abricot sec|pruneau|ketchup|mayonnaise|chocolat|vanille|olive|gros sel|eau'],
  ['Féculents', 'pomme terre|patate douce|riz|pate|spaghetti|tagliatelle|macaroni|penne|lasagne|linguine|vermicelle|nouille|coquillette|semoule|couscou|boulgour|quinoa|ble|lentille|pois chiche|pois casse|haricot rouge|haricot blanc|pain|gnocchi|manioc|igname|polenta|tortilla'],
  ['Viandes et poissons', 'poulet|dinde|boeuf|veau|agneau|canard|lapin|viande|steak|escalope|merguez|saucisse|cuisse|pilon|gigot|cotelette|poisson|saumon|thon|cabillaud|colin|lieu|dorade|bar|merlu|truite|sardine|maquereau|crevette|gambas|moule|calamar|poulpe|seiche|saint jacques|crabe|langouste|fruit mer|kefta|jambon|lardon'],
  ['Produits laitiers', 'lait|creme|beurre|fromage|yaourt|parmesan|mozzarella|gruyere|emmental|comte|feta|ricotta|mascarpone|cheddar|chevre|boursin'],
  ['Produits frais', 'oeuf|pate feuilletee|pate brisee|pate filo|feuille brick|tofu|houmou'],
  ['Fruits et légumes', 'oignon|ail|echalote|carotte|courgette|tomate|aubergine|poivron|poireau|chou|brocoli|epinard|haricot vert|haricot|petit pois|champignon|salade|laitue|concombre|celeri|navet|betterave|courge|potiron|potimarron|butternut|fenouil|asperge|artichaut|radi|mai|avocat|citron|orange|mangue|ananas|banane|pomme|poire|raisin|combava|gingembre|persil|coriandre|menthe|basilic|ciboulette|thym|romarin|aneth|cive|piment|chouchou|brede|legume|fruit|papaye|coco'],
].map(([r, l]) => [r, l.split('|').map((m) => ' ' + cleNom(m) + ' ')]);
const SPECIAUX = [[/ pate (feuilletee|brisee|filo|sablee|pizza) /, 'Produits frais'], [/ (thon|sardine|maquereau) .*(boite|conserve) /, 'Conserves'], [/ pomme terre /, 'Féculents']];
export function devineRayon(nom) {
  const t = ' ' + cleNom(nom) + ' ';
  if (/ surgele/.test(t)) return 'Surgelés';
  for (const [re, r] of SPECIAUX) if (re.test(t)) return r;
  for (const [r, l] of MOTS) if (l.some((m) => t.includes(m))) return r;
  return 'Autres';
}

// Indices lus dans le titre d'un plat (toujours modifiables ensuite).
export function devineDuTitre(nom) {
  const t = ' ' + cleNom(nom) + ' '; const a = (...l) => l.some((m) => t.includes(' ' + cleNom(m) + ' '));
  const proteine = a('saumon') ? 'Saumon' : a('crevette', 'gambas') ? 'Crevettes' : a('calamar', 'moules', 'poulpe', 'seiche', 'fruits de mer', 'saint jacques', 'crabe') ? 'Autres fruits de mer'
    : a('poisson', 'cabillaud', 'thon', 'colin', 'dorade', 'lieu', 'merlu', 'truite', 'sardine', 'espadon', 'légine') ? 'Poisson' : a('agneau', 'gigot') ? 'Agneau' : a('dinde') ? 'Dinde' : a('veau') ? 'Veau'
      : a('poulet', 'volaille', 'yassa') ? 'Poulet' : a('bœuf', 'boeuf', 'steak', 'kefta', 'bolognaise', 'haché') ? 'Bœuf' : a('omelette', 'œufs') ? 'Œufs' : '';
  const acc = [];
  if (a('riz', 'risotto', 'riz cantonais', 'paella')) acc.push('Riz');
  if (a('pâtes', 'spaghetti', 'tagliatelles', 'lasagnes', 'macaroni', 'penne', 'linguine', 'nouilles')) acc.push('Pâtes');
  if (a('pommes de terre', 'purée', 'frites', 'potatoes', 'gratin dauphinois', 'parmentier')) acc.push('Pommes de terre');
  if (a('semoule', 'couscous')) acc.push('Semoule');
  if (a('légumes', 'brocoli', 'courgettes', 'haricots verts', 'carottes', 'épinards', 'ratatouille', 'poêlée')) acc.push('Légumes');
  const cuisson = [];
  if (/ air fryer | airfryer /.test(t)) cuisson.push('Air Fryer');
  if (a('four', 'gratin', 'rôti', 'lasagnes')) cuisson.push('Four');
  if (a('poêle', 'poêlé', 'poêlée')) cuisson.push('Poêle');
  return { proteine, accompagnements: acc, cuissons: cuisson };
}

// ---------- recette : forme garantie ----------
const txt = (v) => (v == null ? '' : String(v));
const liste = (v) => (Array.isArray(v) ? v : txt(v).split(/[,;\n]/)).map((x) => txt(x).trim()).filter(Boolean);
const entier = (v) => { const n = parseNombre(typeof v === 'string' ? v.replace(/\s*min.*$/i, '') : v); return n == null ? null : Math.round(n); };
export function normIngredient(i) {
  if (typeof i === 'string') return parseIngredient(i);
  if (!i || !txt(i.nom).trim()) return null;
  const q = parseNombre(i.q ?? i.quantite); const u = txt(i.u ?? i.unite).trim();
  const uu = UNITES.includes(u) ? u : unite(u)[0];
  const nom = txt(i.nom).trim();
  return { nom, q, u: q != null && !uu ? 'pièce' : uu, rayon: RAYONS.includes(i.rayon) ? i.rayon : devineRayon(nom) };
}
export function normRecette(r) {
  const n = entier(r.note);
  return {
    id: txt(r.id) || uid(), nom: txt(r.nom).trim(), description: txt(r.description), portions: Math.max(1, entier(r.portions) || 4),
    prep: entier(r.prep ?? r.preparation), cuisson: entier(r.cuisson), difficulte: DIFFICULTES.includes(r.difficulte) ? r.difficulte : '',
    categorie: txt(r.categorie).trim(), proteine: txt(r.proteine).trim(), accompagnements: liste(r.accompagnements ?? r.accompagnement), legumes: liste(r.legumes), cuissons: liste(r.cuissons ?? r.modes),
    ingredients: (Array.isArray(r.ingredients) ? r.ingredients : txt(r.ingredients).split('\n')).map(normIngredient).filter(Boolean),
    etapes: (Array.isArray(r.etapes) ? r.etapes : txt(r.etapes).split('\n')).map((e) => txt(e).trim()).filter(Boolean),
    notes: txt(r.notes), note: n >= 1 && n <= 5 ? n : null, favori: !!r.favori, famille: !!r.famille, archive: !!r.archive,
    photoId: r.photoId ? txt(r.photoId) : null, creeLe: Number(r.creeLe) || Date.now(), modifieLe: Number(r.modifieLe) || Date.now(),
  };
}
export const duree = (r) => (r.prep == null && r.cuisson == null ? null : (r.prep || 0) + (r.cuisson || 0));
export const fmtDuree = (m) => (m == null ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''));

// ---------- historique ----------
export function statistiques(historique) {
  const m = new Map();
  for (const h of historique) {
    const e = m.get(h.recipeId) || { n: 0, derniere: null };
    e.n++; if (!e.derniere || h.date > e.derniere) e.derniere = h.date;
    m.set(h.recipeId, e);
  }
  return m;
}
export const aRedecouvrir = (recettes, stats, delai, auj = isoJour()) => recettes
  .filter((r) => !r.archive && stats.has(r.id) && joursDepuis(stats.get(r.id).derniere, auj) >= delai)
  .sort((a, b) => (stats.get(a.id).derniere < stats.get(b.id).derniere ? -1 : 1));

// ---------- recherche et filtres ----------
export function correspond(r, texte) {
  const foin = ' ' + cleNom([r.nom, r.proteine, r.categorie, ...r.accompagnements, ...r.legumes, ...r.cuissons, ...r.ingredients.map((i) => i.nom)].join(' ; ')) + ' ';
  return cleNom(texte).split(' ').filter(Boolean).every((m) => foin.includes(' ' + m));
}
const POISSONS = ['Poisson', 'Saumon'];
export function passeFiltres(r, f, ctx) {
  const s = ctx.stats.get(r.id); const j = s ? joursDepuis(s.derniere, ctx.auj) : null; const d = duree(r);
  if (f.proteines?.length && !f.proteines.some((p) => (p === 'Poisson' ? POISSONS.includes(r.proteine) : p === r.proteine))) return false;
  if (f.accompagnements?.length && !f.accompagnements.some((a) => r.accompagnements.includes(a) || (a === 'Légumes' && r.legumes.length > 0))) return false;
  if (f.cuissons?.length && !f.cuissons.some((c) => r.cuissons.includes(c))) return false;
  if (f.durees?.length && !f.durees.some((x) => (x === 'Rapides' ? d != null && d <= ctx.rapide : d != null && d >= 60))) return false;
  const st = { Favoris: r.favori, 'Préférés de la famille': r.famille, 'Jamais préparés': !s, 'Préparés récemment': s && j <= 14, 'À redécouvrir': s && j >= ctx.delai };
  if (f.statuts?.length && !f.statuts.every((x) => st[x])) return false;
  return true;
}

// ---------- préférences alimentaires ----------
const PORC = ['porc', 'lard', 'lardon', 'jambon', 'bacon', 'chorizo', 'pancetta', 'saucisson'];
const AUTRE_VIANDE = / (volaille|dinde|poulet|boeuf|veau|agneau|vegetal|halal) /;
export function contientExclu(r, exclus) {
  const textes = [r.nom, r.proteine, ...r.legumes, ...r.ingredients.map((i) => i.nom)].map((t) => ' ' + cleNom(t) + ' ');
  return liste(exclus).map(cleNom).some((e) => {
    const mots = e === 'porc' ? PORC : [e];
    return textes.some((t) => mots.some((m) => t.includes(' ' + m + ' ') && !(e === 'porc' && m !== 'porc' && AUTRE_VIANDE.test(t))));
  });
}

// ---------- suggestions ----------
export function couverture(r, garde, auj = isoJour()) {
  const dispo = garde.filter((p) => !(p.q === 0) && !(p.peremption && p.peremption < auj)).map((p) => cleNom(p.nom)).filter(Boolean);
  const besoin = r.ingredients.map((i) => cleNom(i.nom));
  const ok = besoin.filter((b) => dispo.some((d) => d === b || (' ' + b + ' ').includes(' ' + d + ' '))).length;
  return { ok, total: besoin.length };
}
export function varier(recettes, n, stats, deja = [], hasard = Math.random, auj = isoJour()) {
  const pris = [...deja]; const choix = []; let reste = recettes.filter((r) => !deja.some((d) => d.id === r.id));
  while (choix.length < n && reste.length) {
    const cout = (r) => {
      const memeP = r.proteine ? pris.filter((x) => x.proteine === r.proteine).length : 0.5;
      const memeA = r.accompagnements.reduce((t, a) => t + pris.filter((x) => x.accompagnements.includes(a)).length, 0);
      const s = stats.get(r.id); const recent = s && joursDepuis(s.derniere, auj) <= 14 ? 2 : 0;
      return memeP * 3 + memeA * 2 + recent + hasard() * 1.5;
    };
    const m = reste.map((r) => [cout(r), r]).sort((a, b) => a[0] - b[0])[0][1];
    choix.push(m); pris.push(m); reste = reste.filter((r) => r !== m);
  }
  return choix;
}

// ---------- courses ----------
export function agrege(repas) { // repas : [{ recette, portions }]
  const m = new Map();
  for (const { recette, portions } of repas) {
    const f = facteur(portions, recette.portions);
    for (const i of recette.ingredients) {
      const c = cleNom(i.nom); if (!c) continue;
      if (!m.has(c)) m.set(c, { nom: i.nom, rayon: i.rayon, qs: [], pour: new Set(), sansQ: false });
      const e = m.get(c); e.pour.add(recette.nom);
      if (i.q == null) e.sansQ = true; else e.qs.push({ q: i.q * f, u: i.u });
    }
  }
  return [...m.entries()].map(([cle, e]) => ({ id: uid(), cle, nom: e.nom, rayon: e.rayon, qs: additionne(e.qs), sansQ: e.sansQ, pour: [...e.pour], ok: false, manuel: false, maison: false }));
}
// Calcule ce que le garde-manger couvre, sans rien modifier.
export function deductions(articles, garde, auj = isoJour()) {
  const res = [];
  for (const a of articles) {
    if (a.ok || a.maison || a.deduit) continue;
    const cle = cleNom(a.nom); const stock = garde.filter((p) => cleNom(p.nom) === cle && p.q !== 0 && !(p.peremption && p.peremption < auj));
    if (!stock.length) continue;
    const pris = []; const reste = [];
    for (const x of a.qs) {
      const [d, f] = dimension(x.u); const besoin = x.q * f;
      const dispo = stock.filter((p) => p.q != null && dimension(p.u)[0] === d).reduce((t, p) => t + p.q * dimension(p.u)[1], 0);
      const p = Math.min(besoin, dispo);
      if (p > 0) pris.push({ q: arr(p / f), u: x.u });
      if (besoin - p > 1e-6) reste.push({ q: arr((besoin - p) / f), u: x.u });
    }
    if (pris.length) res.push({ id: a.id, nom: a.nom, pris: additionne(pris), reste: additionne(reste) });
    else if (!a.qs.length) res.push({ id: a.id, nom: a.nom, pris: [], reste: [] });
  }
  return res;
}
// Recalcule une liste après changement de la sélection : garde les ajouts manuels et les cases toujours justes.
export function actualiseListe(anciens, neufs) {
  const par = new Map(anciens.filter((a) => !a.manuel).map((a) => [a.cle, a]));
  return [...neufs.map((n) => { const a = par.get(n.cle); return a && !a.deduit && fmtQs(a.qs) === fmtQs(n.qs) ? { ...n, id: a.id, ok: a.ok, rayon: a.rayon } : n; }), ...anciens.filter((a) => a.manuel)];
}

// ---------- import de titres collés ----------
export function lireTitres(texte) {
  let semaine = null; const res = [];
  for (let l of String(texte).split(/\r?\n/)) {
    l = l.replace(/^[\s#>*_•·▪–—-]+/, '').replace(/[\s*_]+$/, '').trim();
    if (!l) continue;
    const m = l.match(/^semaine\s*(?:n[°o]\s*)?([1-4])\b[\s*_:.–-]*(.*)$/i);
    if (m) { semaine = Number(m[1]); l = m[2].trim(); if (!l || /^\(?\d*\s*recettes?\)?$/i.test(l)) continue; }
    l = l.replace(/^\(?\d{1,2}\s*(?:[.)°:]|\s[–-])\s*/, '').trim();
    if (l) res.push({ nom: l, semaine });
  }
  return res;
}

// ---------- archive ZIP ----------
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function creeZip(fichiers) {
  const enc = new TextEncoder(); const morceaux = []; const centre = []; let pos = 0; const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const jour = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { nom, data } of fichiers) {
    const n = enc.encode(nom); const crc = crc32(data);
    const e = new DataView(new ArrayBuffer(30)); e.setUint32(0, 0x04034b50, true); e.setUint16(4, 20, true); e.setUint16(6, 0x800, true); e.setUint16(10, heure, true); e.setUint16(12, jour, true); e.setUint32(14, crc, true); e.setUint32(18, data.length, true); e.setUint32(22, data.length, true); e.setUint16(26, n.length, true);
    morceaux.push(new Uint8Array(e.buffer), n, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(12, heure, true); c.setUint16(14, jour, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    centre.push(new Uint8Array(c.buffer), n); pos += 30 + n.length + data.length;
  }
  const tc = centre.reduce((t, x) => t + x.length, 0); const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true); f.setUint32(12, tc, true); f.setUint32(16, pos, true);
  return new Blob([...morceaux, ...centre, new Uint8Array(f.buffer)], { type: 'application/zip' });
}
export async function litZip(o) {
  const v = new DataView(o.buffer, o.byteOffset, o.byteLength); let i = o.length - 22; const min = Math.max(0, i - 65535);
  while (i >= min && v.getUint32(i, true) !== 0x06054b50) i--;
  if (i < min || i < 0) throw new Error("Ce fichier n'est pas une archive ZIP complète.");
  const n = v.getUint16(i + 10, true); let p = v.getUint32(i + 16, true); const dec = new TextDecoder(); const m = new Map();
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Archive abîmée.');
    const methode = v.getUint16(p + 10, true); const crc = v.getUint32(p + 16, true); const tz = v.getUint32(p + 20, true); const ln = v.getUint16(p + 28, true); const lx = v.getUint16(p + 30, true); const lc = v.getUint16(p + 32, true); const off = v.getUint32(p + 42, true);
    const nom = dec.decode(o.subarray(p + 46, p + 46 + ln)); p += 46 + ln + lx + lc;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX')) continue;
    const deb = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true); let data = o.subarray(deb, deb + tz);
    if (methode === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (methode !== 0) throw new Error('Compression non prise en charge.');
    if (crc32(data) !== crc) throw new Error('Le fichier « ' + nom + ' » est abîmé.');
    m.set(nom, data);
  }
  return m;
}

// ---------- format de sauvegarde ----------
export const FORMAT = 'mes-petits-plats'; export const VERSION_DONNEES = 1;
const tab = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const qsOk = (v) => tab(v).map((x) => ({ q: parseNombre(x.q), u: txt(x.u) })).filter((x) => x.q != null);
export function verifieSauvegarde(j) {
  if (!j || j.format !== FORMAT || !j.donnees) throw new Error("Ce fichier n'est pas une sauvegarde de Sterehi.");
  if (j.version > VERSION_DONNEES) throw new Error("Cette sauvegarde vient d'une version plus récente. Mettez d'abord l'application à jour.");
  const d = j.donnees; const recipes = tab(d.recipes).map(normRecette).filter((r) => r.nom); const ids = new Set(recipes.map((r) => r.id));
  const weeks = [1, 2, 3, 4].map((id) => ({ id, slots: ((tab(d.weeks).find((w) => w.id === id) || {}).slots || []).map(txt).filter((x) => ids.has(x)) }));
  const port = (v) => Math.max(1, entier(v) || 4);
  return {
    recipes, weeks,
    selections: tab(d.selections).map((s) => ({ id: txt(s.id) || uid(), nom: txt(s.nom), creeLe: Number(s.creeLe) || Date.now(), modifieLe: Number(s.modifieLe) || Date.now(), items: tab(s.items).filter((i) => ids.has(txt(i.recipeId))).map((i) => ({ uid: txt(i.uid) || uid(), recipeId: txt(i.recipeId), portions: port(i.portions) })) })),
    history: tab(d.history).filter((h) => dateValide(txt(h.date))).map((h) => ({ id: txt(h.id) || uid(), recipeId: txt(h.recipeId), nom: txt(h.nom), proteine: txt(h.proteine), accompagnements: liste(h.accompagnements), date: h.date, portions: port(h.portions), note: h.note >= 1 && h.note <= 5 ? Math.round(h.note) : null, commentaire: txt(h.commentaire), creeLe: Number(h.creeLe) || 0 })),
    lists: tab(d.lists).map((l) => ({ id: txt(l.id) || uid(), nom: txt(l.nom), selectionId: l.selectionId ? txt(l.selectionId) : null, gardeVu: !!l.gardeVu, creeLe: Number(l.creeLe) || Date.now(), items: tab(l.items).map((a) => ({ id: txt(a.id) || uid(), cle: txt(a.cle) || cleNom(a.nom), nom: txt(a.nom), rayon: RAYONS.includes(a.rayon) ? a.rayon : 'Autres', qs: qsOk(a.qs), sansQ: !!a.sansQ, pour: liste(Array.isArray(a.pour) ? a.pour : []), ok: !!a.ok, manuel: !!a.manuel, maison: !!a.maison, deduit: a.deduit ? qsOk(a.deduit) : null })) })),
    pantry: tab(d.pantry).filter((p) => txt(p.nom).trim()).map((p) => ({ id: txt(p.id) || uid(), nom: txt(p.nom).trim(), q: parseNombre(p.q), u: txt(p.u), rayon: RAYONS.includes(p.rayon) ? p.rayon : 'Autres', peremption: dateValide(txt(p.peremption)) ? p.peremption : null })),
    meta: tab(d.meta).filter((m) => typeof m.id === 'string'),
  };
}
