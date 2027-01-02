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
  ['Épicerie', 'bouillon|fond veau|fumet|huile|vinaigre|sauce soja|sauce huitre|nuoc mam|sauce poisson|beurre cacahuete|sel|poivre|farine|sucre|maizena|fecule|levure|moutarde|miel|curry|cumin|paprika|curcuma|cannelle|ras hanout|massale|epice|herbe provence|origan|laurier|safran|muscade|piment poudre|ail poudre|oignon poudre|gingembre poudre|chapelure|amande|noix cajou|cacahuete|sesame|raisin sec|abricot sec|pruneau|ketchup|mayonnaise|chocolat|vanille|olive|gros sel|eau|massala|masala|tandoori|colombo|quatre epice|sirop|confiture|cacao|harissa|tabasco|worcestershire|sriracha|tahini|graine|cube|roux|levure chimique|bicarbonate|cafe|the'],
  ['Féculents', 'pomme terre|patate douce|riz|pate|spaghetti|tagliatelle|macaroni|penne|lasagne|linguine|vermicelle|nouille|coquillette|semoule|couscou|boulgour|quinoa|ble|lentille|pois chiche|pois casse|haricot rouge|haricot blanc|pain|gnocchi|manioc|igname|polenta|tortilla|wrap|naan|pita|bun|galette|mine|fusilli|farfalle|frite|potatoe|puree'],
  ['Viandes et poissons', 'poulet|dinde|boeuf|veau|agneau|canard|lapin|viande|steak|escalope|merguez|saucisse|cuisse|pilon|gigot|cotelette|poisson|saumon|thon|cabillaud|colin|lieu|dorade|bar|merlu|truite|sardine|maquereau|crevette|gambas|moule|calamar|poulpe|seiche|saint jacques|crabe|langouste|fruit mer|kefta|jambon|lardon|tilapia|capitaine|vivaneau|merou|thazard|carangue|rouget|eglefin|fletan|lotte|raie|hareng|anchois|perche|panga|morue|sole|sandre|espadon|legine|mahi mahi|surimi|ecrevisse|homard|langoustine|palourde|huitre|brochette|cordon bleu|nugget|bacon|bavette|entrecote|faux filet|cote porc|paupiette|foie|gesier|cabri|volaille|escalope|plaquette boeuf'],
  ['Produits laitiers', 'lait|creme|beurre|fromage|yaourt|parmesan|mozzarella|gruyere|emmental|comte|feta|ricotta|mascarpone|cheddar|chevre|boursin|kiri|vache rit|raclette|halloumi|burrata|skyr|mimolette|cantal|edam|gouda'],
  ['Produits frais', 'oeuf|pate feuilletee|pate brisee|pate filo|feuille brick|tofu|houmou'],
  ['Fruits et légumes', 'oignon|ail|echalote|carotte|courgette|tomate|aubergine|poivron|poireau|chou|brocoli|epinard|haricot vert|haricot|petit pois|champignon|salade|laitue|concombre|celeri|navet|betterave|courge|potiron|potimarron|butternut|fenouil|asperge|artichaut|radi|mai|avocat|citron|orange|mangue|ananas|banane|pomme|poire|raisin|combava|gingembre|persil|coriandre|menthe|basilic|ciboulette|thym|romarin|aneth|cive|piment|chouchou|brede|legume|fruit|papaye|coco|bringelle|margoze|pipangaille|christophine|giraumon|gombo|songe|roquette|endive|mache|feve|citronnelle|caloupile|pak choi|pousse bambou|kiwi|fraise|framboise|melon|pasteque|grenade|litchi|goyavier|estragon|sauge|salsifi|topinambour|chou fleur'],
].map(([r, l]) => [r, l.split('|').map((m) => ' ' + cleNom(m) + ' ')]);
const SPECIAUX = [[/ pate (feuilletee|brisee|filo|sablee|pizza) /, 'Produits frais'], [/ (thon|sardine|maquereau) .*(boite|conserve) /, 'Conserves'], [/ pomme terre /, 'Féculents']];
// Rayons choisis par l'utilisatrice : { clé du produit: { rayon, nom } }.
let appris = new Map();
export const apprend = (x) => { appris = new Map(Object.entries(x || {}).filter(([k, v]) => k && RAYONS.includes(v?.rayon)).map(([k, v]) => [k, v.rayon])); };
// Son choix d'abord, puis le dictionnaire, puis un produit voisin : « tilapia » appris classe aussi « filets de tilapia ».
export function devineRayon(nom) {
  const k = cleCourses(nom); if (appris.has(k)) return appris.get(k);
  const d = dictionnaire(nom); if (d !== 'Autres') return d;
  const t = ' ' + k + ' '; const v = [...appris.keys()].filter((m) => t.includes(' ' + m + ' ')).sort((a, b) => b.length - a.length)[0];
  return v ? appris.get(v) : 'Autres';
}
export function rayonDe(nom, rayon) { const k = cleCourses(nom); return appris.has(k) ? appris.get(k) : rayon && rayon !== 'Autres' ? rayon : devineRayon(nom); }
function dictionnaire(nom) {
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
// Extrait une adresse d'un texte partagé (TikTok ajoute souvent une phrase autour).
export function lireLien(t) {
  const s = txt(t).trim(); const m = s.match(/https?:\/\/[^\s<>"']+/i); let u = m ? m[0] : s;
  if (!m) { if (!/^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(u)) return null; u = 'https://' + u; }
  try { const x = new URL(u.replace(/[.,;]+$/, '')); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; }
}
const SITES = [['TikTok', 'tiktok.com'], ['Instagram', 'instagram.com'], ['YouTube', 'youtube.com'], ['YouTube', 'youtu.be'], ['Facebook', 'facebook.com'], ['Facebook', 'fb.watch'], ['Pinterest', 'pinterest.com'], ['Pinterest', 'pinterest.fr'], ['Pinterest', 'pin.it'], ['Snapchat', 'snapchat.com'], ['Vimeo', 'vimeo.com'], ['Dailymotion', 'dailymotion.com']];
export function siteDe(url) { const h = new URL(url).hostname.replace(/^www\./, ''); const s = SITES.find(([, d]) => h === d || h.endsWith('.' + d)); return { nom: s ? s[0] : h, video: !!s && s[0] !== 'Pinterest' }; }
export function normMedia(m) {
  if (!m || typeof m !== 'object') return null; const b = { id: txt(m.id) || uid(), type: m.type, titre: txt(m.titre).trim(), ajouteLe: Number(m.ajouteLe) || Date.now() };
  if (m.type === 'lien') { const url = lireLien(m.url); return url ? { ...b, url, genre: ['video', 'recette'].includes(m.genre) ? m.genre : siteDe(url).video ? 'video' : 'recette' } : null; }
  if (m.type === 'photo') return m.photoId ? { ...b, photoId: txt(m.photoId) } : null;
  if (m.type === 'video') return m.videoId ? { ...b, videoId: txt(m.videoId), photoId: m.photoId ? txt(m.photoId) : null, mime: /^video\/[\w.+-]+$/.test(m.mime) ? m.mime : 'video/mp4', taille: Number(m.taille) || 0, duree: Number(m.duree) || 0 } : null;
  return null;
}
export const photosDe = (r) => [r.photoId, ...(r.medias || []).map((m) => m.photoId)].filter(Boolean);
export const videosDe = (r) => (r.medias || []).filter((m) => m.type === 'video');

export function normRecette(r) {
  const n = entier(r.note);
  return {
    id: txt(r.id) || uid(), nom: txt(r.nom).trim(), description: txt(r.description), portions: Math.max(1, entier(r.portions) || 4),
    prep: entier(r.prep ?? r.preparation), cuisson: entier(r.cuisson), difficulte: DIFFICULTES.includes(r.difficulte) ? r.difficulte : '',
    categorie: txt(r.categorie).trim(), proteine: txt(r.proteine).trim(), accompagnements: liste(r.accompagnements ?? r.accompagnement), legumes: liste(r.legumes), cuissons: liste(r.cuissons ?? r.modes),
    ingredients: (Array.isArray(r.ingredients) ? r.ingredients : txt(r.ingredients).split('\n')).map(normIngredient).filter(Boolean),
    etapes: (Array.isArray(r.etapes) ? r.etapes : txt(r.etapes).split('\n')).map((e) => txt(e).trim()).filter(Boolean),
    notes: txt(r.notes), note: n >= 1 && n <= 5 ? n : null, favori: !!r.favori, famille: !!r.famille, archive: !!r.archive,
    photoId: r.photoId ? txt(r.photoId) : null, genre: r.genre === 'accompagnement' ? 'accompagnement' : 'plat', garnitures: r.genre === 'accompagnement' ? [] : [...new Set((Array.isArray(r.garnitures) ? r.garnitures : []).map(txt).filter(Boolean))], medias: (Array.isArray(r.medias) ? r.medias : []).map(normMedia).filter(Boolean), creeLe: Number(r.creeLe) || Date.now(), modifieLe: Number(r.modifieLe) || Date.now(),
  };
}
export const estAccompagnement = (r) => r.genre === 'accompagnement';
// Accompagnements d'un repas : ceux choisis pour ce repas, sinon ceux de la fiche du plat.
export const garnituresDe = (item, recette) => (Array.isArray(item?.garnitures) ? item.garnitures : recette?.garnitures) || [];
// « Poulet frit + riz + lentilles » suggère Riz et Lentilles.
export const garnituresDuTitre = (nom) => nom.split(/\s\+\s/).slice(1).map((x) => maj(x.trim())).filter(Boolean);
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
  const besoin = vraisIngredients(r.ingredients).map((i) => cleNom(i.nom));
  const ok = besoin.filter((b) => dispo.some((d) => d === b || (' ' + b + ' ').includes(' ' + d + ' '))).length;
  return { ok, total: besoin.length };
}
export function varier(recettes, n, stats, deja = [], hasard = Math.random, auj = isoJour()) {
  const pris = [...deja]; const choix = []; let reste = recettes.filter((r) => !deja.some((d) => d.id === r.id));
  while (choix.length < n && reste.length) {
    const cout = (r) => {
      // Un champ non précisé compte comme les autres, sinon ces plats sortiraient toujours en premier.
      const memeP = pris.filter((x) => x.proteine === r.proteine).length;
      const memeA = r.accompagnements.length ? r.accompagnements.reduce((t, a) => t + pris.filter((x) => x.accompagnements.includes(a)).length, 0) / r.accompagnements.length : pris.filter((x) => !x.accompagnements.length).length;
      const s = stats.get(r.id); const recent = s && joursDepuis(s.derniere, auj) <= 14 ? 2 : 0;
      return memeP * 3 + memeA * 2 + recent + hasard() * 2.5;
    };
    const m = reste.map((r) => [cout(r), r]).sort((a, b) => a[0] - b[0])[0][1];
    choix.push(m); pris.push(m); reste = reste.filter((r) => r !== m);
  }
  return choix;
}

// ---------- courses ----------
// Ce qui ne change pas le produit à acheter : « quelques brins de persil », « persil haché » et « persil » sont la même chose.
const EMBALLAGE = new Set(['quelque', 'peu', 'brin', 'gousse', 'feuille', 'branche', 'tige', 'bouquet', 'botte', 'poignee', 'pincee', 'morceau', 'barquette', 'facultatif', 'facultative', 'environ']);
// Ces mots-là ne comptent pas seulement pour les fruits, légumes et herbes : un steak haché ou du gros sel restent différents.
const PREPARATION = new Set('tete hache hachee emince emincee cisele ciselee rape rapee ecrase ecrasee epluche epluchee presse pressee coupe coupee decoupe decoupee tranche tranchee lave lavee frai fraiche rondelle lamelle cube finement gro gros grosse moyen moyenne petit petite beau belle'.split(' '));
const INSEPARABLES = / petit (poi|suisse|beurre|sale|epeautre|legume)( |$)/;
export function cleCourses(nom, syn = {}) {
  const c = cleNom(nom); const sans = cleNom(String(nom).replace(/\([^)]*\)/g, ' ')) || c; const frais = dictionnaire(nom) === 'Fruits et légumes' && !INSEPARABLES.test(' ' + sans + ' ');
  const k = sans.split(' ').filter((m) => !EMBALLAGE.has(m) && !/^\d+$/.test(m) && !(frais && PREPARATION.has(m))).join(' ') || c;
  return Object.hasOwn(syn, c) ? syn[c].cle : Object.hasOwn(syn, k) ? syn[k].cle : k;
}
// « 1 petite gousse d'ail » se compte en gousses, pas en pièces.
const DANS_NOM = [['gousse', /(^| )gousse /], ['brin', /(^| )brin /], ['branche', /(^| )branche /], ['feuille', /(^| )feuille /], ['botte', /(^| )(botte|bouquet) /]];
const uniteVraie = (q, nom) => { if (q.u !== 'pièce') return q; const c = cleNom(nom) + ' '; const d = DANS_NOM.find(([, re]) => re.test(c)); return d ? { ...q, u: d[0] } : q; };
const plusSimple = (a, b, cle) => (cleNom(a) === cle ? a : cleNom(b) === cle ? b : b.length < a.length ? b : a);
// Lignes d'une même liste qui désignent le même produit.
export function doublons(articles, syn = {}) {
  const m = new Map(); for (const a of articles) { if (a.maison) continue; const k = cleCourses(a.nom, syn); if (k) m.set(k, [...(m.get(k) || []), a]); }
  return [...m].filter(([, l]) => l.length > 1).map(([cle, l]) => ({ cle, lignes: l, nom: l.map((a) => a.nom).reduce((x, y) => plusSimple(x, y, cle)) }));
}
export function agrege(repas, syn = {}) { // repas : [{ recette, portions }], syn : regroupements retenus
  const m = new Map(); const noms = new Map(Object.values(syn).map((x) => [x.cle, x.nom]));
  for (const { recette, portions } of repas) {
    const f = facteur(portions, recette.portions);
    for (const i of vraisIngredients(recette.ingredients)) {
      const c = cleCourses(i.nom, syn); if (!c) continue;
      if (!m.has(c)) m.set(c, { nom: noms.get(c) || i.nom, rayon: i.rayon, qs: [], pour: new Set(), sansQ: false });
      const e = m.get(c); e.pour.add(recette.nom); if (!noms.has(c)) { const n = plusSimple(e.nom, i.nom, c); if (n !== e.nom) { e.nom = n; e.rayon = i.rayon; } }
      if (i.q == null) e.sansQ = true; else e.qs.push(uniteVraie({ q: i.q * f, u: i.u }, i.nom));
    }
  }
  return [...m.entries()].map(([cle, e]) => ({ id: uid(), cle, nom: e.nom, rayon: e.rayon, qs: additionne(e.qs), sansQ: e.sansQ, pour: [...e.pour], ok: false, manuel: false, maison: false }));
}
// Réunit plusieurs lignes en une, sous le nom de « garde ».
export function regroupe(lignes, garde) {
  const aAcheter = lignes.filter((a) => !a.maison); const l = aAcheter.length ? aAcheter : lignes; const ded = l.flatMap((a) => a.deduit || []); const mains = l.flatMap((a) => (a.manuel ? a.qs : a.plusMain || []));
  return { ...garde, qs: additionne(l.flatMap((a) => a.qs.map((q) => uniteVraie(q, a.nom)))), sansQ: l.some((a) => a.sansQ), pour: [...new Set(lignes.flatMap((a) => a.pour || []))], ok: l.every((a) => a.ok), maison: !aAcheter.length, manuel: lignes.every((a) => a.manuel), deduit: ded.length ? additionne(ded) : null, plusMain: lignes.every((a) => a.manuel) || !mains.length ? undefined : additionne(mains) };
}
// Retient qu'une ou plusieurs clés désignent le même produit. Jamais de chaîne : tout pointe vers le nom gardé.
export function retient(syn, lignes, garde) {
  const r = Object.fromEntries(Object.entries(syn).filter(([k]) => k !== garde.cle)); const anciens = new Set(lignes.map((a) => a.cle));
  for (const k of Object.keys(r)) if (anciens.has(r[k].cle) || r[k].cle === garde.cle) r[k] = { ...r[k], cle: garde.cle, nom: garde.nom };
  for (const a of lignes) if (a.cle !== garde.cle) r[a.cle] = { cle: garde.cle, nom: garde.nom, de: a.nom };
  return r;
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
export function actualiseListe(anciens, neufs, retires = {}) {
  const auto = anciens.filter((a) => !a.manuel); const par = new Map([...auto.map((a) => [cleCourses(a.nom), a]), ...auto.map((a) => [a.cle, a])]); // listes d'avant les regroupements comprises
  // Un produit retiré à la main ne revient que si la quantité nécessaire a changé.
  return [...neufs.filter((n) => !(Object.hasOwn(retires, n.cle) && retires[n.cle] === fmtQs(n.qs))).map((n) => {
    const a = par.get(n.cle); if (!a) return n; const m = a.plusMain ? { ...n, qs: additionne([...n.qs, ...a.plusMain]), plusMain: a.plusMain } : n;
    return !a.deduit && fmtQs(a.qs) === fmtQs(m.qs) ? { ...m, id: a.id, ok: a.ok, rayon: a.rayon } : m;
  }), ...anciens.filter((a) => a.manuel)];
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

// ---------- parties : « Pour la salade », « Sauce : » ----------
// Un titre reste une simple ligne de la liste ; il est reconnu partout et n'est jamais compté comme un produit ou une étape.
const NOMS_PARTIE = new Set(['salade', 'sauce', 'marinade', 'vinaigrette', 'garniture', 'pate', 'farce', 'assaisonnement', 'topping', 'accompagnement', 'finition', 'dressage']);
export function titreDe(ligne) {
  const brut = txt(ligne).trim(); const s = brut.replace(/^[\s#*•·▪–—-]+/, '').replace(/[\s*]+$/, ''); if (!s || s.length > 60) return null;
  const net = () => maj(s.replace(/[\s:]+$/, '').replace(/^(?:les\s+)?(?:ingr[ée]dients?|[ée]tapes?)\s+(?=pour\s)/i, '').trim()) || null;
  if ((/:$/.test(s) || /^#/.test(brut)) && s.split(/\s+/).length <= 8) return net();
  if (/\d/.test(s)) return null;
  if (/^(?:les\s+)?(?:ingr[ée]dients?|[ée]tapes?)\s+(?:pour\s|de\s|du\s|d['’])/i.test(s)) return net();
  return /^pour\s+(?:(?:(?:la|le|les)\s+|l['’]\s*)[^\s,.;]+(?:\s+(?:à|a|de|du|au|aux|et)\s+[^\s,.;]+(?:\s+[^\s,.;]+)?)?|servir|d[ée]corer|accompagner|finir)$/i.test(s) ? net() : null;
}
function reperes(l) { // l : [{ texte, q }] -> titre ou null pour chaque ligne
  const libre = l.map((x) => x.q == null || x.q === ''); const t = l.map((x, i) => (libre[i] ? titreDe(x.texte) : null)); const court = l.map((x, i) => libre[i] && !t[i] && i < l.length - 1 && NOMS_PARTIE.has(cleNom(x.texte)));
  const cri = l.map((x, i) => libre[i] && /^[^a-zà-ÿ\d]{4,}$/.test(x.texte) && /[A-ZÀ-Ý]{3}/.test(x.texte)); if (cri.filter(Boolean).length <= l.length / 2) cri.forEach((c, i) => { if (c && !t[i]) t[i] = maj(l[i].texte.trim().toLowerCase()); });
  // « Salade » seul est un vrai produit, sauf s'il ouvre une liste qui a plusieurs parties.
  if ((t[0] || court[0]) && t.filter(Boolean).length + court.filter(Boolean).length >= 2) court.forEach((c, i) => { if (c && !t[i]) t[i] = maj(l[i].texte.trim()); });
  return t;
}
const decoupe = (l, t) => { const r = []; l.forEach((x, i) => { if (t[i]) r.push({ titre: t[i], l: [] }); else { if (!r.length) r.push({ titre: null, l: [] }); r.at(-1).l.push({ x, i }); } }); return r; };
export const titresIngredients = (l) => reperes(l.map((i) => ({ texte: i.nom, q: i.q })));
export const partiesIngredients = (l) => decoupe(l, titresIngredients(l));
export const vraisIngredients = (l) => partiesIngredients(l).flatMap((p) => p.l.map((y) => y.x));
export const partiesEtapes = (l) => { let n = 0; return decoupe(l, reperes(l.map((texte) => ({ texte, q: null })))).map((p) => ({ titre: p.titre, l: p.l.map((y) => ({ e: y.x, n: n++ })) })); };
export const vraiesEtapes = (l) => partiesEtapes(l).flatMap((p) => p.l.map((y) => ({ e: y.e, titre: p.titre })));
// Texte d'une zone : une ligne vide avant chaque partie, pour bien les voir.
const enTexte = (lignes, t) => lignes.map((l, i) => (i && t[i] ? '\n' : '') + l).join('\n');
export const texteIngredients = (l) => enTexte(l.map(ligneIngredient), titresIngredients(l));
export const texteEtapes = (l) => enTexte(l, reperes(l.map((texte) => ({ texte, q: null }))));

// ---------- ingrédients en texte, une ligne chacun ----------
export const ligneIngredient = (i) => (i.q == null ? i.nom : (i.u === 'pièce' ? fmtNombre(i.q) : fmtQ(i.q, i.u)) + ' ' + i.nom);
// Une ligne inchangée garde l'ingrédient d'origine ; une ligne corrigée garde son rayon.
export function lireIngredients(texte, anciens = []) {
  const reste = [...anciens]; const lignes = String(texte ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean); const res = lignes.map((l) => { const k = reste.findIndex((a) => ligneIngredient(a) === l); return k < 0 ? l : reste.splice(k, 1)[0]; });
  return res.map((x) => { if (typeof x !== 'string') return x; const n = parseIngredient(x); if (!n) return null; const a = reste.find((y) => cleNom(y.nom) === cleNom(n.nom)); return a ? { ...n, rayon: a.rayon } : n; }).filter(Boolean);
}

// ---------- étapes collées : une ligne = une étape ----------
const NUMERO = /^(?:(?:étape|etape)\s*)?\d{1,2}(?:\ufe0f?\u20e3|\s*(?:[.):]|[–—-](?=\s))(?!\s*\d+\s*(?:min|h|g|cl|ml|l)\b)(?!\d))\s*/i;
export const lireEtapes = (t) => String(t ?? '').split(/\r?\n/).map((l) => l.replace(/^[\s•*·▪–—-]+/, '').replace(NUMERO, '').replace(/^(?:étape|etape)\s*\d{1,2}\s*$/i, '').trim()).filter(Boolean);

// ---------- archive ZIP ----------
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crcSuite = (c, b) => { for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return c; };
export const crc32 = (b) => (crcSuite(0xffffffff, b) ^ 0xffffffff) >>> 0;
const BLOC = 4 * 1048576;
// Lit par morceaux : une longue vidéo n'est jamais chargée en entier.
export async function crcBlob(b) { let c = 0xffffffff; for (let p = 0; p < b.size; p += BLOC) c = crcSuite(c, new Uint8Array(await b.slice(p, p + BLOC).arrayBuffer())); return (c ^ 0xffffffff) >>> 0; }
export async function creeZip(fichiers) { // fichiers : [{ nom, data: Uint8Array ou Blob }]
  const enc = new TextEncoder(); const morceaux = []; const centre = []; let pos = 0; const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const jour = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const { nom, data } of fichiers) {
    const n = enc.encode(nom); const blob = data instanceof Blob; const taille = blob ? data.size : data.length; const crc = blob ? await crcBlob(data) : crc32(data);
    const e = new DataView(new ArrayBuffer(30)); e.setUint32(0, 0x04034b50, true); e.setUint16(4, 20, true); e.setUint16(6, 0x800, true); e.setUint16(10, heure, true); e.setUint16(12, jour, true); e.setUint32(14, crc, true); e.setUint32(18, taille, true); e.setUint32(22, taille, true); e.setUint16(26, n.length, true);
    morceaux.push(new Uint8Array(e.buffer), n, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(12, heure, true); c.setUint16(14, jour, true); c.setUint32(16, crc, true); c.setUint32(20, taille, true); c.setUint32(24, taille, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    centre.push(new Uint8Array(c.buffer), n); pos += 30 + n.length + taille;
  }
  const tc = centre.reduce((t, x) => t + x.length, 0); const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, fichiers.length, true); f.setUint16(10, fichiers.length, true); f.setUint32(12, tc, true); f.setUint32(16, pos, true);
  return new Blob([...morceaux, ...centre, new Uint8Array(f.buffer)], { type: 'application/zip' });
}
// Rend une table nom -> Blob, chaque fichier étant contrôlé.
export async function litZip(z) {
  const vue = async (a, b) => new DataView(await z.slice(a, b).arrayBuffer()); const base = Math.max(0, z.size - 65557); const q = await vue(base, z.size); let i = q.byteLength - 22;
  while (i >= 0 && q.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error("Ce fichier n'est pas une archive ZIP complète.");
  const n = q.getUint16(i + 10, true); const deb = q.getUint32(i + 16, true); const v = await vue(deb, deb + q.getUint32(i + 12, true)); let p = 0; const dec = new TextDecoder(); const m = new Map();
  for (let k = 0; k < n; k++) {
    if (p + 46 > v.byteLength || v.getUint32(p, true) !== 0x02014b50) throw new Error('Archive abîmée.');
    const methode = v.getUint16(p + 10, true); const crc = v.getUint32(p + 16, true); const tz = v.getUint32(p + 20, true); const ln = v.getUint16(p + 28, true); const lx = v.getUint16(p + 30, true); const lc = v.getUint16(p + 32, true); const off = v.getUint32(p + 42, true);
    const nom = dec.decode(new Uint8Array(v.buffer, p + 46, ln)); p += 46 + ln + lx + lc;
    if (nom.endsWith('/') || nom.startsWith('__MACOSX')) continue;
    const e = await vue(off, off + 30); if (e.byteLength < 30) throw new Error('Archive abîmée.'); const d = off + 30 + e.getUint16(26, true) + e.getUint16(28, true); let data = z.slice(d, d + tz);
    if (methode === 8) data = await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else if (methode !== 0) throw new Error('Compression non prise en charge.');
    if (await crcBlob(data) !== crc) throw new Error('Le fichier « ' + nom + ' » est abîmé.');
    m.set(nom, data);
  }
  return m;
}

// ---------- format de sauvegarde ----------
export const FORMAT = 'mes-petits-plats'; export const VERSION_DONNEES = 3;
const tab = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
const qsOk = (v) => tab(v).map((x) => ({ q: parseNombre(x.q), u: txt(x.u) })).filter((x) => x.q != null);
export function verifieSauvegarde(j) {
  if (!j || j.format !== FORMAT || !j.donnees) throw new Error("Ce fichier n'est pas une sauvegarde de Sterehi.");
  if (j.version > VERSION_DONNEES) throw new Error("Cette sauvegarde vient d'une version plus récente. Mettez d'abord l'application à jour.");
  const d = j.donnees; const recipes = tab(d.recipes).map(normRecette).filter((r) => r.nom); const ids = new Set(recipes.map((r) => r.id)); const acc = new Set(recipes.filter(estAccompagnement).map((r) => r.id)); recipes.forEach((r) => { r.garnitures = r.garnitures.filter((x) => acc.has(x)); });
  const weeks = [1, 2, 3, 4].map((id) => ({ id, slots: ((tab(d.weeks).find((w) => w.id === id) || {}).slots || []).map(txt).filter((x) => ids.has(x)) }));
  const port = (v) => Math.max(1, entier(v) || 4);
  return {
    recipes, weeks,
    selections: tab(d.selections).map((s) => ({ id: txt(s.id) || uid(), nom: txt(s.nom), creeLe: Number(s.creeLe) || Date.now(), modifieLe: Number(s.modifieLe) || Date.now(), items: tab(s.items).filter((i) => ids.has(txt(i.recipeId))).map((i) => ({ uid: txt(i.uid) || uid(), recipeId: txt(i.recipeId), portions: port(i.portions), ...(Array.isArray(i.garnitures) ? { garnitures: i.garnitures.map(txt).filter((x) => acc.has(x)) } : {}) })) })),
    history: tab(d.history).filter((h) => dateValide(txt(h.date))).map((h) => ({ id: txt(h.id) || uid(), recipeId: txt(h.recipeId), nom: txt(h.nom), proteine: txt(h.proteine), accompagnements: liste(h.accompagnements), date: h.date, portions: port(h.portions), note: h.note >= 1 && h.note <= 5 ? Math.round(h.note) : null, commentaire: txt(h.commentaire), creeLe: Number(h.creeLe) || 0 })),
    lists: tab(d.lists).map((l) => ({ id: txt(l.id) || uid(), nom: txt(l.nom), selectionId: l.selectionId ? txt(l.selectionId) : null, gardeVu: !!l.gardeVu, creeLe: Number(l.creeLe) || Date.now(), ...(l.retires && typeof l.retires === 'object' ? { retires: Object.fromEntries(Object.entries(l.retires).map(([k, v]) => [k, txt(v)])) } : {}), items: tab(l.items).map((a) => ({ id: txt(a.id) || uid(), cle: txt(a.cle) || cleNom(a.nom), nom: txt(a.nom), rayon: RAYONS.includes(a.rayon) ? a.rayon : 'Autres', qs: qsOk(a.qs), sansQ: !!a.sansQ, pour: liste(Array.isArray(a.pour) ? a.pour : []), ok: !!a.ok, manuel: !!a.manuel, maison: !!a.maison, deduit: a.deduit ? qsOk(a.deduit) : null, ...(a.plusMain ? { plusMain: qsOk(a.plusMain) } : {}) })) })),
    pantry: tab(d.pantry).filter((p) => txt(p.nom).trim()).map((p) => ({ id: txt(p.id) || uid(), nom: txt(p.nom).trim(), q: parseNombre(p.q), u: txt(p.u), rayon: RAYONS.includes(p.rayon) ? p.rayon : 'Autres', peremption: dateValide(txt(p.peremption)) ? p.peremption : null })),
    meta: tab(d.meta).filter((m) => typeof m.id === 'string'),
  };
}
