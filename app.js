// Sterehi : écrans et actions.
import * as M from './moteur.js';
import * as DB from './base.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vue = $('#vue'); const feuille = $('#feuille'); const question = $('#question');
const pl = (n, s, p = s + 's') => `${M.fmtNombre(n)} ${n >= 2 ? p : s}`;

// ================= données en mémoire =================
const S = Object.fromEntries(DB.TABLES.map((t) => [t, new Map()]));
let stats = new Map();
const recettes = () => [...S.recipes.values()].filter((r) => !r.archive && !M.estAccompagnement(r)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
const accompagnements = () => [...S.recipes.values()].filter((r) => !r.archive && M.estAccompagnement(r)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
const meta = (id, d) => (S.meta.has(id) ? S.meta.get(id).v : d);
const reglage = (k) => ({ prenom: '', delai: 45, rapide: 30, portions: 4, exclus: 'porc, poivron', ...meta('reglages', {}) }[k]);
const LOURDS = new Set(['photos', 'videos']); // jamais chargés en mémoire d'un bloc
const LOCAUX = new Set(['derniereSauvegarde', 'modifieLe', 'brouillon', 'cuisine', 'installVu', 'rappelVu', 'glisseVu']); // réglages propres à cet iPhone

class NonEnregistre extends Error {}
// Écrit tout d'un bloc, et ne met l'écran à jour qu'une fois l'écriture confirmée.
async function enregistre(ops) {
  const donnees = ops.some((o) => o.t !== 'meta');
  const tout = donnees ? [...ops, { t: 'meta', met: { id: 'modifieLe', v: Date.now() } }] : ops;
  try { await DB.ecrit(tout); } catch (e) {
    console.error(e);
    throw new NonEnregistre(e?.name === 'QuotaExceededError' ? "Rien n'a été enregistré : l'iPhone manque de place." : "Rien n'a été enregistré. Fermez l'application, rouvrez-la et réessayez.");
  }
  for (const o of tout) { if (LOURDS.has(o.t)) continue; if (o.vide) S[o.t].clear(); else if (o.met) S[o.t].set(o.met.id, o.met); else S[o.t].delete(o.ote); }
  if (tout.some((o) => o.t === 'history')) stats = M.statistiques(S.history.values());
}
const metMeta = (id, v) => enregistre([{ t: 'meta', met: { id, v } }]);
const metRecette = (r, x) => enregistre([{ t: 'recipes', met: { ...r, ...x, modifieLe: Date.now() } }]);

// ================= messages et questions =================
const zone = $('#messages'); zone.popover = 'manual';
function dit(texte, ko = false, annule = null) {
  const p = document.createElement('p'); p.textContent = texte; if (ko) p.className = 'ko';
  if (annule) { const b = document.createElement('button'); b.textContent = 'Annuler'; b.addEventListener('click', () => { p.remove(); lance(annule); }, { once: true }); p.append(b); }
  zone.replaceChildren(p); try { zone.hidePopover(); } catch { /* fermé */ } try { zone.showPopover(); } catch { /* ancien iOS */ }
  setTimeout(() => { p.remove(); if (!zone.children.length) try { zone.hidePopover(); } catch { /* fermé */ } }, ko || annule ? 7000 : 2800);
}
let repond = null;
function demande({ titre, texte = '', oui = 'Continuer', non = 'Annuler', danger = false }) {
  question.innerHTML = `<div class="int"><h2>${esc(titre)}</h2><p style="margin:12px 0 22px">${esc(texte)}</p><div class="pile"><button class="b ${danger ? 'danger' : 'p'}" data-a="oui">${esc(oui)}</button>${non ? `<button class="b" data-a="non">${esc(non)}</button>` : ''}</div></div>`;
  const avant = repond; repond = null; avant?.(false); if (!question.open) question.showModal();
  return new Promise((ok) => { repond = ok; });
}
question.addEventListener('close', () => { const f = repond; repond = null; f?.(question.returnValue === 'oui'); question.returnValue = ''; });
let surFermeture = null;
function ouvreFeuille(titre, html, fin = null) {
  if (!feuille.open) surFermeture = null;
  // Même fenêtre redessinée : on reste à l'endroit où l'on était.
  const y = feuille.open && feuille.dataset.titre === titre ? feuille.scrollTop : 0; feuille.dataset.titre = titre;
  feuille.innerHTML = `<div class="int"><div class="hautf"><h2>${esc(titre)}</h2><button class="r fond" data-a="fermer" aria-label="Fermer" style="margin:-6px -6px 0 0">${I.x}</button></div>${html}</div>`;
  if (fin) surFermeture = fin;
  if (!feuille.open) feuille.showModal();
  feuille.scrollTop = y; photos(feuille);
}
const fermeFeuille = () => { if (feuille.open) feuille.close(); };
feuille.addEventListener('close', () => { if (feuille.open) return; const f = surFermeture; surFermeture = null; feuille.innerHTML = ''; f?.(); });
feuille.addEventListener('click', (e) => { if (e.target === feuille) fermeFeuille(); });

// ================= icônes et assiettes =================
const ic = (p, s = 22, f = 'none', w = 1.6) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="${f}" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const COEUR = '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 11.500 19 15 12 20Z"/>';
const ETOILE = '<path d="M12 4l2.500 5.200l5.500 .8l-4 4l1 5.700l-5 -2.700l-5 2.700l1 -5.700l-4 -4l5.500 -.8Z"/>';
const I = {
  x: ic('<path d="M6 6l12 12M18 6L6 18"/>', 20), plus: ic('<path d="M12 5v14M5 12h14"/>'), moins: ic('<path d="M5 12h14"/>'), retour: ic('<path d="M15 5l-7 7l7 7"/>'), ok: ic('<path d="M5 12.500l4.500 4.500L19 7.500"/>'), suite: ic('<path d="M9 5l7 7l-7 7"/>'), bas: ic('<path d="M6 9l6 6l6 -6"/>', 20),
  points: ic('<path d="M5 12h.01M12 12h.01M19 12h.01"/>', 24, 'none', 3), poignee: ic('<path d="M5 9h14M5 15h14"/>'), coeur: ic(COEUR), coeurPlein: ic(COEUR, 22, 'currentColor'), loupe: ic('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>'),
  menu: ic('<path d="M4 8h16M4 16h10"/>'), lecture: ic('<path d="M8 5.500v13l10.500 -6.500Z"/>', 20, 'currentColor'), film: ic('<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 11l6 -3.500v9l-6 -3.500"/>', 30), page: ic('<path d="M6 3h8l4 4v14h-12ZM14 3v4h4M9 12h6M9 16h6"/>', 20), photo: ic('<path d="M4 8h3l2 -3h6l2 3h3v11h-16Z"/><circle cx="12" cy="13" r="3.500"/>'),
};
const DESSIN = {
  poisson: '<path d="M18 2L33 -10C29 -2 29 6 33 14Z" fill="#B9676C"/><path d="M-28 2C-17 -15 9 -15 22 2C9 17 -17 17 -28 2Z" fill="#D98F8C"/><path d="M-12 -9C-7 -2 -7 6 -12 12M-1 -5c3 4 3 10 0 14M8 -4c2 3 2 8 0 11" fill="none" stroke="#FBE9E6" stroke-width="1.3" stroke-linecap="round"/><circle cx="-19" r="1.7" fill="#6B1F33"/><path d="M-20 -21c6 -5 13 -6 20 -4M-14 -24l-1 -5M-7 -26l1 -5M-10 -25l3 4" fill="none" stroke="#8C9A78" stroke-width="1.8" stroke-linecap="round"/>',
  poulet: '<path d="M12 12L21 21" stroke="#E3CDB6" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="20" r="3.600" fill="#E3CDB6"/><circle cx="20" cy="25" r="3.600" fill="#E3CDB6"/><path d="M-24 -6C-24 -21 -8 -27 4 -19C15 -11 12 2 15 10L10 15C2 12 -8 15 -16 9C-21 5 -24 0 -24 -6Z" fill="#C98A5E"/><path d="M-17 -7c1 -7 7 -11 13 -9" fill="none" stroke="#EBC3A0" stroke-width="2" stroke-linecap="round"/>',
  crevettes: '<path d="M-14 -14C6 -27 27 -9 18 9C13 19 2 21 -5 16" fill="none" stroke="#E2998B" stroke-width="12" stroke-linecap="round"/><path d="M2 -26l-1 12M17 -19l-7 9M26 -5l-12 3M21 12l-10 -6" stroke="#FBE9E6" stroke-width="1.4" stroke-linecap="round"/><path d="M-6 16l-15 -5l2 7l-5 6l17 -1Z" fill="#C46E66"/><circle cx="-14" cy="-15" r="1.600" fill="#6B1F33"/><path d="M-19 -13c-6 2 -9 6 -9 11" fill="none" stroke="#C46E66" stroke-width="1.3" stroke-linecap="round"/>',
  boeuf: '<path d="M-26 -3C-26 -20 -5 -25 10 -19C27 -12 29 7 17 15C6 21 -2 11 -10 15C-20 19 -27 9 -26 -3Z" fill="#EBD0C4"/><path d="M-21 -3C-21 -16 -4 -20 9 -14C21 -9 23 5 14 10C5 14 -3 6 -11 10C-18 13 -22 6 -21 -3Z" fill="#A34A50"/><circle cx="8" cy="-3" r="4.500" fill="#EBD0C4"/>',
  agneau: '<path d="M4 -6L24 -26" stroke="#E3CDB6" stroke-width="5.500" stroke-linecap="round"/><path d="M-24 8C-26 -8 -12 -18 2 -14C16 -10 20 4 12 14C4 24 -22 24 -24 8Z" fill="#EBD0C4"/><path d="M-18 8C-19 -4 -9 -11 1 -8C12 -5 14 5 8 11C2 18 -17 18 -18 8Z" fill="#B5605C"/>',
  legumes: '<path d="M-22 18C-16 4 -4 -8 6 -12C11 -8 12 -4 10 0C2 8 -10 16 -22 18Z" fill="#D08A4E"/><path d="M8 -9c2 -8 8 -13 14 -14M9 -7c6 -5 13 -6 18 -3M6 -11c-1 -7 2 -13 6 -17" fill="none" stroke="#7F8E68" stroke-width="3" stroke-linecap="round"/><path d="M-8 4l4 4M-1 -3l4 4" stroke="#F3D3B0" stroke-width="1.4" stroke-linecap="round"/><circle cx="15" cy="13" r="5" fill="#8C9A78"/><circle cx="5" cy="19" r="5" fill="#8C9A78"/><circle cx="17" cy="24" r="4" fill="#A3AF8F"/>',
  oeufs: '<path d="M-25 2C-28 -14 -12 -24 2 -21C10 -20 14 -14 22 -9C30 -3 24 14 14 18C2 24 -22 20 -25 2Z" fill="#F6EDE0" stroke="#E3CDB6"/><circle cx="-2" r="10" fill="#E0A448"/><path d="M-8 -3c1 -3 3 -4 5 -4" fill="none" stroke="#F7DDA6" stroke-width="2" stroke-linecap="round"/>',
  neutre: '<path d="M-12 -24v12a6 6 0 0 0 12 0v-12M-6 -24v48M14 24v-48c-7 4 -9 14 -8 24h8" fill="none" stroke="#B08C6C" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>',
};
const PLAT = { Poulet: ['poulet', '#E9D8C6'], Dinde: ['poulet', '#E9D8C6'], Bœuf: ['boeuf', '#641A2E'], Veau: ['boeuf', '#A9715F'], Agneau: ['agneau', '#7F3040'], Poisson: ['poisson', '#C9A98A'], Saumon: ['poisson', '#C9A98A'], Crevettes: ['crevettes', '#8A4050'], 'Autres fruits de mer': ['crevettes', '#A9715F'], Œufs: ['oeufs', '#DCC4A8'], 'Sans viande ni poisson': ['legumes', '#DCC4A8'] };
function assiette(r, t, bord) {
  const [d, c0] = (r?.genre === 'accompagnement' && ['legumes', '#C9B28A']) || PLAT[r?.proteine] || ['neutre', '#E3D0BB']; const c = bord || c0; const ph = r?.photoId;
  return `<span class="plat" style="--t:${t}px"><svg aria-hidden="true" viewBox="-60 -60 120 120"><circle r="48" fill="none" stroke="${c}" stroke-width="15.500" stroke-linecap="round" stroke-dasharray="0 13.710"/><circle r="48" fill="${c}"/><circle r="37" fill="#FFFCFA"/>${DESSIN[d]}</svg>${ph ? `<img alt="" data-photo="${esc(ph)}" data-grande="${t > 200 ? 1 : ''}" hidden>` : ''}</span>`;
}

// ================= photos =================
const urls = new Map();
async function urlPhoto(id, grande) {
  const k = id + (grande ? '+' : ''); if (urls.has(k)) return urls.get(k);
  const p = await DB.lit('photos', id); if (!p) return null;
  if (urls.has(k)) return urls.get(k);
  const u = URL.createObjectURL(new Blob([grande ? p.data : p.mini], { type: 'image/jpeg' })); urls.set(k, u); return u;
}
const oublie = (id) => ['', '+'].forEach((s) => { if (urls.has(id + s)) { URL.revokeObjectURL(urls.get(id + s)); urls.delete(id + s); } });
function photos(racine) {
  for (const i of $$('img[data-photo]', racine)) urlPhoto(i.dataset.photo, i.dataset.grande).then((u) => { if (u) { i.src = u; i.hidden = false; } }).catch(() => {});
}
async function reduit(source, cote, q) {
  const f = Math.min(1, cote / Math.max(source.naturalWidth, source.naturalHeight)); const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(source.naturalWidth * f)); c.height = Math.max(1, Math.round(source.naturalHeight * f));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(source, 0, 0, c.width, c.height);
  const b = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', q); }); c.width = c.height = 0;
  if (!b) throw new Error('Image illisible'); return b.arrayBuffer();
}
async function preparePhoto(blob) {
  const u = URL.createObjectURL(blob);
  try {
    const i = new Image(); i.src = u; await i.decode();
    return { id: M.uid(), data: await reduit(i, 1600, 0.84), mini: await reduit(i, 440, 0.8) };
  } catch { throw new NonEnregistre("Cette image n'a pas pu être lue. Essayez-en une autre."); } finally { URL.revokeObjectURL(u); }
}
function choisitFichier(accept, plusieurs = false) {
  occupe = false; // le sélecteur d'iOS ne signale pas toujours une annulation
  return new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = plusieurs; i.style.display = 'none'; i.onchange = () => { occupe = true; ok(plusieurs ? [...i.files] : i.files[0] || null); i.remove(); }; i.oncancel = () => { ok(null); i.remove(); }; document.body.append(i); i.click(); });
}

// ================= vidéos =================
// Rangées à part, en morceaux de 4 Mo : elles n'alourdissent ni l'ouverture ni les recettes.
const PART = 4 * 1048576; const VIDEO_MAX = 150 * 1048576; const enCours = new Set();
const cleV = (id, i) => id + ':' + String(i).padStart(5, '0');
const mo = (n) => M.fmtNombre(Math.max(0.1, Math.round(n / 104857.6) / 10)) + ' Mo';
const toutesVideos = () => { const m = new Map(); for (const r of S.recipes.values()) for (const v of M.videosDe(r)) m.set(v.videoId, v); return [...m.values()]; };
const poidsVideos = () => toutesVideos().reduce((t, v) => t + v.taille, 0);
async function litVideo(v) {
  const n = Math.ceil(v.taille / PART); const l = [];
  for (let i = 0; i < n; i++) { const p = await DB.lit('videos', cleV(v.videoId, i)); if (!p) return null; l.push(p.data); }
  const b = new Blob(l, { type: v.mime }); return n && b.size === v.taille ? b : null;
}
async function ecritVideo(id, b, suivi = () => {}) {
  enCours.add(id); const n = Math.ceil(b.size / PART);
  try {
    for (let i = 0; i < n; i++) { const data = await b.slice(i * PART, (i + 1) * PART).arrayBuffer(); await DB.ecrit([{ t: 'videos', met: { id: cleV(id, i), data } }]); suivi(Math.round((i + 1) / n * 100)); }
    let t = 0; for (let i = 0; i < n; i++) t += (await DB.lit('videos', cleV(id, i)))?.data.byteLength || 0;
    if (t !== b.size) throw new Error('taille');
  } catch (e) {
    console.error(e); enCours.delete(id); await nettoieVideos().catch(() => {});
    throw new NonEnregistre(e?.name === 'QuotaExceededError' ? "La vidéo n'a pas été ajoutée : l'iPhone manque de place." : "La vidéo n'a pas été enregistrée correctement. Rien n'a changé, réessayez.");
  }
}
// Efface seulement les morceaux de vidéo qu'aucune recette n'utilise.
async function nettoieVideos() {
  const utiles = new Set(toutesVideos().map((v) => v.videoId)); const l = (await DB.litCles('videos')).filter((k) => { const id = k.split(':')[0]; return !utiles.has(id) && !enCours.has(id); });
  if (l.length) await DB.ecrit(l.map((k) => ({ t: 'videos', ote: k })));
}
// Lit la durée et fabrique une vignette. Sans réponse de l'iPhone, la vidéo est gardée sans vignette.
function examineVideo(f) {
  return new Promise((ok) => {
    const u = URL.createObjectURL(f); const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; let fini = false; let duree = 0;
    const fin = (x) => { if (fini) return; fini = true; clearTimeout(t); v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); ok({ duree, vignette: null, ...x }); };
    const t = setTimeout(() => fin({}), 8000); v.onerror = () => fin({ illisible: true });
    v.onloadedmetadata = () => { duree = Number.isFinite(v.duration) ? v.duration : 0; };
    v.onloadeddata = () => { v.onseeked = async () => { try { const f2 = Math.min(1, 440 / Math.max(v.videoWidth, v.videoHeight)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(v.videoWidth * f2)); c.height = Math.max(1, Math.round(v.videoHeight * f2)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); const b = await new Promise((r) => { c.toBlob(r, 'image/jpeg', 0.8); }); const a = b && await b.arrayBuffer(); fin({ vignette: a ? { id: M.uid(), data: a, mini: a } : null }); } catch { fin({}); } }; v.currentTime = Math.min(1, (duree || 1) / 3); };
    v.src = u; v.load(); v.play().then(() => v.pause()).catch(() => {});
  });
}
const fmtTemps = (s) => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// Images à effacer quand des contenus quittent une recette, sauf si une autre recette s'en sert.
const otePhotos = (ids, sauf) => { const u = new Set([...S.recipes.values()].filter((r) => r.id !== sauf).flatMap(M.photosDe)); return ids.filter((id) => id && !u.has(id)).map((id) => ({ t: 'photos', ote: id })); };

// ================= navigation =================
history.scrollRestoration = 'manual';
const va = (h, remplace = false) => {
  if (location.hash === '#/' + h) { affiche(false); return; }
  avance = true; if (remplace) { profondeur--; location.replace('#/' + h); } else location.hash = '#/' + h;
};
let avance = false; let courante = null; let profondeur = 0; const defil = new Map(); const dernier = { selection: 'selection' };
const retour = (defaut) => { if (profondeur > 0) history.back(); else va(defaut, true); };
const NAV = [['accueil', 'Accueil', '<path d="M4 11l8 -7l8 7v9h-5v-6h-6v6h-5Z"/>'], ['recettes', 'Recettes', '<path d="M12 6c-2 -1.600 -5 -2 -8 -2v14c3 0 6 .4 8 2c2 -1.600 5 -2 8 -2v-14c-3 0 -6 .4 -8 2v14"/>'], ['selection', 'Sélections', '<path d="M3 17h18M5 17a7 7 0 0 1 14 0M12 10v-2M4 20h16"/>'], ['courses', 'Courses', '<path d="M3 10h18l-2 10h-14ZM8 10l3 -6M16 10l-3 -6M9.500 14v3M14.500 14v3"/>'], ['historique', 'Historique', '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>']];
const ONGLET = { accueil: 'accueil', menu: 'accueil', garde: 'accueil', sauvegarde: 'accueil', reglages: 'accueil', archives: 'accueil', stats: 'historique', recettes: 'recettes', fiche: 'recettes', semaines: 'recettes', importer: 'recettes', accompagnements: 'recettes', selection: 'selection', courses: 'courses', historique: 'historique' };
const route = () => { const [n, ...a] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); return { n: VUES[n] ? n : 'accueil', a }; };

function affiche(garde = true) {
  const { n, a } = route(); const y = garde ? scrollY : 0;
  const { html, nav = true } = VUES[n](...a) || {};
  vue.innerHTML = html; vue.classList.toggle('sansnav', !nav); $('#nav').hidden = !nav;
  $('#nav').innerHTML = NAV.map(([h, t, p]) => `<a href="#/${h}" ${ONGLET[n] === h ? 'aria-current="page"' : ''}>${ic(p, 25, 'none', 1.5)}${t}</a>`).join('');
  barre(n); bandeau(n); photos(vue);
  scrollTo(0, y);
}
addEventListener('hashchange', (e) => {
  const cle = new URL(e.oldURL).hash; defil.set(cle, courante?.y ?? 0);
  profondeur = Math.max(0, profondeur + (avance ? 1 : -1));
  T = null; fermeFeuille(); if (question.open) question.close(); if (E && E.modifie) E.repris = true; else E = null; // rien de saisi : on relira la recette enregistrée
  const y = avance ? 0 : (defil.get(location.hash) || 0); avance = false;
  try { affiche(false); } catch (x) { echec(x); }
  scrollTo(0, y); courante = { y }; vue.focus({ preventScroll: true }); veille();
});
addEventListener('scroll', () => { courante = { y: scrollY }; }, { passive: true });

let astuceGlisse = true; // fixée à l'ouverture, pour que la page ne bouge pas au premier geste
let T = null; // tri de la liste de courses en cours : { id, pris }
const barreTri = () => `<div class="barretri"><button class="b" data-a="triGroupe" ${T.pris.size > 1 ? '' : 'disabled'}>Regrouper</button><button class="b" data-a="triRange" ${T.pris.size ? '' : 'disabled'}>Ranger</button><button class="b danger" data-a="triOte" ${T.pris.size ? '' : 'disabled'}>Supprimer${T.pris.size ? ' (' + T.pris.size + ')' : ''}</button></div>`;
function barre(n) {
  const b = $('#barre'); const s = selection(false); b.innerHTML = ''; if (n === 'courses' && T) { b.innerHTML = barreTri(); return; }
  if ((n === 'recettes' || n === 'semaines') && s?.items.length) b.innerHTML = `<a class="b p" href="#/selection">${pl(s.items.length, 'repas choisi', 'repas choisis')}, voir ma sélection</a>`;
}
const installee = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let attenteMaj = null;
function bandeau(n) {
  const b = $('#bandeau'); let h = '';
  if (attenteMaj) h = `<p class="fort">Une nouvelle version est prête.</p><p class="petit">Vos recettes et vos photos ne changent pas.</p><button class="b p" data-a="maj" style="margin-top:10px">Mettre à jour</button>`;
  else if (iphone && !installee && !meta('installVu')) h = `<p class="fort">Installez l'application avant de saisir vos recettes</p><p class="petit">Dans Safari, touchez Partager, puis « Sur l'écran d'accueil ». Ouvrez-la ensuite par son icône : ce que vous saisissez ici, dans Safari, n'y serait pas repris.</p><button class="souligne" style="color:var(--action)" data-a="installVu">J'ai compris, masquer</button>`;
  b.hidden = !h || n === 'cuisine' || n === 'editer'; b.innerHTML = b.hidden ? '' : h;
}

// ================= morceaux communs =================
const tete = (t, sous = '', plus = '', dos = null) => `<header class="tete">${dos ? `<button class="r sombre retour" data-a="retour" data-v="${dos}" aria-label="Retour">${I.retour}</button>` : ''}<h1>${esc(t)}</h1>${sous ? `<p>${esc(sous)}</p>` : ''}${plus}</header>`;
const etoiles = (n, act) => `<div class="etoiles" role="group" aria-label="Note sur 5">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-a="${act}" data-v="${i}" aria-label="${pl(i, 'étoile')}" aria-pressed="${i <= (n || 0)}">${ic(ETOILE, 30, i <= (n || 0) ? 'currentColor' : 'none', 1.4)}</button>`).join('')}</div>`;
const puce = (t, on, act, v = t) => `<button type="button" class="puce" aria-pressed="${!!on}" data-a="${act}" data-v="${esc(v)}">${esc(t)}</button>`;
const options = (l, v, vide) => (vide != null ? `<option value="">${esc(vide)}</option>` : '') + (v && !l.includes(v) ? [...l, v] : l).map((x) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(x || 'sans unité')}</option>`).join('');
const pas = (txt, moins, plus, d = '') => `<span class="pas"><button type="button" class="r" data-a="${moins}" ${d} aria-label="Moins">${I.moins}</button><b aria-live="polite">${esc(txt)}</b><button type="button" class="r" data-a="${plus}" ${d} aria-label="Plus">${I.plus}</button></span>`;
const pers = (n) => pl(n, 'personne');
const vide = (titre, texte, bouton = '') => `<div class="vide">${assiette(null, 130)}<h2>${esc(titre)}</h2><p>${esc(texte)}</p>${bouton}</div>`;
const jourLong = (iso, an = true) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(an && iso.slice(0, 4) !== M.isoJour().slice(0, 4) ? { year: 'numeric' } : {}) });
const jourRel = (iso) => { const j = M.joursDepuis(iso); return j === 0 ? "Aujourd'hui" : j === 1 ? 'Hier' : j < 0 ? jourLong(iso) : j < 14 ? `Il y a ${j} jours` : jourLong(iso); };
const semainesDe = (id) => [...S.weeks.values()].filter((w) => w.slots.includes(id)).map((w) => w.id).sort();
const proposables = () => recettes().filter((r) => !M.contientExclu(r, reglage('exclus')));

// La sélection en cours est enregistrée à chaque geste.
function selection(cree = true) {
  const s = S.selections.get(meta('selectionActive')); if (s || !cree) return s || null;
  const d = new Date(); return { id: M.uid(), nom: 'Repas du ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), items: [], creeLe: Date.now(), modifieLe: Date.now() };
}
const metSelection = (s, plus = []) => enregistre([{ t: 'selections', met: { ...s, modifieLe: Date.now() } }, { t: 'meta', met: { id: 'selectionActive', v: s.id } }, ...plus]);
const ajouteSelection = (rs) => { const s = selection(); return metSelection({ ...s, items: [...s.items, ...rs.map((r) => ({ uid: M.uid(), recipeId: r.id, portions: r.portions }))] }); };
const nbChoisi = (id) => selection(false)?.items.filter((i) => i.recipeId === id).length || 0;

// ================= écrans =================
const F = { q: '', proteines: [], accompagnements: [], cuissons: [], durees: [], statuts: [] };
const ctx = () => ({ stats, auj: M.isoJour(), rapide: reglage('rapide'), delai: reglage('delai') });
const nbFiltres = () => ['proteines', 'accompagnements', 'cuissons', 'durees', 'statuts'].reduce((t, k) => t + F[k].length, 0);
const trouve = () => { const c = ctx(); return recettes().filter((r) => M.correspond(r, F.q) && M.passeFiltres(r, F, c)); };
// Une saisie en cours ne doit jamais effacer ce qui a été enregistré ailleurs entre-temps (étapes, ingrédients, semaines…).
const CHAMPS = ['nom', 'description', 'portions', 'prep', 'cuisson', 'difficulte', 'categorie', 'proteine', 'accompagnements', 'legumes', 'cuissons', 'ingredients', 'etapes', 'notes'];
const champsDe = (r) => Object.fromEntries(CHAMPS.map((k) => [k, structuredClone(r[k])]));
const enCases = (l) => l.map((i) => ({ ...i, q: i.q == null ? '' : M.fmtNombre(i.q) }));
function recale(e, r) {
  if (e.orig) for (const k of CHAMPS) if (JSON.stringify(r[k]) !== JSON.stringify(e.orig[k])) { e.r[k] = k === 'ingredients' ? enCases(r[k]) : structuredClone(r[k]); if (k === 'etapes') delete e.r.etapesTexte; e.orig[k] = structuredClone(r[k]); }
  const s = semainesDe(r.id); if (e.origSem && JSON.stringify(s) !== JSON.stringify(e.origSem)) { e.semaines = s; e.origSem = [...s]; }
}
let E = null; // brouillon de la recette en cours de saisie
let portionsVues = {};

const VUES = {
  accueil() {
    const rs = recettes(); const p = reglage('prenom'); const n = rs.length;
    const red = M.aRedecouvrir(rs, stats, reglage('delai')); const r0 = red[0]; const fav = rs.filter((r) => r.favori); const jamais = rs.filter((r) => !stats.has(r.id));
    const dern = [...S.history.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.creeLe - a.creeLe)).slice(0, 3); const l = listeActive();
    const modif = meta('modifieLe', 0); const sauv = meta('derniereSauvegarde', 0); const rappel = n >= 3 && modif > sauv && Date.now() - Math.max(sauv, meta('rappelVu', 0)) > 7 * 864e5;
    return { html: `<header class="tete ligne" style="align-items:flex-start;padding-bottom:12px"><div><h1 style="font-size:38px">Bonjour${p ? ' ' + esc(p) : ''}</h1><p>${n ? pl(n, 'recette') + ' dans votre carnet' : 'Votre carnet est encore vide'}</p></div><a class="r sombre" href="#/menu" aria-label="Menu : garde-manger, statistiques, sauvegarde, réglages" style="width:48px;height:48px">${I.menu}</a></header>
${n ? `<section class="redec">${r0 ? assiette(r0, 300, '#FFFCFA') : ''}<div class="txt ${r0 ? '' : 'large'}"><h2>À redécouvrir</h2>${r0 ? `<p class="nomplat" style="margin-top:16px;font-size:19px;line-height:1.25;font-weight:600">${esc(r0.nom)}</p><p style="margin-top:6px;color:#EBD9CB">Pas préparé depuis ${M.joursDepuis(stats.get(r0.id).derniere)} jours</p><a class="b clair" href="#/fiche/${r0.id}">Voir la recette</a>` : `<p style="margin-top:14px;color:#EBD9CB">Les plats que vous n'avez pas cuisinés depuis ${reglage('delai')} jours apparaîtront ici.</p>`}<button class="souligne" style="margin-top:8px" data-a="delai">Délai réglé sur ${reglage('delai')} jours</button></div></section>
${red.length > 1 ? `<div class="defile" style="padding-top:20px">${red.slice(1, 9).map(vignette).join('')}</div>` : ''}` : `<section class="redec" style="min-height:0"><p style="color:#EBD9CB">Ajoutez vos premiers plats : collez vos titres d'un coup, ou créez une recette à la fois.</p></section>`}
<section class="pad duo" style="padding-top:24px">${n ? `<a class="b p" href="#/recettes">${selection(false)?.items.length ? 'Compléter ma sélection' : 'Créer une sélection'}</a><button class="b c" data-a="inspire">Inspire-moi</button>` : `<a class="b p" href="#/importer">Importer mes recettes</a><a class="b c" href="#/editer/nouvelle">Créer une recette</a>`}</section>
${rappel ? `<section class="pad" style="padding-top:20px"><div class="carte"><p class="fort">${sauv ? 'Dernière sauvegarde : ' + jourRel(M.isoJour(new Date(sauv))).toLowerCase() : "Votre carnet n'a pas encore de sauvegarde"}</p><p class="petit" style="margin:4px 0 14px">Une copie dans Fichiers vous protège si l'iPhone est perdu ou l'icône supprimée.</p><div class="duo"><a class="b p" href="#/sauvegarde">Sauvegarder</a><button class="b nu" data-a="plusTard">Plus tard</button></div></div></section>` : ''}
${n ? `<section style="padding-top:32px"><div class="ligne pad"><h2>Vos favoris</h2>${fav.length ? `<button class="lien" data-a="voirFiltre" data-v="Favoris">${fav.length > 1 ? 'Les ' + fav.length : 'Voir'}</button>` : ''}</div>${fav.length ? `<div class="defile">${fav.slice(0, 12).map(vignette).join('')}</div>` : `<p class="pad doux" style="padding-top:6px">Touchez le cœur d'une recette pour la retrouver ici.</p>`}</section>` : ''}
${jamais.length ? `<section class="sec"><button class="carte ligne" data-a="voirFiltre" data-v="Jamais préparés"><span><span class="t" style="font-size:25px;display:block">Jamais testées</span><span style="color:#5E3F40">${jamais.length > 1 ? jamais.length + ' recettes attendent leur première fois' : 'Une recette attend sa première fois'}</span></span>${I.suite}</button></section>` : ''}
${dern.length ? `<section class="sec"><div class="ligne"><h2>Préparées récemment</h2><a class="lien" href="#/historique">Historique</a></div><ul>${dern.map((h) => `<li><a class="rang" ${S.recipes.has(h.recipeId) ? `href="#/fiche/${h.recipeId}"` : ''}><span class="g nomplat" style="font-weight:500">${esc(nomH(h))}</span><span class="doux">${jourRel(h.date)}</span></a></li>`).join('')}</ul></section>` : ''}
${l ? `<section class="sec"><a class="carte b2" href="#/courses/${l.id}"><span class="ligne" style="margin-bottom:12px"><span class="t" style="font-size:25px">Liste de courses</span><span class="doux">${avancement(l).t}</span></span><span class="jauge"><i style="width:${avancement(l).p}%"></i></span></a></section>` : ''}` };
  },

  recettes() {
    const n = recettes().length;
    return { html: `<header class="tete"><div class="ligne"><h1>Recettes</h1><a class="r sombre" href="#/editer/nouvelle" aria-label="Créer une recette">${I.plus}</a></div><label class="rech">${I.loupe}<input type="search" id="q" data-i="cherche" value="${esc(F.q)}" aria-label="Rechercher une recette" placeholder="Plat, ingrédient, légume" autocomplete="off" enterkeyhint="search"></label></header>
${n ? `<div class="puces pad" style="padding-top:18px">${puce('Toutes', !nbFiltres(), 'sansFiltre')}${['Poulet', 'Bœuf', 'Poisson', 'Crevettes', 'Agneau'].map((x) => puce(x, F.proteines.includes(x), 'filtre', 'proteines|' + x)).join('')}<button class="puce trait" data-a="filtres">${nbFiltres() ? 'Filtres (' + nbFiltres() + ')' : 'Plus de filtres'}</button></div><div id="resultats">${resultats()}</div>` : vide('Aucune recette', 'Collez la liste de vos 56 titres, ou créez vos recettes une par une.', '<a class="b p" href="#/importer">Importer mes recettes</a>')}` };
  },

  semaines(n = '1') {
    const w = S.weeks.get(Number(n)) || S.weeks.get(1); const manque = Math.max(0, 14 - w.slots.length);
    return { html: `${tete('Mes semaines', 'Des banques de 14 recettes, sans jours imposés', '', 'recettes')}<div class="pad" style="padding-top:18px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px">${[1, 2, 3, 4].map((i) => `<button class="puce" style="height:64px;border-radius:14px;padding:0;font-size:13px" aria-pressed="${i === w.id}" aria-label="Semaine ${i}" data-a="semaine" data-v="${i}">Semaine<span class="t" style="display:block;font-size:25px;line-height:1">${i}</span></button>`).join('')}</div>
<p class="pad doux" style="padding-top:16px">${pl(w.slots.length, 'recette')} sur 14 emplacements</p>
<ol class="sortable" data-semaine="${w.id}" style="padding:4px 14px 0 24px">${w.slots.map((id, i) => { const r = S.recipes.get(id); const c = nbChoisi(id); return r ? `<li data-i="${i}"><div class="rang" style="gap:10px">${assiette(r, 56)}<a class="g nomplat" style="color:inherit;font-weight:500" href="#/fiche/${id}">${esc(r.nom)}${r.archive ? '<span class="doux petit">Archivée</span>' : ''}</a>${r.archive ? '' : `<button class="r ${c ? 'choisi' : 'fond'}" data-a="choisir" data-id="${id}" aria-label="${c ? 'Dans ma sélection' : 'Ajouter à ma sélection'}">${c || I.plus}</button>`}<button class="r" data-a="slot" data-s="${w.id}" data-v="${i}" aria-label="Remplacer, déplacer ou retirer" style="margin-inline:-8px">${I.points}</button><span class="r poignee" aria-hidden="true">${I.poignee}</span></div></li>` : ''; }).join('')}</ol>
<div class="pad" style="padding-top:20px"><button class="b" data-a="ajouteSemaine" data-v="${w.id}">${I.plus}Ajouter une recette</button>${manque && w.slots.length ? `<p class="doux petit centre" style="margin-top:10px">${manque > 1 ? 'Encore ' + manque + ' emplacements libres' : 'Encore un emplacement libre'}</p>` : ''}</div>` };
  },

  fiche(id) {
    const r = S.recipes.get(id); if (!r) return { html: tete('Recette introuvable', '', '', 'recettes') + vide('Cette recette n’existe plus', 'Elle a été supprimée du catalogue.') };
    const s = stats.get(id); const p = portionsVues[id] || r.portions; const f = M.facteur(p, r.portions); const sem = semainesDe(id); const c = nbChoisi(id); const acc = M.estAccompagnement(r); const avec = acc ? platsAvec(id) : [];
    const faits = [['Préparation', M.fmtDuree(r.prep)], ['Cuisson', M.fmtDuree(r.cuisson)], ['Total', M.fmtDuree(M.duree(r))], ['Difficulté', r.difficulte]].filter((x) => x[1]);
    const infos = [['Catégorie', r.categorie], ['Protéine', r.proteine], ['Accompagnement', r.accompagnements.join(', ')], ['Légumes', r.legumes.join(', ')], ['Mode de cuisson', r.cuissons.join(', ')], ['Dans', sem.map((x) => 'Semaine ' + x).join(', ')]].filter((x) => x[1]);
    const com = [...S.history.values()].filter((h) => h.recipeId === id && (h.commentaire || h.note)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);
    return { html: `<div class="fiche-haut"><div class="ligne"><button class="r sombre" data-a="retour" data-v="${acc ? 'accompagnements' : 'recettes'}" aria-label="Retour">${I.retour}</button><span style="display:flex;gap:8px"><button class="r sombre" ${acc ? 'hidden' : ''} data-a="favori" data-id="${id}" aria-label="Favori" aria-pressed="${r.favori}">${r.favori ? I.coeurPlein : I.coeur}</button><button class="r sombre" data-a="menuFiche" data-id="${id}" aria-label="Modifier, photo, dupliquer, archiver ou supprimer">${I.points}</button></span></div><button data-a="photo" data-id="${id}" aria-label="${r.photoId ? 'Changer la photo' : 'Ajouter une photo'}">${assiette(r, 300, '#F3E6D8')}</button></div>
<div class="pad centre" style="padding-top:18px"><h1 class="nomplat" style="font-size:32px;color:var(--action)">${esc(r.nom)}</h1><p class="doux" style="margin-top:10px">${acc ? 'Accompagnement' : s ? `Préparé ${s.n} fois, la dernière ${M.joursDepuis(s.derniere) < 2 ? jourRel(s.derniere).toLowerCase() : 'le ' + jourLong(s.derniere)}` : 'Jamais préparé'}</p>${r.archive ? '<p class="fort" style="margin-top:8px">Recette archivée</p>' : ''}${r.famille ? '<p class="fort" style="margin-top:8px;color:var(--action)">Préféré de la famille</p>' : ''}${r.photoId ? '' : `<button class="lien" data-a="photo" data-id="${id}" style="gap:8px">${I.photo}Ajouter une photo</button>`}${r.description ? `<p style="margin-top:12px;white-space:pre-line">${esc(r.description)}</p>` : ''}</div>
${faits.length ? `<dl class="faits" style="grid-template-columns:repeat(${faits.length},minmax(0,1fr))">${faits.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}
<div class="pad pile" style="padding-top:24px">${M.vraiesEtapes(r.etapes).length ? `<a class="b p" href="#/cuisine/${id}">Commencer à cuisiner</a>` : ''}<div class="duo" ${acc && !r.archive ? 'hidden' : ''}><button class="b" ${acc ? 'hidden' : ''} data-a="prepare" data-id="${id}">Je l’ai préparée</button>${r.archive ? `<button class="b" data-a="desarchive" data-id="${id}">Désarchiver</button>` : `<button class="b" data-a="choisir" data-id="${id}">${c ? 'Choisie' + (c > 1 ? ' ' + c + ' fois' : '') : 'Sélectionner'}</button>`}</div></div>
<section class="sec"><div class="ligne" style="flex-wrap:wrap"><h2>Ingrédients</h2>${M.vraisIngredients(r.ingredients).length ? pas(pers(p), 'portMoins', 'portPlus', `data-id="${id}"`) : ''}</div>${M.vraisIngredients(r.ingredients).length ? `<ul style="margin-top:8px">${M.partiesIngredients(r.ingredients).map((p2) => (p2.titre ? `<li class="partie"><h3>${esc(p2.titre)}</h3></li>` : '') + p2.l.map(({ x: i }) => `<li class="rang" style="min-height:50px"><span class="g nomplat">${esc(i.nom)}</span><span class="fort">${esc(M.fmtQ(i.q == null ? null : i.q * f, i.u))}</span></li>`).join('')).join('')}</ul>${p !== r.portions ? `<p class="doux petit" style="margin-top:10px">Recette prévue pour ${pers(r.portions)}, quantités recalculées.</p>` : ''}<button class="b" style="margin-top:16px" data-a="ingredients" data-id="${id}">Modifier les ingrédients</button>` : `<p class="doux" style="margin:8px 0 14px">Collez toute la liste d'un coup, un ingrédient par ligne.</p><button class="b" data-a="ingredients" data-id="${id}">Ajouter les ingrédients</button>`}</section>
${acc ? (avec.length ? `<section class="sec"><h2>Servi avec</h2><ul style="margin-top:4px">${avec.map((x) => `<li><a class="rang" href="#/fiche/${x.id}">${assiette(x, 48)}<span class="g nomplat" style="font-weight:500">${esc(x.nom)}</span>${I.suite}</a></li>`).join('')}</ul></section>` : '') : blocGarnitures(r)}
${r.etapes.length ? `<section class="sec"><div class="ligne"><h2>Préparation</h2><button class="lien" data-a="etapes" data-id="${id}">Modifier</button></div>${M.partiesEtapes(r.etapes).map((p2) => (p2.titre ? `<h3 class="partie">${esc(p2.titre)}</h3>` : '') + `<ol>${p2.l.map(({ e, n }) => `<li class="etape"><span class="t">${n + 1}</span><p class="nomplat">${esc(e)}</p></li>`).join('')}</ol>`).join('')}</section>` : `<section class="sec"><h2>Préparation</h2><p class="doux" style="margin:8px 0 14px">Collez toute la recette d'un coup, une étape par ligne.</p><button class="b" data-a="etapes" data-id="${id}">Ajouter les étapes</button></section>`}
${blocMedias(r)}
${acc && r.notes ? `<section class="sec"><h2>Mes notes</h2><p style="white-space:pre-line;margin-top:6px">${esc(r.notes)}</p></section>` : ''}<section class="sec" ${acc ? 'hidden' : ''}><h2>Ma note</h2>${etoiles(r.note, 'noteFiche').replaceAll('data-a="noteFiche"', `data-a="noteFiche" data-id="${id}"`)}<label class="coche" style="border:0"><input type="checkbox" data-c="famille" data-id="${id}" ${r.famille ? 'checked' : ''}>Préféré de la famille</label>${r.notes ? `<p style="white-space:pre-line;margin-top:6px">${esc(r.notes)}</p>` : ''}</section>
${com.length ? `<section class="sec"><h2>Mes dégustations</h2><ul>${com.map((h) => `<li class="rang"><span class="g"><span>${esc(h.commentaire || 'Sans commentaire')}</span><span class="doux petit">${jourLong(h.date)}</span></span>${h.note ? `<b>${h.note}/5</b>` : ''}</li>`).join('')}</ul></section>` : ''}
${infos.length ? `<section class="sec"><h2>À propos</h2><dl style="margin-top:6px">${infos.map(([a, b]) => `<div class="rang" style="min-height:48px"><dt class="doux">${a}</dt><dd class="g" style="text-align:right;font-weight:500">${esc(b)}</dd></div>`).join('')}</dl></section>` : ''}` };
  },

  editer(id) {
    const neuf = id === 'nouvelle' || id === 'accompagnement'; const r = neuf ? null : S.recipes.get(id); if (!neuf && !r) return VUES.recettes();
    const br = meta('brouillon');
    if (!E || E.cle !== id) {
      if (br && br.cle === id) E = { ...structuredClone(br), repris: true, modifie: true };
      else { const b = r ? structuredClone(r) : M.normRecette({ nom: '', portions: reglage('portions'), genre: id === 'accompagnement' ? 'accompagnement' : 'plat' }); E = { cle: id, r: { ...b, ingredients: b.ingredients.map((i) => ({ ...i, q: i.q == null ? '' : M.fmtNombre(i.q) })) }, semaines: r ? semainesDe(id) : [], orig: r ? champsDe(r) : null, origSem: r ? semainesDe(id) : null }; }
    }
    if (r) recale(E, r);
    const acc = M.estAccompagnement(E.r); const d = E.r; const tI = M.titresIngredients(d.ingredients); const ch = (t, k, x = '') => `<label class="ch"><span>${t}</span><input data-e="${k}" value="${esc(d[k] ?? '')}" ${x}></label>`; const g = (t, k, l) => `<fieldset style="border:0;padding:0;margin:18px 0 0"><legend class="leg">${t}</legend><div class="puces">${[...new Set([...l, ...d[k]])].map((x) => puce(x, d[k].includes(x), 'ePuce', k + '|' + x)).join('')}</div></fieldset>`;
    const cats = [...new Set([...recettes().map((x) => x.categorie).filter(Boolean), 'Plat en sauce', 'Plat mijoté', 'Gratin', 'Grillade', 'Soupe', 'Salade', 'Plat complet'])];
    return { nav: false, html: `${tete(acc ? (r ? 'Modifier l’accompagnement' : 'Nouvel accompagnement') : r ? 'Modifier la recette' : 'Nouvelle recette', '', '', 'annule')}<form class="pad" data-form="recette" novalidate autocomplete="off">
${E.repris ? `<div class="carte" style="margin-top:20px"><p class="fort">Votre saisie en cours a été retrouvée</p><button type="button" class="souligne" style="color:var(--action)" data-a="jeteBrouillon">${r ? 'Revenir à la recette enregistrée' : 'Repartir de zéro'}</button></div>` : ''}
<label class="ch"><span>${acc ? 'Nom de l’accompagnement' : 'Nom du plat'}</span><textarea data-e="nom" rows="1" style="min-height:52px;font-weight:600" required>${esc(d.nom)}</textarea></label><p class="erreur" id="errNom" hidden>Donnez un nom au plat pour l'enregistrer.</p>
<label class="ch"><span>Description (facultatif)</span><textarea data-e="description">${esc(d.description)}</textarea></label>
<div class="duo">${ch('Portions', 'portions', 'inputmode="numeric" pattern="[0-9]*"')}<label class="ch"><span>Difficulté</span><select data-e="difficulte">${options(M.DIFFICULTES, d.difficulte, 'Non précisée')}</select></label>${ch('Préparation (min)', 'prep', 'inputmode="numeric" pattern="[0-9]*"')}${ch('Cuisson (min)', 'cuisson', 'inputmode="numeric" pattern="[0-9]*"')}</div>
<section style="padding-top:32px"><h2>Ingrédients</h2><p class="doux petit" style="margin-top:4px">Quantités pour le nombre de portions indiqué plus haut.</p>${d.ingredients.map((i, n) => tI[n] ? `<div class="ligne" style="padding:20px 0 4px;gap:8px"><input class="fort" aria-label="Nom de la partie" data-titre="${n}" value="${esc(tI[n])}"><button type="button" class="r" data-a="oteIng" data-v="${n}" aria-label="Retirer le titre ${esc(tI[n])}">${I.x}</button></div>` : `<div class="ingr"><input aria-label="Quantité" inputmode="decimal" placeholder="Qté" data-ing="${n}|q" value="${esc(i.q)}"><select aria-label="Unité" data-ing="${n}|u">${options(M.UNITES, i.u)}</select><button type="button" class="r" data-a="oteIng" data-v="${n}" aria-label="Retirer ${esc(i.nom || 'cet ingrédient')}">${I.x}</button><input class="nom" aria-label="Ingrédient" placeholder="Ingrédient" data-ing="${n}|nom" value="${esc(i.nom)}"><span></span><select class="ray" aria-label="Rayon" data-ing="${n}|rayon">${options(M.RAYONS, i.rayon)}</select></div>`).join('')}<div class="duo" style="margin-top:14px"><button type="button" class="b" data-a="ajIng">${I.plus}Un ingrédient</button><button type="button" class="b" data-a="collerIng">Coller une liste</button></div><button type="button" class="b nu" data-a="ajPartie">${I.plus}Une partie (salade, sauce…)</button></section>
<section style="padding-top:32px"><h2>Étapes</h2><p class="doux petit" style="margin:4px 0 12px">Collez ou écrivez toute la recette ici, une étape par ligne. Les numéros s'ajoutent tout seuls.</p>${puceParties('#eEtapes', d.ingredients)}<textarea id="eEtapes" data-e="etapesTexte" aria-label="Étapes de la recette" style="min-height:260px">${esc(d.etapesTexte ?? M.texteEtapes(d.etapes))}</textarea><p class="doux petit" id="nbEtapes" aria-live="polite" style="margin-top:6px">${nbEtapes(d.etapesTexte ?? M.texteEtapes(d.etapes))}</p></section>
<section style="padding-top:32px"><h2>${acc ? 'En plus' : 'Pour la retrouver'}</h2><div ${acc ? 'hidden' : ''}><label class="ch"><span>Protéine</span><select data-e="proteine">${options(M.PROTEINES, d.proteine, 'Non précisée')}</select></label>${g('Accompagnement', 'accompagnements', M.ACCOMPAGNEMENTS)}${g('Mode de cuisson', 'cuissons', M.CUISSONS)}<label class="ch"><span>Légumes, séparés par des virgules</span><input data-e="legumes" value="${esc(Array.isArray(d.legumes) ? d.legumes.join(', ') : d.legumes)}"></label><label class="ch"><span>Catégorie</span><input data-e="categorie" list="cats" value="${esc(d.categorie)}"><datalist id="cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label></div>
<fieldset ${acc ? 'hidden' : ''} style="border:0;padding:0;margin:18px 0 0"><legend class="leg">Mes semaines</legend><div class="puces">${[1, 2, 3, 4].map((i) => puce('Semaine ' + i, E.semaines.includes(i), 'eSemaine', i)).join('')}</div></fieldset>
<label class="ch"><span>Notes personnelles</span><textarea data-e="notes">${esc(d.notes)}</textarea></label></section>
<div class="pile" style="padding-top:28px"><button class="b p" type="submit">Enregistrer ${acc ? 'l’accompagnement' : 'la recette'}</button><button type="button" class="b nu" data-a="annuleEdit">Annuler</button></div></form>` };
  },

  selection() {
    const s = selection(false); const its = (s?.items || []).filter((i) => S.recipes.has(i.recipeId));
    const autres = [...S.selections.values()].filter((x) => x.id !== s?.id && x.items.length).sort((a, b) => b.modifieLe - a.modifieLe);
    const prot = {}; its.forEach((i) => { const p = S.recipes.get(i.recipeId).proteine; if (p) prot[p] = (prot[p] || 0) + 1; });
    return { html: `${tete('Ma sélection', its.length ? pl(its.length, 'repas choisi', 'repas choisis') : 'Aucun repas choisi pour le moment')}
${its.length ? `<div class="pad"><label class="ch"><span>Nom de la sélection</span><input class="fort" data-c="nomSelection" value="${esc(s.nom)}" enterkeyhint="done"></label>${Object.keys(prot).length > 1 ? `<p class="doux petit" style="margin-top:12px">${Object.entries(prot).sort((a, b) => b[1] - a[1]).map(([p, n]) => esc(p) + ' : ' + n).join(', ')}</p>` : ''}</div><ul style="padding:8px 14px 0 24px">${its.map((i) => { const r = S.recipes.get(i.recipeId); const w = semainesDe(r.id); return `<li><div class="rang" style="min-height:92px">${assiette(r, 72)}<a class="g" style="color:inherit" href="#/fiche/${r.id}"><span class="fort nomplat" style="font-size:17px">${esc(r.nom)}</span><span class="doux petit">${w.length ? 'Semaine ' + w.join(' et ') : 'Hors semaines'}, ${pers(i.portions)}</span>${fiches(M.garnituresDe(i, r)).length ? `<span class="petit" style="display:block;color:var(--action)">Avec ${esc(fiches(M.garnituresDe(i, r)).map((g) => g.nom).join(', '))}</span>` : ''}</a><button class="r" data-a="menuRepas" data-v="${i.uid}" aria-label="Portions, remplacer ou retirer">${I.points}</button></div></li>`; }).join('')}</ul>
<div class="pad pile" style="padding-top:20px"><button class="b p" data-a="creeListe">Créer la liste de courses</button><div class="duo"><a class="b" href="#/recettes">Ajouter un plat</a><button class="b" data-a="varier">Proposer varié</button></div><button class="b nu" data-a="nouvelleSelection">Terminer et en commencer une autre</button></div>` : `${vide('Choisissez vos plats', 'Piochez dans toutes vos recettes et dans vos quatre semaines, sans jour imposé.', '<a class="b p" href="#/recettes">Ouvrir mes recettes</a><button class="b" data-a="varier" style="margin-top:12px">Me proposer une sélection variée</button>')}`}
${autres.length ? `<section class="sec"><h2>Sélections précédentes</h2><ul style="margin-top:6px">${autres.map((x) => `<li><button class="rang" data-a="ancienne" data-v="${x.id}"><span class="g nomplat" style="font-weight:500">${esc(x.nom)}</span><span class="doux">${pl(x.items.length, 'repas', 'repas')}</span>${I.suite}</button></li>`).join('')}</ul></section>` : ''}` };
  },

  courses(id) {
    const l = S.lists.get(id) || listeActive();
    if (!l) return { html: `${tete('Courses', 'Aucune liste pour le moment')}${vide('Votre prochaine liste', 'Choisissez vos repas : les quantités compatibles seront additionnées et rangées par rayon.', '<a class="b p" href="#/selection">Voir ma sélection</a><button class="b" data-a="listeVide" style="margin-top:12px">Créer une liste vide</button>')}` };
    const av = avancement(l); const ded = l.gardeVu ? [] : M.deductions(l.items, [...S.pantry.values()]); const maison = l.items.filter((a) => a.maison);
    const dbl = l.doublesVus ? [] : M.doublons(l.items, meta('synonymes', {})); if (T && T.id !== l.id) T = null;
    if (T) {
      const ordre = [...M.RAYONS.map((ry) => [ry, l.items.filter((a) => M.rayonDe(a.nom, a.rayon) === ry && !a.maison)]), ['Déjà à la maison', l.items.filter((a) => a.maison)]].filter((x) => x[1].length);
      return { html: `<header class="tete"><div class="ligne"><h1>Trier la liste</h1><button class="b clair" style="width:auto;min-height:44px" data-a="triFin">Terminé</button></div><p>Touchez les produits à regrouper, ranger ou supprimer</p></header><div class="pad ligne" style="padding-top:14px"><span class="doux" aria-live="polite">${T.pris.size ? pl(T.pris.size, 'produit choisi', 'produits choisis') : 'Aucun produit choisi'}</span><button class="lien" data-a="triTout">${T.pris.size === l.items.length ? 'Tout décocher' : 'Tout choisir'}</button></div>${ordre.map(([ry, x]) => `<section class="pad" style="padding-top:18px"><h2 style="font-size:20px;color:var(--action)">${ry}</h2><ul>${x.map((a) => `<li><button class="rang" data-a="triPrend" data-v="${a.id}" aria-pressed="${T.pris.has(a.id)}"><span class="r ${T.pris.has(a.id) ? 'choisi' : 'fond'}" style="width:32px;height:32px">${T.pris.has(a.id) ? I.ok : ''}</span><span class="g nomplat">${esc(a.nom)}</span><span class="fort">${esc(M.fmtQs(a.qs))}</span></button></li>`).join('')}</ul></section>`).join('')}<div style="height:80px"></div>` };
    }
    const art = (a) => `<li class="coche ${a.ok ? 'ok' : ''}" data-art="${a.id}" data-l="${l.id}"><label><input type="checkbox" data-c="coche" data-l="${l.id}" data-v="${a.id}" ${a.ok ? 'checked' : ''}><span style="flex:1;min-width:0"><span class="nomplat">${esc(a.nom)}</span>${a.deduit?.length ? `<span class="doux petit" style="display:block">${esc(M.fmtQs(a.deduit))} déjà à la maison</span>` : ''}</span></label>${M.rayonDe(a.nom, a.rayon) === 'Autres' ? `<button class="lien" data-a="range" data-l="${l.id}" data-v="${a.id}" aria-label="Ranger ${esc(a.nom)} dans un rayon">Ranger</button>` : ''}<button data-a="article" data-l="${l.id}" data-v="${a.id}" aria-label="Modifier ${esc(a.nom)}" style="min-height:48px;min-width:44px;text-align:right;font-weight:600;max-width:45%">${esc(M.fmtQs(a.qs)) || '<span class="doux">' + ic('<path d="M5 19l1 -4l10 -10l3 3l-10 10Z"/>', 20) + '</span>'}</button></li>`;
    return { html: `<header class="tete"><div class="ligne"><h1>Courses</h1><button class="r sombre" data-a="menuListe" data-v="${l.id}" aria-label="Mes listes et options">${I.points}</button></div><p class="nomplat">${esc(l.nom)}</p><div class="ligne" style="margin-top:16px"><span class="jauge"><i style="width:${av.p}%"></i></span><b aria-live="polite">${av.t}</b></div></header>
${ded.length ? `<div class="pad" style="padding-top:20px"><div class="carte"><p class="fort">${ded.length > 1 ? ded.length + ' produits sont déjà' : 'Un produit est déjà'} dans votre garde-manger</p><p class="petit" style="margin:4px 0 14px">${esc(ded.map((x) => x.nom + (x.pris.length ? ' (' + M.fmtQs(x.pris) + ')' : '')).join(', '))}. Rien n'est déduit sans votre accord.</p><div class="duo"><button class="b p" data-a="deduit" data-v="${l.id}">Déduire</button><button class="b nu" data-a="garde" data-v="${l.id}">Tout garder</button></div></div></div>` : ''}
<form class="pad" data-form="article" data-l="${l.id}" style="display:flex;gap:8px;padding-top:20px"><input name="a" aria-label="Ajouter un produit" placeholder="Ajouter : 2 kg de carottes" autocomplete="off" enterkeyhint="done"><button class="r choisi" aria-label="Ajouter" style="width:50px;height:50px">${I.plus}</button></form>
${dbl.length ? `<div class="pad" style="padding-top:20px"><div class="carte"><p class="fort">Des produits se répètent</p><p class="petit" style="margin:4px 0 14px">${esc(dbl.slice(0, 6).map((g) => g.nom + ' (' + g.lignes.length + ' lignes)').join(', '))}${dbl.length > 6 ? '…' : ''}</p><div class="duo"><button class="b p" data-a="dedouble" data-v="${l.id}">Regrouper</button><button class="b nu" data-a="gardeDoubles" data-v="${l.id}">Laisser</button></div></div></div>` : ''}
${l.items.length ? `<div class="pad" style="padding-top:12px"><button class="b" data-a="tri" data-v="${l.id}">Regrouper, ranger ou supprimer</button>${!astuceGlisse ? '' : '<p class="doux petit" style="margin-top:10px">Plus rapide : glissez un produit vers la gauche pour le supprimer, ou appuyez longtemps dessus.</p>'}</div>` : '<p class="pad doux" style="padding-top:24px">Cette liste est vide.</p>'}
${M.RAYONS.map((ry) => { const x = l.items.filter((a) => M.rayonDe(a.nom, a.rayon) === ry && !a.maison); return x.length ? `<section class="pad" style="padding-top:26px"><h2 style="font-size:22px;color:var(--action)">${ry}</h2>${ry === 'Autres' ? '<p class="doux petit" style="margin-top:4px">Touchez « Ranger » pour choisir le rayon. L’application s’en souviendra.</p>' : ''}<ul>${x.map(art).join('')}</ul></section>` : ''; }).join('')}
${maison.length ? `<section class="pad" style="padding-top:26px"><h2 style="font-size:22px">Déjà à la maison</h2><ul>${maison.map((a) => `<li class="coche doux" data-art="${a.id}" data-l="${l.id}"><span class="nomplat" style="flex:1">${esc(a.nom)}</span><button class="lien" data-a="racheter" data-l="${l.id}" data-v="${a.id}">À acheter</button></li>`).join('')}</ul></section>` : ''}
${l.items.length ? `<div class="pad" style="padding-top:28px"><button class="b" data-a="videListe" data-v="${l.id}">Vider la liste</button></div>` : ''}` };
  },

  historique() {
    const hs = [...S.history.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.creeLe - a.creeLe)); const mois = new Map();
    hs.forEach((h) => { const k = h.date.slice(0, 7); if (!mois.has(k)) mois.set(k, []); mois.get(k).push(h); });
    return { html: `${tete('Mon historique', hs.length ? pl(hs.length, 'plat réellement préparé', 'plats réellement préparés') : 'Les plats réellement préparés')}${hs.length ? `<div class="pad" style="padding-top:20px"><a class="b" href="#/stats">Voir mes statistiques</a></div>${[...mois].map(([k, l]) => `<section class="sec"><h2 style="text-transform:capitalize">${new Date(k + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2><ul style="margin-top:4px">${l.map((h) => `<li><button class="rang" style="min-height:84px" data-a="entree" data-v="${h.id}">${assiette(S.recipes.get(h.recipeId) || { proteine: h.proteine }, 60)}<span class="g"><span class="fort nomplat" style="font-size:17px">${esc(nomH(h))}</span><span class="doux petit">${new Date(h.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }).replace(/^./, (c) => c.toUpperCase())}, ${pl(h.portions, 'portion')}</span>${h.commentaire ? `<span class="petit">${esc(h.commentaire)}</span>` : ''}</span>${h.note ? `<b style="color:var(--action)">${h.note}/5</b>` : ''}</button></li>`).join('')}</ul></section>`).join('')}` : vide('Rien de préparé encore', 'Sur une recette, touchez « Je l’ai préparée » après le repas. Une simple sélection ne compte pas.', '<a class="b p" href="#/recettes">Ouvrir mes recettes</a>')}` };
  },

  stats() {
    const rs = recettes(); const hs = [...S.history.values()]; const fait = rs.filter((r) => stats.has(r.id)); const tri = [...fait].sort((a, b) => stats.get(b.id).n - stats.get(a.id).n || a.nom.localeCompare(b.nom, 'fr'));
    const compte = (f) => { const m = {}; hs.forEach((h) => f(h).forEach((k) => { m[k] = (m[k] || 0) + 1; })); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const barres = (l) => { const mx = Math.max(...l.map((x) => x[1]), 1); return `<div class="hist">${l.map(([k, n]) => `<div><span class="nomplat">${esc(k)}</span><span>${n ? `<i style="width:${n / mx * 100}%"></i>` : ''}</span><b>${n}</b></div>`).join('')}</div>`; };
    const src = (h) => S.recipes.get(h.recipeId) || h; const m = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = M.isoJour(d).slice(0, 7); m.push([d.toLocaleDateString('fr-FR', { month: 'long' }).replace(/^./, (c) => c.toUpperCase()), hs.filter((h) => h.date.startsWith(k)).length]); }
    const lignes = (l) => `<ol>${l.map((r, i) => `<li><a class="rang" style="min-height:54px" href="#/fiche/${r.id}"><span class="g nomplat" style="font-weight:500">${esc(r.nom)}</span><span class="doux">${stats.get(r.id).n} fois</span></a></li>`).join('')}</ol>`;
    const rares = [...tri].reverse().filter((r) => !tri.slice(0, 5).includes(r)).slice(0, 5); const p = compte((h) => [src(h).proteine || 'Non précisée']); const a = compte((h) => (src(h).accompagnements?.length ? src(h).accompagnements : ['Non précisé']));
    return { html: `${tete('Statistiques', 'Calculées sur les plats réellement préparés', '', 'historique')}<section class="sec"><dl class="chiffres">${[['Recettes disponibles', rs.length], ['Recettes déjà préparées', fait.length], ['Jamais testées', rs.length - fait.length], ['Favorites', rs.filter((r) => r.favori).length]].map(([t, n]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl></section>
${hs.length ? `<section class="sec"><h2>Repas préparés par mois</h2>${barres(m)}</section><section class="sec"><h2>Protéines</h2>${barres(p)}</section><section class="sec"><h2>Accompagnements</h2>${barres(a)}</section>${tri.length ? `<section class="sec"><h2>Les plus cuisinées</h2>${lignes(tri.slice(0, 5))}</section>` : ''}${rares.length ? `<section class="sec"><h2>Les plus rares</h2>${lignes(rares)}</section>` : ''}` : '<p class="pad doux" style="padding-top:28px">Les graphiques apparaîtront après votre premier plat préparé.</p>'}` };
  },

  cuisine(id) {
    const r = S.recipes.get(id); const E2 = r ? M.vraiesEtapes(r.etapes) : []; if (!E2.length) return VUES.fiche(id);
    const c = cuisine(id); const n = Math.min(c.n, E2.length - 1); const p = portionsVues[id] || c.p || r.portions; const f = M.facteur(p, r.portions); const { e, titre } = E2[n];
    return { nav: false, html: `<div class="cuisine"><header class="ligne" style="padding:calc(var(--haut) + 12px) 16px 0"><button class="r fond" data-a="retour" data-v="fiche/${id}" aria-label="Quitter le mode cuisine">${I.x}</button><span class="fort centre nomplat" style="flex:1">${esc(r.nom)}</span><button class="puce" style="color:var(--action);font-weight:600" data-a="voirIng" data-id="${id}">Ingrédients</button></header><div class="traits" aria-hidden="true">${E2.map((_, i) => `<i class="${c.ok.includes(i) ? 'f' : ''}"></i>`).join('')}</div>
<div class="pad" style="flex:1;padding-top:32px;padding-bottom:24px"><h1 style="font-size:38px;color:var(--action)">Étape ${n + 1} sur ${E2.length}</h1>${titre ? `<p class="fort" style="margin-top:10px;font-size:19px">${esc(titre)}</p>` : ''}<p class="texte">${esc(e)}</p><label class="coche" style="border:0;margin-top:20px;font-size:20px;font-weight:500"><input type="checkbox" style="width:32px;height:32px" data-c="etape" data-id="${id}" data-v="${n}" ${c.ok.includes(n) ? 'checked' : ''}>Étape terminée</label>${c.voir ? `<section class="carte b2" style="margin-top:20px;font-size:19px"><p class="doux petit">Pour ${pers(p)}</p><ul>${M.partiesIngredients(r.ingredients).map((p2) => (p2.titre ? `<li class="partie"><h3>${esc(p2.titre)}</h3></li>` : '') + p2.l.map(({ x: i }) => `<li class="ligne" style="padding:8px 0"><span class="nomplat">${esc(i.nom)}</span><b>${esc(M.fmtQ(i.q == null ? null : i.q * f, i.u))}</b></li>`).join('')).join('')}</ul></section>` : ''}</div>
<div class="pied"><div style="display:grid;grid-template-columns:1fr 2fr;gap:12px"><button class="b" style="min-height:62px;background:var(--bordeaux2);color:var(--blanc)" data-a="etapeAv" data-id="${id}" ${n ? '' : 'disabled'}>Retour</button><button class="b clair" style="min-height:62px;font-size:18px" data-a="etapeAp" data-id="${id}">${n + 1 < E2.length ? 'Étape suivante' : 'C’est prêt'}</button></div></div></div>` };
  },

  menu() {
    const li = (h, t, d) => `<li><a class="rang" style="min-height:72px" href="#/${h}"><span class="g"><span class="fort" style="font-size:17px">${t}</span><span class="doux petit">${esc(d)}</span></span>${I.suite}</a></li>`; const arch = [...S.recipes.values()].filter((r) => r.archive).length; const s = meta('derniereSauvegarde', 0);
    return { html: `${tete('Mon carnet', '', '', 'accueil')}<ul class="pad" style="padding-top:8px">${li('garde', 'Garde-manger', S.pantry.size ? pl(S.pantry.size, 'produit') : 'Ce que vous avez déjà à la maison')}${li('semaines', 'Mes quatre semaines', pl([...S.weeks.values()].reduce((t, w) => t + w.slots.length, 0), 'recette rangée', 'recettes rangées'))}${li('accompagnements', 'Accompagnements', accompagnements().length ? pl(accompagnements().length, 'fiche') : 'Riz, rougail, lentilles, salade…')}${li('stats', 'Statistiques', 'Vos habitudes en cuisine')}${li('sauvegarde', 'Sauvegarde et restauration', s ? 'Dernière sauvegarde : ' + jourRel(M.isoJour(new Date(s))).toLowerCase() : 'Aucune sauvegarde pour le moment')}${li('importer', 'Importer des recettes', 'Coller des titres ou ouvrir un fichier')}${li('archives', 'Recettes archivées', arch ? pl(arch, 'recette') : 'Aucune')}${li('reglages', 'Réglages', 'Prénom, délais, aliments à éviter')}</ul>` };
  },

  garde() {
    const auj = M.isoJour(); const l = [...S.pantry.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    const per = (p) => { if (!p.peremption) return ''; const j = -M.joursDepuis(p.peremption); return j < 0 ? '<span class="erreur petit">Périmé depuis le ' + jourLong(p.peremption) + '</span>' : `<span class="${j <= 3 ? 'erreur' : 'doux'} petit">À consommer avant le ${jourLong(p.peremption)}</span>`; };
    return { html: `${tete('Garde-manger', l.length ? pl(l.length, 'produit') : 'Ce que vous avez déjà à la maison', '', 'menu')}<div class="pad" style="padding-top:20px"><button class="b p" data-a="produit">${I.plus}Ajouter un produit</button></div>${l.length ? M.RAYONS.map((ry) => { const x = l.filter((p) => p.rayon === ry); return x.length ? `<section class="pad" style="padding-top:26px"><h2 style="font-size:22px;color:var(--action)">${ry}</h2><ul>${x.map((p) => `<li><button class="rang" data-a="produit" data-v="${p.id}"><span class="g"><span class="nomplat" style="font-weight:500">${esc(p.nom)}</span>${per(p)}</span><span class="fort ${p.q === 0 ? 'doux' : ''}">${p.q === 0 ? 'Épuisé' : esc(M.fmtQ(p.q, p.u))}</span></button></li>`).join('')}</ul></section>` : ''; }).join('') : '<p class="pad doux" style="padding-top:20px">Notez vos produits : ils pourront être déduits de vos listes de courses, toujours avec votre accord.</p>'}` };
  },

  accompagnements() {
    const l = accompagnements(); const sans = l.filter((r) => !M.vraisIngredients(r.ingredients).length).length;
    return { html: `${tete('Accompagnements', l.length ? pl(l.length, 'fiche') : 'À écrire une fois, à réutiliser partout', '', 'recettes')}<div class="pad" style="padding-top:20px"><a class="b p" href="#/editer/accompagnement">${I.plus}Créer un accompagnement</a>${sans ? `<p class="doux petit" style="margin-top:12px">${sans > 1 ? sans + ' fiches n’ont' : 'Une fiche n’a'} pas encore d'ingrédients : ${sans > 1 ? 'elles ne compteront' : 'elle ne comptera'} pas dans les courses.</p>` : ''}</div>${l.length ? `<ul class="pad" style="padding-top:8px">${l.map((r) => { const n = platsAvec(r.id).length; return `<li><a class="rang" style="min-height:72px" href="#/fiche/${r.id}">${assiette(r, 56)}<span class="g"><span class="nomplat" style="font-weight:500">${esc(r.nom)}</span><span class="doux petit">${M.vraisIngredients(r.ingredients).length ? (n ? 'Avec ' + pl(n, 'plat') : 'Pas encore associé à un plat') : 'Ingrédients à ajouter'}</span></span>${I.suite}</a></li>`; }).join('')}</ul>` : '<p class="pad doux" style="padding-top:20px">Exemples : rougail tomates, lentilles, salade composée, riz. Vous les associez ensuite à vos plats, et leurs ingrédients vont tout seuls dans vos courses.</p>'}` };
  },

  archives() {
    const l = [...S.recipes.values()].filter((r) => r.archive).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
    return { html: `${tete('Recettes archivées', 'Elles gardent leurs photos et leur historique', '', 'menu')}${l.length ? `<ul class="pad" style="padding-top:8px">${l.map((r) => `<li><div class="rang">${assiette(r, 56)}<a class="g nomplat" style="color:inherit;font-weight:500" href="#/fiche/${r.id}">${esc(r.nom)}</a><button class="lien" data-a="desarchive" data-id="${r.id}">Récupérer</button></div></li>`).join('')}</ul>` : vide('Aucune archive', 'Une recette archivée quitte le catalogue sans être supprimée.')}` };
  },

  reglages() {
    const g = (k) => reglage(k);
    return { html: `${tete('Réglages', '', '', 'menu')}<div class="pad"><label class="ch"><span>Votre prénom</span><input data-c="reg" data-v="prenom" value="${esc(g('prenom'))}" autocomplete="given-name"></label><button class="rang" style="min-height:72px;margin-top:10px" data-a="delai"><span class="g"><span class="fort">À redécouvrir après</span><span class="doux petit">Délai sans préparer un plat</span></span><b>${g('delai')} jours</b>${I.suite}</button><div class="duo"><label class="ch"><span>Plat rapide, jusqu'à (min)</span><input data-c="reg" data-v="rapide" inputmode="numeric" value="${g('rapide')}"></label><label class="ch"><span>Portions par défaut</span><input data-c="reg" data-v="portions" inputmode="numeric" value="${g('portions')}"></label></div><label class="ch"><span>Aliments à ne jamais proposer</span><input data-c="reg" data-v="exclus" value="${esc(g('exclus'))}"></label><p class="doux petit" style="margin-top:6px">Séparés par des virgules. Les suggestions écartent les recettes qui en contiennent.</p></div>
${Object.keys(meta('synonymes', {})).length ? `<section class="sec"><h2>Produits regroupés</h2><p class="doux" style="margin-top:6px">Comptés ensemble dans vos listes de courses.</p><ul>${Object.entries(meta('synonymes', {})).map(([k, x]) => `<li class="rang"><span class="g"><span class="nomplat" style="font-weight:500">${esc(x.de)}</span><span class="doux petit">compté avec ${esc(x.nom)}</span></span><button class="lien" data-a="separe" data-v="${esc(k)}">Séparer</button></li>`).join('')}</ul></section>` : ''}${Object.keys(meta('rayons', {})).length ? `<section class="sec"><h2>Produits rangés par vous</h2><ul style="margin-top:4px">${Object.entries(meta('rayons', {})).sort((a, b) => a[1].nom.localeCompare(b[1].nom, 'fr')).map(([k, x]) => `<li class="rang"><span class="g"><span class="nomplat" style="font-weight:500">${esc(x.nom)}</span><span class="doux petit">${esc(x.rayon)}</span></span><button class="lien" data-a="oublieRayon" data-v="${esc(k)}">Oublier</button></li>`).join('')}</ul></section>` : ''}
<section class="sec"><h2>Cette application</h2><p id="infos" class="doux" style="margin:8px 0 14px">Vérification…</p><button class="b" data-a="chercheMaj">Chercher une mise à jour</button></section>` };
  },

  sauvegarde() {
    const s = meta('derniereSauvegarde', 0); const depuis = meta('modifieLe', 0) > s;
    return { html: `${tete('Sauvegarde', s ? `Dernière copie confirmée : ${jourRel(M.isoJour(new Date(s))).toLowerCase()}` : 'Aucune copie confirmée pour le moment', '', 'menu')}<section class="pad" style="padding-top:24px"><p>Vos données vivent uniquement dans cette application, sur cet iPhone. Rangez régulièrement une copie dans iCloud Drive, avec l'app Fichiers.</p>${s && depuis ? '<p class="fort" style="margin-top:10px">Votre carnet a changé depuis cette copie.</p>' : ''}<div class="pile" style="margin-top:18px">${toutesVideos().length ? `<button class="b p" data-a="zipVideos">Tout, avec photos et vidéos (${mo(poidsVideos())} de vidéos)</button><button class="b" data-a="zip">Avec photos, sans les vidéos (ZIP)</button>` : '<button class="b p" data-a="zip">Sauvegarde complète avec photos (ZIP)</button>'}<button class="b" data-a="json">Données seules, sans photos (JSON)</button></div></section>
<section class="sec"><h2>Restaurer</h2><p class="doux" style="margin:6px 0 14px">Choisissez une sauvegarde ZIP ou JSON. Vous verrez son contenu avant de confirmer.</p><button class="b" data-a="restaure">Ouvrir une sauvegarde</button></section>
<section class="sec"><h2>Ce qui peut effacer vos données</h2><ul class="pile" style="margin-top:10px"><li>Supprimer l'icône de l'application de l'écran d'accueil.</li><li>Effacer les données de sites web dans les réglages de Safari.</li><li>Perdre, casser ou réinitialiser l'iPhone.</li></ul><p id="infos" class="doux" style="margin-top:14px"></p></section><section class="sec"><h2>Repartir de zéro</h2><button class="b nu" style="color:#9B1C1C" data-a="toutEffacer">Effacer tout le carnet</button></section>` };
  },

  importer() {
    return { html: `${tete('Importer des recettes', 'Vos intitulés sont gardés tels quels', '', 'recettes')}<section class="pad" style="padding-top:24px"><h2>Coller mes titres</h2><p class="doux" style="margin:6px 0 12px">Un plat par ligne. Écrivez « Semaine 1 », « Semaine 2 »… au-dessus de chaque groupe pour les ranger.</p><textarea id="titres" style="min-height:220px" aria-label="Titres des recettes" placeholder="Semaine 1&#10;Nom du plat&#10;Nom du plat&#10;&#10;Semaine 2&#10;Nom du plat"></textarea><button class="b p" style="margin-top:12px" data-a="lireTitres">Vérifier avant d'importer</button></section><section class="sec"><h2>Ouvrir un fichier de recettes</h2><p class="doux" style="margin:6px 0 12px">Un fichier JSON ou ZIP préparé pour vous, avec ingrédients, étapes et photos. Vos favoris, notes et photos déjà présents ne sont pas remplacés.</p><button class="b" data-a="fichierRecettes">Choisir le fichier</button></section>` };
  },
};
const platsAvec = (id) => [...S.recipes.values()].filter((r) => r.garnitures?.includes(id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
const fiches = (ids) => (ids || []).map((id) => S.recipes.get(id)).filter(Boolean);
function blocGarnitures(r) {
  const l = fiches(r.garnitures);
  return `<section class="sec" id="garnitures"><h2>Accompagnements</h2>${l.length ? `<ul style="margin-top:4px">${l.map((g) => `<li><a class="rang" href="#/fiche/${g.id}">${assiette(g, 48)}<span class="g"><span class="nomplat" style="font-weight:500">${esc(g.nom)}</span>${M.vraisIngredients(g.ingredients).length ? '' : '<span class="petit fort" style="color:var(--action)">Ingrédients à ajouter</span>'}</span>${I.suite}</a></li>`).join('')}</ul>` : '<p class="doux" style="margin:8px 0 0">Riz, rougail, lentilles… Leurs ingrédients iront avec le plat dans vos courses.</p>'}<button class="b" style="margin-top:14px" data-a="garnitures" data-id="${r.id}">${l.length ? 'Modifier les accompagnements' : 'Choisir les accompagnements'}</button></section>`;
}
function blocMedias(r) {
  const ms = r.medias || []; const vis = ms.filter((m) => m.type !== 'lien'); const liens = ms.filter((m) => m.type === 'lien'); const x = `data-id="${r.id}"`;
  return `<section class="sec" id="medias"><div class="ligne"><h2>Photos et vidéos</h2>${ms.length ? `<button class="lien" data-a="mediaAjout" ${x}>Ajouter</button>` : ''}</div>
${vis.length ? `<div class="mosaique">${vis.map((m, i) => `<button data-a="media" ${x} data-v="${m.id}" aria-label="${m.type === 'photo' ? 'Photo' : 'Vidéo'} ${i + 1}">${m.type === 'video' ? `<span class="film">${I.film}</span>` : ''}${m.photoId ? `<img alt="" data-photo="${esc(m.photoId)}" hidden>` : ''}${m.type === 'video' ? `<span class="lecture">${I.lecture}${m.duree ? fmtTemps(m.duree) : ''}</span>` : ''}</button>`).join('')}</div>` : ''}
${liens.length ? `<ul style="margin-top:8px">${liens.map((m) => { const s = M.siteDe(m.url).nom; const g = m.genre === 'video' ? 'Vidéo' : 'Recette originale'; return `<li class="rang" style="min-height:68px;gap:10px"><a class="g" style="color:inherit;display:flex;align-items:center;gap:12px;min-height:52px" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer"><span class="r fond">${m.genre === 'video' ? I.lecture : I.page}</span><span style="min-width:0"><span class="nomplat" style="display:block;font-weight:500">${esc(m.titre || g)}</span><span class="doux petit" style="display:block">${esc(m.titre ? g + ' sur ' + s : s)}</span></span></a><button class="r" data-a="lien" ${x} data-v="${m.id}" aria-label="Modifier ou retirer ce lien">${I.points}</button></li>`; }).join('')}</ul>` : ''}
${ms.length ? '' : `<p class="doux" style="margin:8px 0 14px">Gardez ici d'autres photos, une vidéo ou le lien de la recette d'origine.</p><button class="b" data-a="mediaAjout" ${x}>${I.plus}Ajouter un contenu</button>`}</section>`;
}
const enParties = (l) => { const n = l.filter((p) => p.titre).length; return n ? `, en ${l.length} partie${l.length > 1 ? 's' : ''}` : ''; };
const nbIngr = (t) => { const i = M.lireIngredients(t); const l = M.vraisIngredients(i); const s = l.filter((x) => x.q == null).length; return l.length ? pl(l.length, 'ingrédient reconnu', 'ingrédients reconnus') + enParties(M.partiesIngredients(i)) + (s ? `, dont ${s} sans quantité` : '') : ''; };
const nbEtapes = (t) => { const e = M.lireEtapes(t); const n = M.vraiesEtapes(e).length; return n ? pl(n, 'étape reconnue', 'étapes reconnues') + enParties(M.partiesEtapes(e)) : ''; };
// Boutons qui insèrent un titre de partie ; les parties des ingrédients sont reprises pour les étapes.
const puceParties = (cible, ingr = []) => { const n = [...new Set([...M.titresIngredients(ingr).filter(Boolean), ...['Salade', 'Sauce', 'Marinade', 'Garniture']])].slice(0, 7); return `<p class="doux petit" style="margin-bottom:6px">Ajouter une partie :</p><div class="puces glisse" style="margin:0 -24px 10px">${[...n, ''].map((x) => `<button type="button" class="puce" data-a="partie" data-cible="${cible}" data-v="${esc(x)}">${esc(x || 'Autre…')}</button>`).join('')}</div>`; };
let curseur = null; document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a?.tagName === 'TEXTAREA' && a.id) curseur = { id: a.id, p: a.selectionStart }; });
// Sans changement du texte, on garde les étapes telles quelles.
const etapesDe = (r, texte) => (texte == null || texte === M.texteEtapes(r.etapes) ? r.etapes : M.lireEtapes(texte));
const nomH = (h) => S.recipes.get(h.recipeId)?.nom || h.nom || 'Recette supprimée';
const vignette = (r) => `<a href="#/fiche/${r.id}">${assiette(r, 132)}<span class="nomplat">${esc(r.nom)}</span></a>`;
function resultats() {
  const l = trouve();
  return `<div class="ligne pad" style="padding-top:16px"><span class="doux" aria-live="polite">${pl(l.length, 'recette')}</span><span style="display:flex;gap:18px"><a class="lien" href="#/accompagnements">Accompagnements</a><a class="lien" href="#/semaines">Semaines</a></span></div>${l.length ? `<div class="grille">${l.map((r) => { const c = nbChoisi(r.id); return `<article><a href="#/fiche/${r.id}">${assiette(r, 150)}<span class="nomplat">${esc(r.nom)}</span></a><div class="ligne"><span class="doux petit">${M.fmtDuree(M.duree(r))}</span><button class="r ${c ? 'choisi' : 'fond'}" data-a="choisir" data-id="${r.id}" aria-label="${c ? 'Dans ma sélection, ' + c + ' fois' : 'Ajouter à ma sélection'}">${c || I.plus}</button></div></article>`; }).join('')}</div>` : `<p class="pad doux" style="padding-top:24px">Aucune recette ne correspond.</p><div class="pad"><button class="lien" data-a="sansFiltre">Effacer la recherche et les filtres</button></div>`}`;
}
const listeActive = () => S.lists.get(meta('listeActive')) || [...S.lists.values()].sort((a, b) => b.creeLe - a.creeLe)[0] || null;
const avancement = (l) => { const x = l.items.filter((a) => !a.maison); const n = x.filter((a) => a.ok).length; return { t: `${n} sur ${x.length}`, p: x.length ? n / x.length * 100 : 0 }; };
const metListe = (l, plus = []) => enregistre([{ t: 'lists', met: l }, { t: 'meta', met: { id: 'listeActive', v: l.id } }, ...plus]);
// Retire des produits, en retenant lesquels, avec retour en arrière possible.
async function retireArticles(l, ids) {
  const x = l.items.filter((a) => ids.has(a.id)); const retires = { ...l.retires }; x.filter((a) => !a.manuel).forEach((a) => { const q = M.fmtQs(a.deduit ? M.additionne([...a.qs, ...a.deduit]) : a.qs); retires[a.cle] = q; retires[M.cleCourses(a.nom, meta('synonymes', {}))] = q; });
  await metListe({ ...l, retires, items: l.items.filter((a) => !ids.has(a.id)) }); dit(x.length > 1 ? x.length + ' produits supprimés' : `« ${x[0].nom} » supprimé`, false, async () => { await metListe(l); affiche(); });
}
// Retient le rayon choisi pour toutes les listes, présentes et à venir.
async function apprendRayons(noms, rayon) { const v = { ...meta('rayons', {}) }; noms.forEach((nom) => { v[M.cleCourses(nom)] = { rayon, nom }; }); await metMeta('rayons', v); M.apprend(v); }
let RG = [];
function feuilleRayon(l, ids) {
  RG = l.items.filter((a) => ids.includes(a.id)).map((a) => a.nom); const actuel = RG.length === 1 ? M.rayonDe(RG[0], l.items.find((a) => a.id === ids[0]).rayon) : null;
  ouvreFeuille('Dans quel rayon ?', `<p class="fort nomplat">${esc(RG.join(', '))}</p><ul style="margin-top:8px">${M.RAYONS.map((r) => `<li><button class="rang" style="min-height:52px" data-a="rayonOui" data-v="${r}"><span class="g" style="font-weight:500">${r}</span>${r === actuel ? '<span class="doux petit">Actuel</span>' : ''}</button></li>`).join('')}</ul>`);
}
const metArticle = (l, id, x) => metListe({ ...l, items: l.items.map((a) => (a.id === id ? { ...a, ...x } : a)) });

// ================= mode cuisine =================
const cuisine = (id) => { const c = meta('cuisine'); return c?.id === id && Date.now() - c.t < 12 * 36e5 ? c : { id, n: 0, ok: [], voir: false, p: portionsVues[id], t: Date.now() }; };
const metCuisine = (c) => metMeta('cuisine', { ...c, t: Date.now() });
let verrou = null;
async function veille() {
  const veut = route().n === 'cuisine' && document.visibilityState === 'visible';
  try { if (veut && (!verrou || verrou.released)) verrou = await navigator.wakeLock?.request('screen'); else if (!veut && verrou) { await verrou.release(); verrou = null; } } catch { /* non pris en charge */ }
}

// ================= feuilles =================
let choix = null;
function choisitRecette(titre, sauf = []) {
  return new Promise((ok) => {
    let rep = null; choix = { sauf, prend: (id) => { rep = S.recipes.get(id); fermeFeuille(); } };
ouvreFeuille(titre, corpsChoix(), () => ok(rep));
  });
}
const SANS_PROT = 'Autres';
const protDe = (r) => (M.PROTEINES.includes(r.proteine) ? r.proteine : SANS_PROT);
const listeChoix = () => {
  const l = recettes().filter((r) => !choix.sauf.includes(r.id) && M.correspond(r, choix.q || '') && (!choix.prot || protDe(r) === choix.prot));
  return l.map((r) => `<li><button class="rang" data-a="prendre" data-id="${r.id}">${assiette(r, 48)}<span class="g"><span class="nomplat" style="font-weight:500">${esc(r.nom)}</span><span class="doux petit">${esc([[r.proteine, ...r.accompagnements].filter(Boolean).join(', '), nbChoisi(r.id) ? 'déjà dans ma sélection' : ''].filter(Boolean).join(', '))}</span></span></button></li>`).join('') || '<li class="doux" style="padding:20px 0">Aucune recette trouvée.</li>';
};
// Recherche et protéines restent visibles pendant qu'on déroule la liste.
const corpsChoix = () => { const p = new Set(recettes().filter((r) => !choix.sauf.includes(r.id)).map(protDe)); return `<div class="fixe"><input type="search" data-i="chercheChoix" aria-label="Rechercher" placeholder="Rechercher un plat, un ingrédient" autocomplete="off"><div class="puces glisse">${[...M.PROTEINES, SANS_PROT].filter((x) => p.has(x)).map((x) => puce(x, false, 'choixProt')).join('')}</div></div><ul id="choix" style="min-height:60vh">${listeChoix()}</ul>`; };
const majChoix = () => { $('#choix').innerHTML = listeChoix(); photos($('#choix')); };

const J = { sans: [], avec: [], rapide: false, garde: false, jamais: false, acc: [], vus: [] };
function tireIdee() {
  let l = proposables().filter((r) => (!J.avec.length || J.avec.some((p) => p === r.proteine || (p === 'Poisson' && r.proteine === 'Saumon'))) && !J.sans.includes(r.proteine) && (!J.acc.length || J.acc.some((a) => r.accompagnements.includes(a) || (a === 'Légumes' && r.legumes.length))) && (!J.rapide || (M.duree(r) != null && M.duree(r) <= reglage('rapide'))) && (!J.jamais || !stats.has(r.id)));
  if (J.garde) { const g = [...S.pantry.values()]; l = l.map((r) => [M.couverture(r, g), r]).filter(([c]) => c.ok > 0).sort((a, b) => b[0].ok / b[0].total - a[0].ok / a[0].total || b[0].ok - a[0].ok).map((x) => x[1]); }
  if (!l.length) return null; let f = l.filter((r) => !J.vus.includes(r.id)); if (!f.length) { J.vus = J.vus.slice(-1); f = l.filter((r) => !J.vus.includes(r.id)); if (!f.length) f = l; }
  const r = J.garde ? f[0] : f[Math.floor(Math.random() * f.length)]; J.vus.push(r.id); return r;
}
function feuilleIdee() {
  const r = tireIdee(); const c = r && J.garde ? M.couverture(r, [...S.pantry.values()]) : null;
  ouvreFeuille('Inspire-moi', `${r ? `<div class="centre" style="padding:6px 0 18px"><a href="#/fiche/${r.id}" style="color:inherit;display:grid;justify-items:center;gap:12px">${assiette(r, 170)}<span class="t nomplat" style="font-size:24px">${esc(r.nom)}</span></a><p class="doux" style="margin-top:6px">${[M.fmtDuree(M.duree(r)), stats.has(r.id) ? 'préparé ' + jourRel(stats.get(r.id).derniere).toLowerCase() : 'jamais préparé', c ? `${c.ok} ingrédient${c.ok > 1 ? 's' : ''} sur ${c.total} à la maison` : ''].filter(Boolean).join(', ')}</p></div><div class="duo"><button class="b p" data-a="ideeOui" data-id="${r.id}">Ajouter</button><button class="b" data-a="autreIdee">Autre idée</button></div>` : `<p class="doux" style="padding:12px 0">${J.garde && !S.pantry.size ? 'Votre garde-manger est vide : ajoutez-y vos produits pour utiliser ce critère.' : 'Aucune recette ne remplit tous ces critères. Retirez-en un.'}</p>`}
<p class="leg" style="margin-top:22px">J'ai envie de</p><div class="puces">${['Poisson', 'Poulet', 'Bœuf', 'Agneau', 'Crevettes'].map((x) => puce(x, J.avec.includes(x), 'idee', 'avec|' + x)).join('')}</div><p class="leg" style="margin-top:16px">Avec</p><div class="puces">${['Pommes de terre', 'Riz', 'Pâtes', 'Légumes'].map((x) => puce(x, J.acc.includes(x), 'idee', 'acc|' + x)).join('')}</div><p class="leg" style="margin-top:16px">Et plutôt</p><div class="puces">${puce('Sans poulet', J.sans.includes('Poulet'), 'idee', 'sans|Poulet')}${puce('Rapide', J.rapide, 'idee', 'rapide')}${puce('Jamais testé', J.jamais, 'idee', 'jamais')}${puce('Avec ce que j’ai', J.garde, 'idee', 'garde')}</div>`);
}
let V = { n: 5, l: [], vus: new Set() };
// Propose des plats jamais montrés, en commençant par les plus variés, jusqu'à avoir parcouru tout le catalogue.
function pioche(n, deja) {
  const ids = new Set(deja.map((r) => r.id)); const dispo = proposables().filter((r) => !ids.has(r.id)); const neufs = dispo.filter((r) => !V.vus.has(r.id)); const l = M.varier(neufs, n, stats, deja);
  if (l.length < n) { // tout a été vu : on recommence un tour
    const tour = V.vus.size > 0 && dispo.length > l.length; V.vus = new Set([...V.l, ...l].map((r) => r.id)); const frais = dispo.filter((r) => !V.vus.has(r.id)); l.push(...M.varier(frais, n - l.length, stats, [...deja, ...l]));
    if (l.length < n) l.push(...M.varier(dispo.filter((r) => !l.includes(r)), n - l.length, stats, [...deja, ...l]));
    if (tour && l.length) dit('Vous avez fait le tour de vos recettes, on recommence.');
  }
  l.forEach((r) => V.vus.add(r.id)); return l;
}
function feuilleVarier(refait = true) {
  const deja = (selection(false)?.items || []).map((i) => S.recipes.get(i.recipeId)).filter(Boolean);
  if (refait) V.l = pioche(V.n, deja);
  ouvreFeuille('Une sélection variée', `<div class="ligne"><span>Nombre de plats</span>${pas(String(V.n), 'varMoins', 'varPlus')}</div>${V.l.length ? `<p class="doux petit" style="margin-top:12px">Touchez un plat pour choisir dans la liste, ou « Changer » pour une idée au hasard.</p><ul style="margin:4px 0 18px">${V.l.map((r, i) => `<li><div class="rang"><button class="g derouler" data-a="varChoix" data-v="${i}" aria-label="Choisir un autre plat que ${esc(r.nom)}">${assiette(r, 52)}<span class="g"><span class="nomplat" style="font-weight:500">${esc(r.nom)}</span><span class="doux petit">${esc([r.proteine, ...r.accompagnements].filter(Boolean).join(', '))}</span></span>${I.bas}</button><button class="lien" data-a="varChange" data-v="${i}">Changer</button></div></li>`).join('')}</ul>${V.l.length < V.n ? `<p class="doux petit" style="margin-bottom:14px">Il n'y a pas plus de recettes à proposer.</p>` : ''}<div class="duo"><button class="b p" data-a="varOui">Ajouter ${V.l.length > 1 ? 'ces ' + V.l.length + ' plats' : 'ce plat'}</button><button class="b" data-a="varier">Tout changer</button></div>` : '<p class="doux" style="padding:20px 0">Toutes vos recettes sont déjà dans la sélection.</p>'}`);
}
function feuilleFiltres() {
  const g = (t, k, l) => `<p class="leg" style="margin-top:18px">${t}</p><div class="puces">${l.map((x) => puce(x, F[k].includes(x), 'filtreF', k + '|' + x)).join('')}</div>`; const n = trouve().length;
  const y = feuille.open ? feuille.scrollTop : 0;
  ouvreFeuille('Filtres', `${g('Protéine', 'proteines', M.PROTEINES)}${g('Accompagnement', 'accompagnements', ['Riz', 'Pâtes', 'Pommes de terre', 'Légumes', 'Semoule'])}${g('Durée', 'durees', ['Rapides', 'Longs'])}${g('Cuisson', 'cuissons', M.CUISSONS)}${g('Historique', 'statuts', ['Favoris', 'Préférés de la famille', 'Jamais préparés', 'Préparés récemment', 'À redécouvrir'])}<div class="duo" style="margin-top:24px"><button class="b p" data-a="fermer">${n ? 'Voir ' + pl(n, 'recette') : 'Aucune recette'}</button><button class="b" data-a="sansFiltreF">Effacer</button></div>`, () => affiche());
  feuille.scrollTop = y;
}
function feuilleLien(rid, id) {
  const m = S.recipes.get(rid).medias?.find((x) => x.id === id); const g = [['', 'Choisir automatiquement'], ['video', 'Une vidéo'], ['recette', 'La recette originale']];
  ouvreFeuille(m ? 'Modifier le lien' : 'Ajouter un lien', `<form data-form="lien" data-id="${rid}" data-v="${m?.id || ''}" novalidate autocomplete="off"><label class="ch"><span>Lien (TikTok, Instagram, YouTube, site…)</span><textarea name="url" rows="2" style="min-height:76px;overflow-wrap:anywhere" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Collez le lien ici">${esc(m?.url)}</textarea></label><p class="erreur" id="errLien" hidden style="margin-top:8px">Ce texte ne contient pas de lien. Copiez l'adresse depuis l'application ou le site.</p><label class="ch"><span>Titre (facultatif)</span><input name="titre" value="${esc(m?.titre)}"></label><label class="ch"><span>C'est</span><select name="genre">${g.filter((x) => !m || x[0]).map(([v, t]) => `<option value="${v}" ${v === (m?.genre || '') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><button class="b p" style="margin-top:18px">Enregistrer le lien</button></form>${m ? `<button class="b nu" style="color:#9B1C1C;margin-top:8px" data-a="medOte" data-id="${rid}" data-v="${m.id}">Retirer ce lien</button>` : '<p class="doux petit" style="margin-top:12px">Dans TikTok, Instagram ou YouTube : Partager, puis Copier le lien.</p>'}`);
}
let videoOuverte = null; const fermeVideo = () => { if (videoOuverte) { URL.revokeObjectURL(videoOuverte); videoOuverte = null; } };
async function voirMedia(rid, id) {
  const r = S.recipes.get(rid); const l = r.medias.filter((m) => m.type !== 'lien'); const i = l.findIndex((m) => m.id === id); const m = l[i]; const x = `data-id="${rid}"`; const video = m.type === 'video'; let b = null; let u = null;
  if (video) { b = await litVideo(m).catch(() => null); if (b) u = URL.createObjectURL(b); } else u = await urlPhoto(m.photoId, true);
  $('#feuille video')?.pause(); fermeVideo(); if (video) videoOuverte = u;
  const nav = (n, t, ico) => (l.length > 1 ? `<button class="r fond" data-a="media" ${x} data-v="${l[(i + n + l.length) % l.length].id}" aria-label="${t}">${ico}</button>` : '');
  ouvreFeuille(video ? 'Vidéo' : 'Photo', `<div class="grand">${!u ? `<p class="doux centre" style="padding:40px 16px">${video ? 'Cette vidéo n’est pas sur cet iPhone : elle n’était sans doute pas incluse dans la sauvegarde restaurée.' : 'Cette photo est introuvable.'}</p>` : video ? `<video controls playsinline preload="metadata" src="${u}"></video>` : `<img alt="Photo de ${esc(r.nom)}" src="${u}">`}</div><div class="ligne" style="margin:14px 0">${nav(-1, 'Précédent', I.retour)}<span class="doux petit centre" style="flex:1">${i + 1} sur ${l.length}${video ? ', ' + mo(m.taille) : ''}</span>${nav(1, 'Suivant', I.suite)}</div>${menuB([!video && u && ['Mettre en photo principale', 'medPrincipale', `${x} data-v="${m.id}"`], ['Retirer de la recette', 'medOte', `${x} data-v="${m.id}"`, 'nu']])}`, fermeVideo);
}
let G = null;
function feuilleGarnitures() {
  const r = S.recipes.get(G.id); const l = accompagnements(); fiches([...G.pris]).forEach((g) => { if (!l.includes(g)) l.push(g); }); const la = new Set([...fiches([...G.pris]).map((g) => M.cleNom(g.nom)), ...G.neufs.map(M.cleNom)]);
  const idees = M.garnituresDuTitre(r.nom).filter((n) => !la.has(M.cleNom(n)));
  const ligne = (on, act, v, nom, sous) => `<li><button class="rang" data-a="${act}" data-v="${esc(v)}" aria-pressed="${on}"><span class="r ${on ? 'choisi' : 'fond'}">${on ? I.ok : I.plus}</span><span class="g"><span class="nomplat" style="font-weight:500">${esc(nom)}</span>${sous ? `<span class="doux petit">${sous}</span>` : ''}</span></button></li>`;
  ouvreFeuille(G.uid ? 'Pour ce repas' : 'Accompagnements', `<p class="fort nomplat">${esc(r.nom)}</p>${G.uid ? '<p class="doux petit" style="margin-top:4px">Ce choix vaut pour ce repas seulement. La fiche du plat ne change pas.</p>' : ''}
${idees.length ? `<p class="leg" style="margin-top:16px">D'après le titre</p><div class="puces">${idees.map((n) => `<button class="puce trait" data-a="garnNeuf" data-v="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}
<ul style="margin:12px 0 0">${G.neufs.map((n) => ligne(true, 'garnOteNeuf', n, n, 'Nouvelle fiche')).join('')}${l.map((g) => ligne(G.pris.has(g.id), 'garnCoche', g.id, g.nom, M.vraisIngredients(g.ingredients).length ? '' : 'Ingrédients à ajouter')).join('')}</ul>
<form data-form="garniture" style="display:flex;gap:8px;margin-top:16px" autocomplete="off"><input name="nom" aria-label="Nouvel accompagnement" placeholder="Autre : rougail, lentilles…" enterkeyhint="done"><button class="r fond" style="width:50px;height:50px" aria-label="Ajouter cet accompagnement">${I.plus}</button></form>
<button class="b p" style="margin-top:18px" data-a="garnOui">Enregistrer</button>`);
}
let P = null;
function feuillePrepare(r, h = null) {
  P = h ? { ...h } : { id: null, recipeId: r.id, date: M.isoJour(), portions: portionsVues[r.id] || r.portions, note: null, commentaire: '' };
  ouvreFeuille(h ? 'Modifier cette préparation' : 'Je l’ai préparée', `<form data-form="prepare"><p class="fort nomplat">${esc(h ? nomH(h) : r.nom)}</p><label class="ch"><span>Date</span><input type="date" name="date" value="${P.date}" max="${M.isoJour()}" required></label><div class="ch ligne"><span style="margin:0">Pour</span><span id="pp">${pas(pers(P.portions), 'pMoins', 'pPlus')}</span></div><div class="ch"><span>Note (facultatif)</span><span id="pn" style="margin:0">${etoiles(P.note, 'pNote')}</span></div><label class="ch"><span>Commentaire (facultatif)</span><textarea name="commentaire">${esc(P.commentaire)}</textarea></label><button class="b p" style="margin-top:18px">Enregistrer</button>${h ? `<button type="button" class="b nu" style="color:#9B1C1C;margin-top:8px" data-a="oteEntree" data-v="${h.id}">Retirer de l'historique</button>` : ''}</form>`);
}
function feuilleProduit(p) {
  ouvreFeuille(p ? 'Modifier le produit' : 'Ajouter un produit', `<form data-form="produit" data-v="${p?.id || ''}"><label class="ch"><span>Produit</span><input name="nom" value="${esc(p?.nom)}" required autocomplete="off"></label><div class="duo"><label class="ch"><span>Quantité</span><input name="q" inputmode="decimal" value="${p?.q == null ? '' : M.fmtNombre(p.q)}"></label><label class="ch"><span>Unité</span><select name="u">${options(M.UNITES, p?.u || 'g')}</select></label></div><label class="ch"><span>Rayon</span><select name="rayon">${options(M.RAYONS, p?.rayon, 'Choisir automatiquement')}</select></label><label class="ch"><span>Date de péremption (facultatif)</span><input type="date" name="peremption" value="${p?.peremption || ''}"></label><p class="erreur" id="errQ" hidden style="margin-top:10px">Cette quantité n'est pas un nombre.</p><button class="b p" style="margin-top:20px">Enregistrer</button></form>${p ? `<div class="duo" style="margin-top:12px"><button class="b" data-a="epuise" data-v="${p.id}">Marquer épuisé</button><button class="b nu" style="color:#9B1C1C" data-a="oteProduit" data-v="${p.id}">Supprimer</button></div>` : ''}`);
}
function feuilleArticle(l, a) {
  const qs = a.qs.length ? a.qs : [{ q: null, u: '' }];
  ouvreFeuille('Modifier le produit', `<form data-form="modArticle" data-l="${l.id}" data-v="${a.id}"><label class="ch"><span>Produit</span><input name="nom" value="${esc(a.nom)}" required></label>${qs.map((x) => `<div class="duo"><label class="ch"><span>Quantité</span><input name="q" inputmode="decimal" value="${x.q == null ? '' : M.fmtNombre(x.q)}"></label><label class="ch"><span>Unité</span><select name="u">${options(M.UNITES, x.u)}</select></label></div>`).join('')}<label class="ch"><span>Rayon</span><select name="rayon">${options(M.RAYONS, M.rayonDe(a.nom, a.rayon))}</select></label><p class="erreur" id="errQ" hidden style="margin-top:10px">Cette quantité n'est pas un nombre.</p>${a.pour.length ? `<p class="doux petit" style="margin-top:14px">Pour : ${esc(a.pour.join(', '))}${a.sansQ && a.qs.length ? '. Une recette ne précise pas la quantité.' : ''}</p>` : ''}<button class="b p" style="margin-top:18px">Enregistrer</button><button type="button" class="b nu" style="color:#9B1C1C;margin-top:8px" data-a="oteArticle" data-l="${l.id}" data-v="${a.id}">Retirer de la liste</button></form>`);
}
const menuB = (l) => `<div class="pile">${l.filter(Boolean).map(([t, a, d = '', c = '']) => `<button class="b ${c}" data-a="${a}" ${d}>${t}</button>`).join('')}</div>`;

// ================= sauvegarde =================
async function donneesSauvegarde(avecPhotos, avecVideos) {
  const donnees = {}; for (const t of DB.TABLES) if (!LOURDS.has(t)) donnees[t] = await DB.litTout(t);
  donnees.meta = donnees.meta.filter((m) => !LOCAUX.has(m.id));
  const ids = [...new Set(donnees.recipes.flatMap(M.photosDe))]; const fichiers = []; const photosJ = []; const videosJ = [];
  if (avecPhotos) for (const id of ids) { const p = await DB.lit('photos', id); if (!p) continue; photosJ.push({ id, fichier: `photos/${id}.jpg` }); fichiers.push({ nom: `photos/${id}.jpg`, data: new Uint8Array(p.data) }); }
  let manqueV = 0; if (avecVideos) for (const v of toutesVideos()) { const b = await litVideo(v); if (!b) { manqueV++; continue; } const nom = `videos/${v.videoId}.${v.mime.includes('quicktime') ? 'mov' : v.mime.includes('webm') ? 'webm' : 'mp4'}`; videosJ.push({ id: v.videoId, fichier: nom }); fichiers.push({ nom, data: b }); }
  const j = { format: M.FORMAT, version: M.VERSION_DONNEES, exporteLe: new Date().toISOString(), compte: { recettes: donnees.recipes.length, preparations: donnees.history.length, photos: photosJ.length, videos: videosJ.length }, donnees, photos: photosJ, videos: videosJ };
  return { j, fichiers, manqueP: avecPhotos ? ids.length - photosJ.length : 0, manqueV };
}
const nomFichier = (x) => `sterehi-${M.isoJour()}.${x}`;
let pret = null;
async function prepareSauvegarde(zip, avecVideos = false) {
  if (avecVideos && poidsVideos() > 1000 * 1048576) throw new NonEnregistre('Vos vidéos dépassent 1000 Mo, trop pour une seule archive. Faites la sauvegarde sans vidéos : les originales restent dans votre photothèque si vous les y gardez.');
  ouvreFeuille('Préparation de la sauvegarde', '<p class="doux">Lecture et vérification en cours…</p>');
  const instant = Date.now(); const { j, fichiers, manqueP, manqueV } = await donneesSauvegarde(zip, avecVideos); const nv = toutesVideos().length; const texte = JSON.stringify(j, null, 1); let blob;
  if (zip) {
    if (manqueP || manqueV) dit(`${[manqueP && pl(manqueP, 'photo'), manqueV && pl(manqueV, 'vidéo')].filter(Boolean).join(' et ')} : contenu introuvable dans l'application.`, true);
    blob = await M.creeZip([{ nom: 'donnees.json', data: new TextEncoder().encode(texte) }, ...fichiers]);
    // On relit l'archive terminée : chaque fichier est contrôlé avant d'annoncer quoi que ce soit.
    const m = await M.litZip(blob); const relu = M.verifieSauvegarde(JSON.parse(await m.get('donnees.json').text()));
    if (relu.recipes.length !== S.recipes.size || relu.history.length !== S.history.size || m.size !== fichiers.length + 1) throw new NonEnregistre("La vérification de l'archive a échoué. Rien n'a été sauvegardé.");
  } else {
    blob = new Blob([texte], { type: 'application/json' });
    if (M.verifieSauvegarde(JSON.parse(await blob.text())).recipes.length !== S.recipes.size) throw new NonEnregistre("La vérification a échoué. Rien n'a été sauvegardé.");
  }
  pret = { f: new File([blob], nomFichier(zip ? 'zip' : 'json'), { type: blob.type }), instant, zip };
  ouvreFeuille('Archive prête', `<p>${pl(j.compte.recettes, 'recette')}, ${pl(j.compte.preparations, 'préparation')}${zip ? ', ' + pl(j.compte.photos, 'photo') : ', sans les photos'}${j.compte.videos ? ', ' + pl(j.compte.videos, 'vidéo') : ''}. Contenu relu et vérifié.</p>${nv && !avecVideos ? `<p class="fort" style="margin-top:8px">${nv > 1 ? 'Vos ' + nv + ' vidéos ne sont pas incluses' : 'Votre vidéo n’est pas incluse'}.</p>` : ''}<p class="doux petit" style="margin:8px 0 18px">${pret.f.name}, ${M.fmtNombre(Math.max(0.01, blob.size / 1048576))} Mo</p><button class="b p" data-a="partage">Enregistrer dans Fichiers</button><p class="doux petit" style="margin-top:12px">Dans le menu qui s'ouvre, choisissez « Enregistrer dans Fichiers », puis iCloud Drive.</p>`);
}
async function partage() {
  const { f } = pret; let ok = true;
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') ok = false; else telecharge(f); } } else telecharge(f);
  if (!ok) { dit("La sauvegarde n'a pas été enregistrée."); return; }
  if (await demande({ titre: 'Voyez-vous le fichier dans Fichiers ?', texte: `L'application ne peut pas le contrôler à votre place. Ouvrez Fichiers et cherchez « ${f.name} ».`, oui: 'Oui, il y est', non: 'Non, pas encore' })) {
    if (pret.zip || ![...S.recipes.values()].some((r) => M.photosDe(r).length)) await metMeta('derniereSauvegarde', pret.instant);
    fermeFeuille(); affiche(); dit('Sauvegarde confirmée');
  }
}
function telecharge(f) { const u = URL.createObjectURL(f); const a = document.createElement('a'); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
async function litFichier() {
  const f = await choisitFichier('.zip,.json,application/zip,application/json'); if (!f) return null;
  const o = new Uint8Array(await f.slice(0, 2).arrayBuffer()); let m = new Map(); let j;
  try {
    if (o[0] === 0x50 && o[1] === 0x4b) { m = await M.litZip(f); const k = [...m.keys()].filter((x) => x.endsWith('.json')); const n = k.find((x) => x.endsWith('donnees.json')) || k[0]; if (!n) throw new Error("L'archive ne contient pas de données."); j = JSON.parse(await m.get(n).text()); const base = n.slice(0, n.lastIndexOf('/') + 1); if (base) m = new Map([...m].map(([a, b]) => [a.startsWith(base) ? a.slice(base.length) : a, b])); } else j = JSON.parse(await f.text());
  } catch (e) { throw new NonEnregistre(e instanceof SyntaxError ? 'Ce fichier est illisible. Rien n’a été modifié.' : e.message + ' Rien n’a été modifié.'); }
  return { j, m };
}
async function restaure() {
  const x = await litFichier(); if (!x) return; let d; try { d = M.verifieSauvegarde(x.j); } catch (e) { throw new NonEnregistre(e.message + ' Rien n’a été modifié.'); }
  const ph = (Array.isArray(x.j.photos) ? x.j.photos : []).filter((p) => p && x.m.has(p.fichier)); const vi = (Array.isArray(x.j.videos) ? x.j.videos : []).filter((v) => v && x.m.has(v.fichier)); const presV = new Set((await DB.litCles('videos')).map((k) => k.split(':')[0])); const perdues = new Set(d.recipes.flatMap(M.videosDe).map((v) => v.videoId).filter((id) => !presV.has(id) && !vi.some((v) => String(v.id) === id))).size; const le = new Date(x.j.exporteLe); const date = Number.isNaN(le.getTime()) ? '' : ' du ' + jourLong(M.isoJour(le));
  if (!await demande({ titre: 'Remplacer votre carnet ?', texte: `Sauvegarde${date} : ${pl(d.recipes.length, 'recette')}, ${pl(d.history.length, 'préparation')}, ${pl(ph.length, 'photo')}${vi.length ? ', ' + pl(vi.length, 'vidéo') : ''}.${perdues ? `\n\n${perdues > 1 ? perdues + ' vidéos ne sont' : 'Une vidéo n’est'} ni dans cette sauvegarde ni sur cet iPhone. Il faudra ${perdues > 1 ? 'les' : 'la'} rajouter.` : ''}\n\n${S.recipes.size ? `Votre carnet actuel (${pl(S.recipes.size, 'recette')}, ${pl(S.history.size, 'préparation')}) sera remplacé entièrement. Si vous n'êtes pas sûre, faites d'abord une sauvegarde.` : 'Votre carnet actuel est vide.'}`, oui: 'Remplacer par cette sauvegarde', danger: S.recipes.size > 0 })) return;
  ouvreFeuille('Restauration en cours', '<p class="doux">Ne fermez pas l’application…</p>');
  const dv = new Map(d.recipes.flatMap(M.videosDe).map((v) => [v.videoId, v])); for (const v of vi) { const id = String(v.id); if (dv.has(id) && !presV.has(id)) await ecritVideo(id, x.m.get(v.fichier)); }
  const nouvelles = []; for (const p of ph) { const q = await preparePhotoBrute(x.m.get(p.fichier)); nouvelles.push({ ...q, id: String(p.id) }); }
  const garde = new Set(nouvelles.map((p) => p.id)); const utiles = new Set(d.recipes.flatMap(M.photosDe)); const presentes = await DB.litCles('photos');
  // Avec un fichier sans photos, celles qui sont déjà ici et encore utilisées restent en place.
  const ops = [...presentes.filter((id) => !utiles.has(id) && !garde.has(id)).map((id) => ({ t: 'photos', ote: id })), ...nouvelles.map((p) => ({ t: 'photos', met: p }))];
  const dispo = new Set([...garde, ...presentes]); d.recipes.forEach((r) => { if (r.photoId && !dispo.has(r.photoId)) r.photoId = null; });
  const loc = [...S.meta.values()].filter((m) => LOCAUX.has(m.id) && !['brouillon', 'cuisine'].includes(m.id));
  for (const t of DB.TABLES) if (!LOURDS.has(t)) { ops.push({ t, vide: true }); (t === 'meta' ? [...d.meta.filter((m) => !LOCAUX.has(m.id)), ...loc] : d[t]).forEach((v) => ops.push({ t, met: v })); }
  await enregistre(ops); M.apprend(meta('rayons', {})); enCours.clear(); await nettoieVideos().catch(() => {}); [...urls.keys()].forEach((k) => oublie(k.replace(/\+$/, ''))); E = null; portionsVues = {};
  const n = (await DB.litCles('recipes')).length; const np = (await DB.litCles('photos')).length; if (n !== d.recipes.length) throw new NonEnregistre('La vérification après restauration a échoué. Réessayez.');
  fermeFeuille(); va('accueil'); affiche(false); dit(`Carnet restauré : ${pl(n, 'recette')}, ${pl(np, 'photo')}`);
}
async function preparePhotoBrute(b) { // photo déjà réduite : on garde l'original tel quel
  const p = await preparePhoto(new Blob([b], { type: 'image/jpeg' })); return { ...p, data: await b.arrayBuffer() };
}

// ================= importation =================
let IMP = null;
function apercuImport(entrees, m = new Map()) {
  const par = new Map([...S.recipes.values()].map((r) => [(M.estAccompagnement(r) ? 'a:' : '') + M.norm(r.nom), r])); const vus = new Map(); const nouv = []; const conn = [];
  for (const e of entrees) {
    const nom = String(e.nom ?? '').trim(); if (!nom) continue; const k = (e.genre === 'accompagnement' ? 'a:' : '') + M.norm(nom); const sem = [].concat(e.semaines ?? e.semaine ?? []).map(Number).filter((x) => x >= 1 && x <= 4);
    if (vus.has(k)) { vus.get(k).sem.push(...sem); continue; }
    const ex = par.get(k); const x = { e: { ...e, nom }, sem, ex }; vus.set(k, x); (ex ? conn : nouv).push(x);
  }
  if (!nouv.length && !conn.length) { dit('Aucun titre trouvé.', true); return; }
  IMP = { l: [...vus.values()], m }; const s = [1, 2, 3, 4].map((i) => [i, IMP.l.filter((x) => x.sem.includes(i)).length]).filter((x) => x[1]); const hors = IMP.l.filter((x) => !x.sem.length).length;
  ouvreFeuille('Vérifiez avant d’importer', `<p><b>${pl(nouv.length, 'nouvelle recette', 'nouvelles recettes')}</b>${conn.length ? `, ${conn.length > 1 ? conn.length + ' déjà présentes, dont seuls les champs vides seront' : 'une déjà présente, dont seuls les champs vides seront'} complétés` : ''}.</p><p class="doux" style="margin-top:6px">${[...s.map(([i, n]) => `Semaine ${i} : ${n}`), hors ? `Hors semaines : ${hors}` : ''].filter(Boolean).join(', ')}</p>${s.some((x) => x[1] !== 14) ? '<p class="fort petit" style="margin-top:6px">Toutes les semaines n’ont pas exactement 14 plats. C’est permis, vérifiez juste qu’il ne manque rien.</p>' : ''}<ul style="margin:14px 0;max-height:42vh;overflow:auto">${IMP.l.map((x) => `<li class="rang" style="min-height:44px"><span class="g nomplat">${esc(x.e.nom)}</span><span class="doux petit">${x.sem.length ? 'Sem. ' + [...new Set(x.sem)].join(', ') : ''}${x.ex ? ' déjà là' : ''}</span></li>`).join('')}</ul><p class="doux petit" style="margin-bottom:14px">Protéine et accompagnement sont devinés d'après le titre quand ils manquent. Vous pourrez les corriger.</p><button class="b p" data-a="importe">Importer</button>`);
}
async function importe() {
  const { l, m } = IMP; ouvreFeuille('Importation en cours', '<p class="doux">Un instant…</p>'); const ops = []; const sem = new Map([1, 2, 3, 4].map((i) => [i, [...S.weeks.get(i).slots]])); let n = 0;
  for (const { e, sem: w, ex } of l) {
    const d = M.devineDuTitre(e.nom); const x = M.normRecette({ ...e, id: null, photoId: null, medias: [].concat(e.liens ?? []).map((l) => ({ type: 'lien', ...(typeof l === 'string' ? { url: l } : l) })), portions: e.portions ?? (ex ? ex.portions : reglage('portions')) });
    if (!x.proteine) x.proteine = d.proteine; if (!x.accompagnements.length) x.accompagnements = d.accompagnements; if (!x.cuissons.length) x.cuissons = d.cuissons;
    let r = x; if (ex) { r = { ...ex }; const avaitIng = ex.ingredients.length > 0; const connus = new Set((ex.medias || []).map((m) => m.url)); const neufs = x.medias.filter((m) => !connus.has(m.url)); if (neufs.length) r.medias = [...(ex.medias || []), ...neufs]; for (const k of ['description', 'prep', 'cuisson', 'difficulte', 'categorie', 'proteine', 'accompagnements', 'legumes', 'cuissons', 'ingredients', 'etapes', 'notes']) { const v = r[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) r[k] = x[k]; } if (!avaitIng && x.ingredients.length) r.portions = x.portions; } else n++;
    if (e.photo && !r.photoId && m.has(e.photo)) { const p = await preparePhoto(new Blob([m.get(e.photo)])); ops.push({ t: 'photos', met: p }); r.photoId = p.id; }
    ops.push({ t: 'recipes', met: { ...r, modifieLe: Date.now() } }); for (const i of new Set(w)) if (!sem.get(i).includes(r.id)) sem.get(i).push(r.id);
  }
  for (const [id, slots] of sem) ops.push({ t: 'weeks', met: { id, slots } });
  await enregistre(ops); IMP = null; fermeFeuille(); va(sem.get(1).length ? 'semaines/1' : 'recettes'); dit(`${pl(n, 'recette ajoutée', 'recettes ajoutées')}${l.length > n ? ', ' + (l.length - n) + ' complétées' : ''}`);
}

// ================= actions =================
let tBrouillon; const poseBrouillon = () => { if (E) E.modifie = true; clearTimeout(tBrouillon); tBrouillon = setTimeout(() => { if (E) metMeta('brouillon', { cle: E.cle, r: E.r, semaines: E.semaines, orig: E.orig, origSem: E.origSem }).catch(() => {}); }, 400); };
const sansBrouillon = async () => { clearTimeout(tBrouillon); E = null; if (S.meta.has('brouillon')) await enregistre([{ t: 'meta', ote: 'brouillon' }]); };
const bascule = (l, x) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
const metSemaine = (id, slots) => ({ t: 'weeks', met: { id: Number(id), slots } });
const rafraichit = () => { if (route().n === 'recettes' && $('#resultats')) { $('#resultats').innerHTML = resultats(); photos($('#resultats')); barre('recettes'); } else affiche(); };

const A = {
  oui: () => question.close('oui'), non: () => question.close('non'), fermer: fermeFeuille,
  async retour(d) { if (d.v === 'annule') return A.annuleEdit(); retour(d.v); },
  installVu: async () => { await metMeta('installVu', true); affiche(); }, plusTard: async () => { await metMeta('rappelVu', Date.now()); affiche(); },
  maj: () => { majVoulue = true; attenteMaj?.postMessage('installer'); },
  async chercheMaj() { const r = await navigator.serviceWorker?.getRegistration(); if (!r) { dit('Mises à jour indisponibles ici.', true); return; } try { await r.update(); } catch { dit('Pas de connexion. Réessayez plus tard.', true); return; } if (!r.installing && !r.waiting) dit("L'application est à jour"); else dit('Nouvelle version en cours de téléchargement'); },
  // recettes
  voirFiltre(d) { A.razFiltres(); F.statuts = [d.v]; va('recettes'); }, razFiltres() { F.q = ''; for (const k of ['proteines', 'accompagnements', 'cuissons', 'durees', 'statuts']) F[k] = []; },
  sansFiltre() { A.razFiltres(); affiche(); }, sansFiltreF() { const q = F.q; A.razFiltres(); F.q = q; feuilleFiltres(); }, filtres: feuilleFiltres,
  filtre(d) { const [k, x] = d.v.split('|'); F[k] = bascule(F[k], x); affiche(); }, filtreF(d) { const [k, x] = d.v.split('|'); F[k] = bascule(F[k], x); feuilleFiltres(); },
  async choisir(d) {
    const r = S.recipes.get(d.id); const c = nbChoisi(d.id);
    if (!c) { await ajouteSelection([r]); rafraichit(); dit('Ajouté à votre sélection'); return; }
    ouvreFeuille(c > 1 ? `Choisi ${c} fois` : 'Déjà dans votre sélection', `<p class="fort nomplat" style="margin-bottom:16px">${esc(r.nom)}</p>` + menuB([['Ajouter une fois de plus', 'encore', `data-id="${r.id}"`, 'p'], [c > 1 ? 'Retirer une fois' : 'Retirer de la sélection', 'enMoins', `data-id="${r.id}"`]]));
  },
  async encore(d) { await ajouteSelection([S.recipes.get(d.id)]); fermeFeuille(); rafraichit(); },
  async enMoins(d) { const s = selection(); const i = s.items.map((x) => x.recipeId).lastIndexOf(d.id); await metSelection({ ...s, items: s.items.filter((_, k) => k !== i) }); fermeFeuille(); rafraichit(); },
  async favori(d) { const r = S.recipes.get(d.id); await metRecette(r, { favori: !r.favori }); affiche(); dit(r.favori ? 'Retiré des favoris' : 'Ajouté aux favoris'); },
  async noteFiche(d) { const r = S.recipes.get(d.id); const n = Number(d.v); await metRecette(r, { note: r.note === n ? null : n }); affiche(); },
  portion(d, k) { const r = S.recipes.get(d.id); portionsVues[d.id] = Math.min(50, Math.max(1, (portionsVues[d.id] || r.portions) + k)); affiche(); }, portMoins: (d) => A.portion(d, -1), portPlus: (d) => A.portion(d, 1),
  menuFiche(d) { const r = S.recipes.get(d.id); const x = `data-id="${r.id}"`; ouvreFeuille('Cette recette', menuB([['Modifier', 'modifier', x, 'p'], [r.photoId ? 'Changer la photo' : 'Ajouter une photo', 'photoChoix', x], r.photoId && ['Retirer la photo', 'photoOte', x], ['Dupliquer', 'duplique', x], r.archive ? ['Désarchiver', 'desarchive', x] : ['Archiver', 'archive', x], ['Supprimer définitivement', 'supprime', x, 'nu']])); },
  modifier(d) { fermeFeuille(); va('editer/' + d.id); },
  photo(d) { const r = S.recipes.get(d.id); if (!r.photoId) return A.photoChoix(d); const x = `data-id="${r.id}"`; ouvreFeuille('Photo du plat', menuB([['Choisir une autre photo', 'photoChoix', x, 'p'], ['Retirer la photo', 'photoOte', x]])); },
  async photoChoix(d) {
    const f = await choisitFichier('image/*'); if (!f) return; dit('Préparation de la photo…'); const p = await preparePhoto(f); const r = S.recipes.get(d.id);
    await enregistre([{ t: 'photos', met: p }, ...otePhotos([r.photoId], r.id), { t: 'recipes', met: { ...r, photoId: p.id, modifieLe: Date.now() } }]);
    const relu = await DB.lit('photos', p.id); if (relu?.data.byteLength !== p.data.byteLength) throw new NonEnregistre("La photo n'a pas été enregistrée correctement. Réessayez."); if (r.photoId) oublie(r.photoId); fermeFeuille(); affiche(); dit('Photo enregistrée');
  },
  async photoOte(d) { const r = S.recipes.get(d.id); if (!await demande({ titre: 'Retirer cette photo ?', texte: 'Elle sera effacée de l’application. L’original reste dans votre photothèque.', oui: 'Retirer la photo', danger: true })) return; await enregistre([...otePhotos([r.photoId], r.id), { t: 'recipes', met: { ...r, photoId: null, modifieLe: Date.now() } }]); oublie(r.photoId); fermeFeuille(); affiche(); },
  async duplique(d) { const r = S.recipes.get(d.id); const n = { ...structuredClone(r), id: M.uid(), nom: r.nom + ' (copie)', favori: false, famille: false, note: null, archive: false, creeLe: Date.now(), modifieLe: Date.now() }; const ops = []; if (r.photoId) { const p = await DB.lit('photos', r.photoId); if (p) { n.photoId = M.uid(); ops.push({ t: 'photos', met: { ...p, id: n.photoId } }); } else n.photoId = null; } await enregistre([...ops, { t: 'recipes', met: n }]); fermeFeuille(); va('fiche/' + n.id); dit('Copie créée'); },
  async archive(d) { const r = S.recipes.get(d.id); if (!await demande({ titre: 'Archiver cette recette ?', texte: `« ${r.nom} » quittera le catalogue et les suggestions. Vous pourrez la récupérer à tout moment dans Menu, Recettes archivées.`, oui: 'Archiver' })) return; await metRecette(r, { archive: true }); fermeFeuille(); affiche(); dit('Recette archivée'); },
  async desarchive(d) { await metRecette(S.recipes.get(d.id), { archive: false }); fermeFeuille(); affiche(); dit('Recette de retour dans le catalogue'); },
  async supprime(d) {
    const r = S.recipes.get(d.id); const w = semainesDe(r.id); if (!await demande({ titre: 'Supprimer définitivement ?', texte: `« ${r.nom} »${M.photosDe(r).length || M.videosDe(r).length ? ', ses photos et ses vidéos seront effacées' : ' sera effacée'}${w.length ? `, et retirée de la semaine ${w.join(' et ')}` : ''}${platsAvec(r.id).length ? `, et retirée de ${pl(platsAvec(r.id).length, 'plat')}` : ''}. Son historique de préparation est conservé. Cette action est irréversible. Pour la mettre de côté, préférez l'archiver.`, oui: 'Supprimer', danger: true })) return;
    const ops = [{ t: 'recipes', ote: r.id }, ...otePhotos(M.photosDe(r), r.id)]; for (const x of platsAvec(r.id)) ops.push({ t: 'recipes', met: { ...x, garnitures: x.garnitures.filter((g) => g !== r.id), modifieLe: Date.now() } }); const oteG = (i) => (i.garnitures?.includes(r.id) ? { ...i, garnitures: i.garnitures.filter((g) => g !== r.id) } : i); for (const s of S.weeks.values()) if (s.slots.includes(r.id)) ops.push(metSemaine(s.id, s.slots.filter((x) => x !== r.id))); for (const s of S.selections.values()) if (s.items.some((i) => i.recipeId === r.id || i.garnitures?.includes(r.id))) ops.push({ t: 'selections', met: { ...s, items: s.items.filter((i) => i.recipeId !== r.id).map(oteG) } });
    await enregistre(ops); await nettoieVideos().catch(() => {}); fermeFeuille(); va(M.estAccompagnement(r) ? 'accompagnements' : 'recettes', true); dit(M.estAccompagnement(r) ? 'Accompagnement supprimé' : 'Recette supprimée');
  },
  // accompagnements : rien n'est écrit avant « Enregistrer »
  garnitures(d) { const r = S.recipes.get(d.id); G = { id: r.id, uid: null, pris: new Set(fiches(r.garnitures).map((g) => g.id)), neufs: [] }; feuilleGarnitures(); },
  garnRepas(d) { const i = selection().items.find((x) => x.uid === d.v); const r = S.recipes.get(i.recipeId); G = { id: r.id, uid: i.uid, pris: new Set(fiches(M.garnituresDe(i, r)).map((g) => g.id)), neufs: [] }; feuilleGarnitures(); },
  garnCoche(d) { if (G.pris.has(d.v)) G.pris.delete(d.v); else G.pris.add(d.v); feuilleGarnitures(); },
  garnNeuf(d) { const c = M.cleNom(d.v); const ex = accompagnements().find((g) => M.cleNom(g.nom) === c); if (ex) G.pris.add(ex.id); else if (!G.neufs.some((n) => M.cleNom(n) === c)) G.neufs.push(d.v); feuilleGarnitures(); },
  garnOteNeuf(d) { G.neufs = G.neufs.filter((n) => n !== d.v); feuilleGarnitures(); },
  async garnOui() {
    const tape = $('#feuille [name=nom]')?.value; if (tape?.trim()) formulaires.garniture($('#feuille form')); // nom tapé mais pas encore validé
    const ops = G.neufs.map((nom) => ({ t: 'recipes', met: M.normRecette({ nom, genre: 'accompagnement', portions: reglage('portions') }) })); const ids = [...G.pris, ...ops.map((o) => o.met.id)]; const r = S.recipes.get(G.id);
    if (G.uid) { const s = selection(); const memes = JSON.stringify([...ids].sort()) === JSON.stringify([...(r.garnitures || [])].sort()); await metSelection({ ...s, items: s.items.map((i) => { if (i.uid !== G.uid) return i; const { garnitures, ...reste } = i; return memes ? reste : { ...reste, garnitures: ids }; }) }, ops); } else await enregistre([...ops, { t: 'recipes', met: { ...r, garnitures: ids, modifieLe: Date.now() } }]);
    const vides = fiches(ids).filter((g) => !M.vraisIngredients(g.ingredients).length).length; fermeFeuille(); affiche(); dit(vides ? 'Enregistré. Pensez à leurs ingrédients' : 'Accompagnements enregistrés');
  },
  ingredients(d) {
    const r = S.recipes.get(d.id); const b = texteIngr.get(d.id); const t = b?.t ?? M.texteIngredients(r.ingredients);
    ouvreFeuille('Ingrédients', `<form data-form="ingredients" data-id="${r.id}" novalidate><label class="ligne"><span>Quantités pour combien de personnes ?</span><input name="p" data-i="ingredients" inputmode="numeric" style="width:76px;text-align:center" value="${esc(b?.p ?? r.portions)}"></label><p class="doux petit" style="margin:12px 0 10px">Un ingrédient par ligne, avec sa quantité au début.</p>${puceParties('#tIngr')}<textarea id="tIngr" name="t" data-i="ingredients" aria-label="Ingrédients de la recette" style="min-height:40vh" placeholder="600 g de poulet&#10;2 oignons&#10;1 c. à soupe d'huile&#10;Sel">${esc(t)}</textarea><p class="doux petit" id="nbIngr" aria-live="polite" style="margin:6px 0 14px;min-height:21px">${nbIngr(t)}</p><button class="b p">Enregistrer les ingrédients</button><button type="button" class="b nu" data-a="modifier" data-id="${r.id}">Modifier case par case</button></form>`);
  },
  partie(d) {
    const z = $(d.cible); const t = z.value; const nom = d.v || 'Nom de la partie'; const bloc = nom + ' :\n'; let p = curseur?.id === z.id ? curseur.p : t.length;
    const deb = t.lastIndexOf('\n', p - 1) + 1; let fin = t.indexOf('\n', p); if (fin < 0) fin = t.length; p = p === deb ? deb : fin; // au début d'une ligne : avant elle, sinon après
    const av = t.slice(0, p).replace(/\s+$/, ''); const ap = t.slice(p).replace(/^\s+/, ''); const tete2 = av ? av + '\n\n' : ''; z.value = tete2 + bloc + ap; z.dispatchEvent(new Event('input', { bubbles: true })); z.focus();
    if (d.v) z.setSelectionRange(tete2.length + bloc.length, tete2.length + bloc.length); else z.setSelectionRange(tete2.length, tete2.length + nom.length);
  },
  etapes(d) {
    const r = S.recipes.get(d.id); const t = texteEtapes.get(d.id) ?? M.texteEtapes(r.etapes);
    ouvreFeuille('Étapes de la recette', `<form data-form="etapes" data-id="${r.id}"><p class="doux petit" style="margin-bottom:10px">Une étape par ligne. Les numéros s'ajoutent tout seuls.</p>${puceParties('#tEtapes', r.ingredients)}<textarea id="tEtapes" name="t" data-i="etapes" aria-label="Étapes de la recette" style="min-height:46vh" placeholder="Couper les oignons&#10;Faire revenir la viande&#10;Laisser mijoter 30 minutes">${esc(t)}</textarea><p class="doux petit" id="nbEtapesF" aria-live="polite" style="margin:6px 0 14px;min-height:21px">${nbEtapes(t)}</p><button class="b p">Enregistrer les étapes</button></form>`);
  },
  // photos et vidéos
  mediaAjout(d) { const x = `data-id="${d.id}"`; ouvreFeuille('Ajouter un contenu', menuB([['Des photos', 'medPhotos', x, 'p'], ['Une vidéo de l’iPhone', 'medVideo', x], ['Un lien vidéo ou recette', 'medLien', x]]) + `<p class="doux petit" style="margin-top:14px">Un lien ne prend presque pas de place. Une vidéo importée est copiée dans l'application, jusqu'à ${VIDEO_MAX / 1048576} Mo.</p>`); },
  async medPhotos(d) {
    const l = await choisitFichier('image/*', true); if (!l?.length) return; let n = 0; let ko = 0;
    for (const f of l) {
      ouvreFeuille('Ajout des photos', `<p class="doux">Photo ${n + ko + 1} sur ${l.length}…</p>`); let p; try { p = await preparePhoto(f); } catch { ko++; continue; }
      const r = S.recipes.get(d.id); await enregistre([{ t: 'photos', met: p }, { t: 'recipes', met: { ...r, medias: [...(r.medias || []), { id: M.uid(), type: 'photo', titre: '', photoId: p.id, ajouteLe: Date.now() }], modifieLe: Date.now() } }]);
      if ((await DB.lit('photos', p.id))?.data.byteLength !== p.data.byteLength) throw new NonEnregistre("Une photo n'a pas été enregistrée correctement. Réessayez."); n++;
    }
    fermeFeuille(); affiche(); dit([n && pl(n, 'photo ajoutée', 'photos ajoutées'), ko && pl(ko, 'image illisible', 'images illisibles')].filter(Boolean).join(', '), !n);
  },
  async medVideo(d) {
    const f = await choisitFichier('video/*'); if (!f) return;
    if (f.size > VIDEO_MAX) { await demande({ titre: 'Cette vidéo est trop lourde', texte: `Elle fait ${mo(f.size)}, la limite est de ${VIDEO_MAX / 1048576} Mo. Raccourcissez-la dans l'app Photos, ou ajoutez plutôt un lien.`, oui: 'D’accord', non: '' }); return; }
    const e = await navigator.storage?.estimate?.().catch(() => null); if (e?.quota && e.quota - e.usage < f.size * 1.2) throw new NonEnregistre("Il n'y a pas assez de place sur l'iPhone pour cette vidéo.");
    if (f.size > 40 * 1048576 && !await demande({ titre: `Ajouter ${mo(f.size)} ?`, texte: `Cette vidéo sera copiée dans l'application, en plus de l'original dans votre photothèque. Vos vidéos occupent déjà ${toutesVideos().length ? mo(poidsVideos()) : '0 Mo'}.`, oui: 'Ajouter la vidéo' })) return;
    ouvreFeuille('Ajout de la vidéo', '<p class="doux" id="suivi">Lecture de la vidéo…</p>'); const x = await examineVideo(f); if (x.illisible) throw new NonEnregistre("Cette vidéo n'a pas pu être lue. Rien n'a été ajouté.");
    const id = M.uid(); await ecritVideo(id, f, (n) => { const s = $('#suivi'); if (s) s.textContent = `Enregistrement : ${n} %. Gardez l’application ouverte.`; });
    const r = S.recipes.get(d.id); const m = { id: M.uid(), type: 'video', titre: '', videoId: id, photoId: x.vignette?.id || null, mime: /^video\//.test(f.type) ? f.type.split(';')[0] : 'video/mp4', taille: f.size, duree: x.duree, ajouteLe: Date.now() };
    try { await enregistre([...(x.vignette ? [{ t: 'photos', met: x.vignette }] : []), { t: 'recipes', met: { ...r, medias: [...(r.medias || []), m], modifieLe: Date.now() } }]); } finally { enCours.delete(id); }
    fermeFeuille(); affiche(); dit(`Vidéo enregistrée, ${mo(f.size)}`);
  },
  medLien: (d) => feuilleLien(d.id), lien: (d) => feuilleLien(d.id, d.v), media: (d) => voirMedia(d.id, d.v),
  async medOte(d) {
    const r = S.recipes.get(d.id); const m = r.medias.find((x) => x.id === d.v); const t = { photo: ['Retirer cette photo ?', 'Elle sera effacée de l’application. L’original reste dans votre photothèque si vous l’y avez gardé.'], video: ['Retirer cette vidéo ?', 'Elle sera effacée de l’application. L’original reste dans votre photothèque si vous l’y avez gardé.'], lien: ['Retirer ce lien ?', m.url] }[m.type];
    if (!await demande({ titre: t[0], texte: t[1], oui: 'Retirer', danger: true })) return; const reste = r.medias.filter((x) => x.id !== m.id); const n = { ...r, medias: reste, modifieLe: Date.now() }; const garde = new Set(M.photosDe(n));
    await enregistre([{ t: 'recipes', met: n }, ...otePhotos([m.photoId].filter((x) => x && !garde.has(x)), r.id)]); if (m.type === 'video') await nettoieVideos().catch(() => {}); fermeFeuille(); affiche(); dit('Retiré de la recette');
  },
  async medPrincipale(d) {
    const r = S.recipes.get(d.id); const m = r.medias.find((x) => x.id === d.v); const p = await DB.lit('photos', m.photoId); if (!p) throw new NonEnregistre('Cette photo est introuvable.');
    // L'ancienne photo principale n'est pas perdue : elle prend la place de celle-ci.
    const medias = r.photoId ? r.medias.map((x) => (x.id === m.id ? { ...x, photoId: r.photoId } : x)) : r.medias.filter((x) => x.id !== m.id);
    await metRecette(r, { photoId: m.photoId, medias }); fermeFeuille(); affiche(); scrollTo(0, 0); dit('Photo principale changée');
  },
  // saisie
  ePuce(d) { const [k, x] = d.v.split('|'); E.r[k] = bascule(E.r[k], x); poseBrouillon(); affiche(); }, eSemaine(d) { E.semaines = bascule(E.semaines, Number(d.v)); poseBrouillon(); affiche(); },
  ajPartie() { E.r.ingredients.push({ nom: 'Nouvelle partie :', q: '', u: '', rayon: 'Autres' }); poseBrouillon(); affiche(); const i = $(`[data-titre="${E.r.ingredients.length - 1}"]`); i?.focus(); i?.select(); },
  ajIng() { E.r.ingredients.push({ nom: '', q: '', u: 'g', rayon: 'Autres', auto: true }); poseBrouillon(); affiche(); $(`[data-ing="${E.r.ingredients.length - 1}|q"]`)?.focus(); }, oteIng(d) { E.r.ingredients.splice(Number(d.v), 1); poseBrouillon(); affiche(); },
  collerIng() { ouvreFeuille('Coller les ingrédients', `<p class="doux" style="margin-bottom:12px">Un ingrédient par ligne, avec sa quantité.</p><textarea id="colle" style="min-height:220px" aria-label="Ingrédients" placeholder="600 g de …&#10;2 oignons&#10;20 cl de crème"></textarea><button class="b p" style="margin-top:12px" data-a="colleIngOui">Ajouter à la recette</button>`); },
  colleIngOui() { const l = $('#colle').value.split('\n').map(M.parseIngredient).filter(Boolean); E.r.ingredients = E.r.ingredients.filter((i) => i.nom.trim()).concat(l.map((i) => ({ ...i, q: i.q == null ? '' : M.fmtNombre(i.q) }))); poseBrouillon(); fermeFeuille(); affiche(); dit(`${pl(l.length, 'ingrédient ajouté', 'ingrédients ajoutés')}, vérifiez les quantités`); },
  async jeteBrouillon() { await sansBrouillon(); affiche(false); },
  async annuleEdit() { if (E && S.meta.has('brouillon') && !await demande({ titre: 'Abandonner cette saisie ?', texte: 'Vos changements ne seront pas enregistrés.', oui: 'Abandonner', non: 'Continuer la saisie', danger: true })) return; const c = E?.cle; await sansBrouillon(); retour(c && S.recipes.has(c) ? 'fiche/' + c : c === 'accompagnement' ? 'accompagnements' : 'recettes'); },
  // semaines
  semaine: (d) => va('semaines/' + d.v, true),
  slot(d) { const x = `data-s="${d.s}" data-v="${d.v}"`; const w = S.weeks.get(Number(d.s)); const i = Number(d.v); ouvreFeuille(S.recipes.get(w.slots[i]).nom, menuB([['Remplacer par une autre recette', 'slotRemplace', x, 'p'], i > 0 && ['Monter', 'slotBouge', x + ' data-p="-1"'], i < w.slots.length - 1 && ['Descendre', 'slotBouge', x + ' data-p="1"'], ['Retirer de cette semaine', 'slotOte', x]]) + `<p class="leg" style="margin-top:18px">Déplacer vers</p><div class="puces">${[1, 2, 3, 4].filter((n) => n !== w.id).map((n) => `<button class="puce" data-a="slotVers" ${x} data-p="${n}">Semaine ${n}</button>`).join('')}</div><p class="leg" style="margin-top:18px">Ajouter aussi à</p><div class="puces">${[1, 2, 3, 4].filter((n) => n !== w.id).map((n) => `<button class="puce" data-a="slotAussi" ${x} data-p="${n}">Semaine ${n}</button>`).join('')}</div><p class="doux petit" style="margin-top:16px">Retirer une recette d'une semaine ne la supprime pas du catalogue.</p>`); },
  async slotRemplace(d) { const w = S.weeks.get(Number(d.s)); fermeFeuille(); await new Promise((r) => { setTimeout(r); }); const r = await choisitRecette('Remplacer par', [w.slots[d.v]]); if (!r) return; const s = [...w.slots]; s[d.v] = r.id; await enregistre([metSemaine(d.s, s)]); affiche(); },
  async slotBouge(d) { const s = [...S.weeks.get(Number(d.s)).slots]; const i = Number(d.v); const [x] = s.splice(i, 1); s.splice(i + Number(d.p), 0, x); await enregistre([metSemaine(d.s, s)]); fermeFeuille(); affiche(); },
  async slotOte(d) { await enregistre([metSemaine(d.s, S.weeks.get(Number(d.s)).slots.filter((_, i) => i !== Number(d.v)))]); fermeFeuille(); affiche(); dit('Retirée de la semaine, toujours dans le catalogue'); },
  async slotVers(d, aussi) { const w = S.weeks.get(Number(d.s)); const id = w.slots[d.v]; const c = S.weeks.get(Number(d.p)); const ops = []; if (!c.slots.includes(id)) ops.push(metSemaine(c.id, [...c.slots, id])); if (aussi !== true) ops.push(metSemaine(w.id, w.slots.filter((_, i) => i !== Number(d.v)))); await enregistre(ops); fermeFeuille(); affiche(); dit(ops.length ? (aussi === true ? 'Ajoutée à la semaine ' : 'Déplacée vers la semaine ') + c.id : 'Déjà dans la semaine ' + c.id); },
  slotAussi: (d) => A.slotVers(d, true),
  async ajouteSemaine(d) { const w = S.weeks.get(Number(d.v)); const r = await choisitRecette('Ajouter à la semaine ' + w.id, w.slots); if (!r) return; await enregistre([metSemaine(w.id, [...w.slots, r.id])]); affiche(); },
  prendre: (d) => choix.prend(d.id), choixProt(d) { choix.prot = choix.prot === d.v ? '' : d.v; $$('[data-a=choixProt]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === choix.prot)); majChoix(); },
  // sélection
  menuRepas(d) { const i = selection().items.find((x) => x.uid === d.v); const x = `data-v="${d.v}"`; ouvreFeuille(S.recipes.get(i.recipeId).nom, `<div class="ligne" style="margin-bottom:18px"><span>Prévu pour</span>${pas(pers(i.portions), 'repasMoins', 'repasPlus', x)}</div>` + menuB([['Accompagnements de ce repas', 'garnRepas', x], ['Remplacer par un autre plat', 'repasRemplace', x], ['Ajouter ce plat une fois de plus', 'repasEncore', x], ['Retirer de la sélection', 'repasOte', x]])); },
  async repasPortions(d, k) { const s = selection(); await metSelection({ ...s, items: s.items.map((i) => (i.uid === d.v ? { ...i, portions: Math.min(50, Math.max(1, i.portions + k)) } : i)) }); affiche(); A.menuRepas(d); }, repasMoins: (d) => A.repasPortions(d, -1), repasPlus: (d) => A.repasPortions(d, 1),
  async repasOte(d) { const s = selection(); await metSelection({ ...s, items: s.items.filter((i) => i.uid !== d.v) }); fermeFeuille(); affiche(); },
  async repasEncore(d) { const s = selection(); const i = s.items.findIndex((x) => x.uid === d.v); const l = [...s.items]; l.splice(i + 1, 0, { ...l[i], uid: M.uid() }); await metSelection({ ...s, items: l }); fermeFeuille(); affiche(); },
  async repasRemplace(d) { fermeFeuille(); await new Promise((r) => { setTimeout(r); }); const r = await choisitRecette('Remplacer par'); if (!r) return; const s = selection(); await metSelection({ ...s, items: s.items.map((i) => (i.uid === d.v ? { uid: i.uid, recipeId: r.id, portions: i.portions } : i)) }); affiche(); },
  async nouvelleSelection() { if (!await demande({ titre: 'Commencer une nouvelle sélection ?', texte: `« ${selection().nom} » reste enregistrée dans vos sélections précédentes.`, oui: 'Commencer' })) return; await enregistre([{ t: 'meta', ote: 'selectionActive' }]); affiche(false); },
  ancienne(d) { const s = S.selections.get(d.v); const x = `data-v="${s.id}"`; ouvreFeuille(s.nom, `<ul style="margin-bottom:18px">${s.items.map((i) => `<li class="rang nomplat" style="min-height:44px">${esc(S.recipes.get(i.recipeId)?.nom)}</li>`).join('')}</ul>` + menuB([['Reprendre cette sélection', 'reprend', x, 'p'], ['En faire une copie', 'copieSel', x], ['Supprimer la sélection', 'oteSel', x, 'nu']])); },
  async reprend(d) { await metMeta('selectionActive', d.v); fermeFeuille(); affiche(false); }, async copieSel(d) { const s = S.selections.get(d.v); await metSelection({ ...s, id: M.uid(), nom: s.nom + ' (copie)', items: s.items.map((i) => ({ ...i, uid: M.uid() })), creeLe: Date.now() }); fermeFeuille(); affiche(false); },
  async oteSel(d) { if (!await demande({ titre: 'Supprimer cette sélection ?', texte: 'Vos recettes, vos listes de courses et votre historique ne changent pas.', oui: 'Supprimer', danger: true })) return; await enregistre([{ t: 'selections', ote: d.v }]); fermeFeuille(); affiche(); },
  // suggestions
  inspire() { J.vus = []; if (!recettes().length) return dit('Ajoutez d’abord des recettes.'); feuilleIdee(); }, autreIdee: feuilleIdee,
  idee(d) { const [k, x] = d.v.split('|'); if (x) { J[k] = bascule(J[k], x); if (k === 'avec' && x === 'Poulet' && J.avec.includes(x)) J.sans = []; if (k === 'sans' && J.sans.length) J.avec = J.avec.filter((y) => y !== x); } else J[k] = !J[k]; J.vus = []; feuilleIdee(); },
  async ideeOui(d) { await ajouteSelection([S.recipes.get(d.id)]); fermeFeuille(); affiche(); dit('Ajouté à votre sélection'); },
  varier() { if (!recettes().length) return dit('Ajoutez d’abord des recettes.'); feuilleVarier(); feuille.scrollTop = 0; }, varMoins() { V.n = Math.max(1, V.n - 1); V.l = V.l.slice(0, V.n); feuilleVarier(false); }, varPlus() { V.n = Math.min(14, V.n + 1); A.varComplete(); },
  varComplete() { const deja = [...(selection(false)?.items || []).map((i) => S.recipes.get(i.recipeId)).filter(Boolean), ...V.l]; V.l = [...V.l, ...pioche(V.n - V.l.length, deja)]; feuilleVarier(false); },
  varChange(d) { const i = Number(d.v); const deja = [...(selection(false)?.items || []).map((x) => S.recipes.get(x.recipeId)).filter(Boolean), ...V.l]; const actuel = V.l[i]; const autres = deja.filter((r) => r !== actuel); const [r] = pioche(1, autres); const ok = r && r.id !== actuel.id; if (ok) V.l[i] = r; else dit('Pas d’autre recette à proposer.'); feuilleVarier(false); if (ok) $$('#feuille li')[i]?.classList.add('neuf'); },
  varChoix(d) {
    const i = Number(d.v); const y = feuille.scrollTop; const ici = location.hash;
    const revient = (neuf) => { surFermeture = null; feuilleVarier(false); feuille.scrollTop = y; if (neuf) $$('#feuille li')[i]?.classList.add('neuf'); };
    choix = { sauf: V.l.map((r) => r.id), prend: (id) => { V.l[i] = S.recipes.get(id); V.vus.add(id); revient(true); } };
    // Fermer sans choisir ramène à la sélection proposée, sauf si on a quitté l'écran.
    ouvreFeuille('Choisir un plat', `<p class="doux petit nomplat">À la place de : ${esc(V.l[i].nom)}</p>` + corpsChoix(), () => { if (location.hash === ici) revient(false); });
  },
  async varOui() { await ajouteSelection(V.l); fermeFeuille(); affiche(); dit(pl(V.l.length, 'plat ajouté', 'plats ajoutés')); },
  delai() { const d = reglage('delai'); const l = [15, 30, 45, 60, 90]; ouvreFeuille('À redécouvrir après', `<div class="puces">${l.map((x) => puce(x + ' jours', x === d, 'delaiOui', x)).join('')}</div><form data-form="delai"><label class="ch"><span>Ou un autre délai, en jours</span><input name="j" inputmode="numeric" value="${l.includes(d) ? '' : d}"></label><button class="b p" style="margin-top:14px">Utiliser ce délai</button></form>`); },
  async delaiOui(d) { const n = Math.round(Number(d.v)); if (!(n >= 1 && n <= 3650)) return dit('Indiquez un nombre de jours, par exemple 40.', true); await metMeta('reglages', { ...meta('reglages', {}), delai: n }); fermeFeuille(); affiche(); },
  // courses
  async creeListe() {
    const s = selection(); const repas = s.items.flatMap((i) => { const r = S.recipes.get(i.recipeId); return r ? [r, ...fiches(M.garnituresDe(i, r))].map((recette) => ({ recette, portions: i.portions })) : []; }); const sans = [...new Set(repas.filter((x) => !M.vraisIngredients(x.recette.ingredients).length).map((x) => x.recette.nom))];
    if (sans.length === new Set(repas.map((x) => x.recette.nom)).size) { await demande({ titre: 'Il manque les ingrédients', texte: 'Aucun de ces plats n’a encore ses ingrédients. Ajoutez-les dans leur fiche, puis revenez créer la liste.', oui: 'D’accord', non: '' }); return; }
    if (sans.length && !await demande({ titre: 'Il manque des ingrédients', texte: `La liste ne comptera pas : ${sans.join(', ')}.`, oui: 'Créer quand même' })) return;
    const neufs = M.agrege(repas, meta('synonymes', {})); const ex = [...S.lists.values()].filter((l) => l.selectionId === s.id).sort((a, b) => b.creeLe - a.creeLe)[0]; let l = { id: M.uid(), nom: s.nom, selectionId: s.id, gardeVu: false, creeLe: Date.now(), items: neufs };
    if (ex && await demande({ titre: 'Une liste existe déjà pour cette sélection', texte: 'La mettre à jour garde vos produits ajoutés à la main et les cases cochées dont la quantité n’a pas changé.', oui: 'Mettre à jour la liste', non: 'Créer une nouvelle liste' })) l = { ...ex, gardeVu: false, items: M.actualiseListe(ex.items, neufs, ex.retires) };
    await metListe(l); va('courses/' + l.id);
  },
  async listeVide() { const l = { id: M.uid(), nom: 'Courses du ' + new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), selectionId: null, gardeVu: false, creeLe: Date.now(), items: [] }; await metListe(l); fermeFeuille(); va('courses/' + l.id); affiche(false); },
  async deduit(d) { const l = S.lists.get(d.v); const m = new Map(M.deductions(l.items, [...S.pantry.values()]).map((x) => [x.id, x])); await metListe({ ...l, gardeVu: true, items: l.items.map((a) => { const x = m.get(a.id); return x ? (x.reste.length ? { ...a, qs: x.reste, deduit: x.pris } : { ...a, maison: true }) : a; }) }); affiche(); dit('Déduit de la liste. Votre garde-manger ne change pas.'); },
  async garde(d) { await metListe({ ...S.lists.get(d.v), gardeVu: true }); affiche(); }, async racheter(d) { await metArticle(S.lists.get(d.l), d.v, { maison: false }); affiche(); },
  article(d) { const l = S.lists.get(d.l); feuilleArticle(l, l.items.find((a) => a.id === d.v)); }, async oteArticle(d) { const l = S.lists.get(d.l); await retireArticles(l, new Set([d.v])); fermeFeuille(); affiche(); },
async dedouble(d) {
    const l = S.lists.get(d.v); const gs = M.doublons(l.items, meta('synonymes', {})); const vers = new Map(); const ote = new Set();
    for (const g of gs) { const garde = g.lignes.find((a) => a.nom === g.nom) || g.lignes[0]; vers.set(garde.id, { ...M.regroupe(g.lignes, garde), cle: g.cle }); g.lignes.forEach((a) => { if (a !== garde) ote.add(a.id); }); }
    await metListe({ ...l, items: l.items.filter((a) => !ote.has(a.id)).map((a) => vers.get(a.id) || a) }); affiche(); dit(pl(gs.length, 'produit regroupé', 'produits regroupés'), false, async () => { await metListe(l); affiche(); });
  },
  async gardeDoubles(d) { await metListe({ ...S.lists.get(d.v), doublesVus: true }); affiche(); },
  menuArticle(d) {
    const l = S.lists.get(d.l); const a = l.items.find((x) => x.id === d.v); if (!a) return; const x = `data-l="${l.id}" data-v="${a.id}"`;
    ouvreFeuille(a.nom, menuB([['Supprimer de la liste', 'oteArticle', x, 'danger'], ['Modifier le nom ou la quantité', 'article', x], ['Changer de rayon', 'range', x], ['Choisir plusieurs produits', 'triDepuis', x]]));
  },
  // Passe en mode tri sans perdre l'endroit où l'on était.
  triDepuis(d) { T = { id: d.l, pris: new Set([d.v]) }; fermeFeuille(); affiche(); $(`[data-a=triPrend][data-v="${d.v}"]`)?.scrollIntoView({ block: 'center' }); },
  tri(d) { T = { id: d.v, pris: new Set() }; affiche(); }, triFin() { T = null; affiche(); }, triPrend(d) { if (T.pris.has(d.v)) T.pris.delete(d.v); else T.pris.add(d.v); affiche(); },
  triTout() { const l = S.lists.get(T.id); T.pris = T.pris.size === l.items.length ? new Set() : new Set(l.items.map((a) => a.id)); affiche(); },
  range(d) { feuilleRayon(S.lists.get(d.l), [d.v]); }, triRange() { feuilleRayon(S.lists.get(T.id), [...T.pris]); },
  async rayonOui(d) {
    const noms = RG; const avant = meta('rayons', null); if (T) T.pris = new Set(); await apprendRayons(noms, d.v); fermeFeuille(); affiche();
    dit(noms.length > 1 ? `${noms.length} produits rangés dans ${d.v}` : `« ${noms[0]} » rangé dans ${d.v}`, false, async () => { await enregistre([avant ? { t: 'meta', met: { id: 'rayons', v: avant } } : { t: 'meta', ote: 'rayons' }]); M.apprend(avant); affiche(); });
  },
  async oublieRayon(d) { const v = { ...meta('rayons', {}) }; delete v[d.v]; await metMeta('rayons', v); M.apprend(v); affiche(); dit('Oublié'); },
  async triOte() { const l = S.lists.get(T.id); const p = T.pris; if (!p.size) return; if (p.size === l.items.length) T = null; else T.pris = new Set(); await retireArticles(l, p); affiche(); },
  triGroupe() {
    const l = S.lists.get(T.id); const x = l.items.filter((a) => T.pris.has(a.id)); if (x.length < 2) return; const q = M.regroupe(x, x[0]);
    ouvreFeuille('Quel nom garder ?', `<p class="doux">${esc(M.fmtQs(q.qs) ? 'Total : ' + M.fmtQs(q.qs) : 'Ces produits deviendront une seule ligne.')}</p><ul style="margin:10px 0">${[...new Map(x.map((a) => [a.nom, a])).values()].map((a) => `<li><button class="rang" data-a="triNom" data-v="${a.id}"><span class="g nomplat fort">${esc(a.nom)}</span>${I.suite}</button></li>`).join('')}</ul><label class="coche" style="border:0"><input type="checkbox" id="retenir" checked><span>Les regrouper aussi dans mes prochaines listes</span></label>`);
  },
  async triNom(d) {
    const l = S.lists.get(T.id); const x = l.items.filter((a) => T.pris.has(a.id)); const g = x.find((a) => a.id === d.v); const garde = $('#retenir').checked; const syn = meta('synonymes', null); const pris = T.pris; T.pris = new Set();
    await metListe({ ...l, items: l.items.filter((a) => a === g || !pris.has(a.id)).map((a) => (a === g ? M.regroupe(x, g) : a)) }, garde ? [{ t: 'meta', met: { id: 'synonymes', v: M.retient(syn || {}, x, g) } }] : []);
    fermeFeuille(); affiche(); dit(`Regroupés sous « ${g.nom} »`, false, async () => { await metListe(l, garde ? [syn ? { t: 'meta', met: { id: 'synonymes', v: syn } } : { t: 'meta', ote: 'synonymes' }] : []); affiche(); });
  },
  async separe(d) { const v = { ...meta('synonymes', {}) }; delete v[d.v]; await metMeta('synonymes', v); affiche(); dit('Séparés dans vos prochaines listes'); },
  menuListe(d) { const l = S.lists.get(d.v); const autres = [...S.lists.values()].sort((a, b) => b.creeLe - a.creeLe); ouvreFeuille('Mes listes', `<ul style="margin-bottom:18px">${autres.map((x) => `<li><button class="rang" data-a="ouvreListe" data-v="${x.id}"><span class="g nomplat" style="font-weight:${x.id === l.id ? 600 : 400}">${esc(x.nom)}</span><span class="doux">${avancement(x).t}</span></button></li>`).join('')}</ul><form data-form="nomListe" data-v="${l.id}"><label class="ch" style="margin:0 0 12px"><span>Renommer cette liste</span><input name="nom" value="${esc(l.nom)}" enterkeyhint="done"></label></form>` + menuB([['Nouvelle liste vide', 'listeVide'], ['Supprimer cette liste', 'oteListe', `data-v="${l.id}"`, 'nu']])); },
  async ouvreListe(d) { await metMeta('listeActive', d.v); fermeFeuille(); va('courses/' + d.v, true); affiche(false); },
  async oteListe(d) { const l = S.lists.get(d.v); if (!await demande({ titre: 'Supprimer cette liste ?', texte: `« ${l.nom} » et ses produits seront effacés.`, oui: 'Supprimer', danger: true })) return; await enregistre([{ t: 'lists', ote: l.id }]); fermeFeuille(); va('courses', true); affiche(false); },
  videListe(d) { const l = S.lists.get(d.v); const x = `data-v="${l.id}"`; const n = l.items.filter((a) => a.ok).length; ouvreFeuille('Vider la liste', menuB([n && [`Retirer ${n > 1 ? 'les ' + n + ' produits cochés' : 'le produit coché'}`, 'videCoches', x, 'p'], ['Tout vider', 'videTout', x]])); },
  async videCoches(d) { const l = S.lists.get(d.v); await metListe({ ...l, items: l.items.filter((a) => !a.ok) }); fermeFeuille(); affiche(); }, async videTout(d) { const l = S.lists.get(d.v); if (!await demande({ titre: 'Tout vider ?', texte: `${pl(l.items.length, 'produit sera effacé', 'produits seront effacés')} de cette liste.`, oui: 'Tout vider', danger: true })) return; await metListe({ ...l, items: [] }); fermeFeuille(); affiche(false); },
  // historique
  prepare: (d) => feuillePrepare(S.recipes.get(d.id)), pPortions(k) { P.portions = Math.min(50, Math.max(1, P.portions + k)); $('#pp').innerHTML = pas(pers(P.portions), 'pMoins', 'pPlus'); }, pMoins: () => A.pPortions(-1), pPlus: () => A.pPortions(1), pNote(d) { P.note = P.note === Number(d.v) ? null : Number(d.v); $('#pn').innerHTML = etoiles(P.note, 'pNote'); },
  entree(d) { const h = S.history.get(d.v); const x = `data-v="${h.id}"`; ouvreFeuille(nomH(h), menuB([S.recipes.has(h.recipeId) && ['Voir la recette', 'voirFiche', `data-id="${h.recipeId}"`, 'p'], ['Modifier cette préparation', 'modEntree', x], ['Retirer de l’historique', 'oteEntree', x, 'nu']])); }, voirFiche: (d) => va('fiche/' + d.id), modEntree: (d) => feuillePrepare(null, S.history.get(d.v)),
  async oteEntree(d) { if (!await demande({ titre: 'Retirer cette préparation ?', texte: 'Le compteur et la dernière date seront recalculés.', oui: 'Retirer', danger: true })) return; await enregistre([{ t: 'history', ote: d.v }]); fermeFeuille(); affiche(); },
  // garde-manger
  produit: (d) => feuilleProduit(S.pantry.get(d.v)), async epuise(d) { await enregistre([{ t: 'pantry', met: { ...S.pantry.get(d.v), q: 0 } }]); fermeFeuille(); affiche(); }, async oteProduit(d) { if (!await demande({ titre: 'Supprimer ce produit ?', texte: S.pantry.get(d.v).nom, oui: 'Supprimer', danger: true })) return; await enregistre([{ t: 'pantry', ote: d.v }]); fermeFeuille(); affiche(); },
  // cuisine
  async voirIng(d) { const c = cuisine(d.id); await metCuisine({ ...c, voir: !c.voir }); affiche(); }, async etapeAv(d) { const c = cuisine(d.id); await metCuisine({ ...c, n: Math.max(0, c.n - 1) }); affiche(false); },
  async etapeAp(d) { const c = cuisine(d.id); const r = S.recipes.get(d.id); const ok = [...new Set([...c.ok, c.n])]; if (c.n + 1 < M.vraiesEtapes(r.etapes).length) { await metCuisine({ ...c, ok, n: c.n + 1 }); affiche(false); } else if (M.estAccompagnement(r)) { await enregistre([{ t: 'meta', ote: 'cuisine' }]); retour('fiche/' + d.id); dit('C’est prêt'); } else { await metCuisine({ ...c, ok }); affiche(); feuillePrepare(r); } },
  // sauvegarde et import
  zip: () => prepareSauvegarde(true), zipVideos: () => prepareSauvegarde(true, true), json: () => prepareSauvegarde(false), partage, restaure, importe,
  lireTitres: () => apercuImport(M.lireTitres($('#titres').value)),
  async fichierRecettes() { const x = await litFichier(); if (!x) return; if (x.j?.format === M.FORMAT) throw new NonEnregistre('Ce fichier est une sauvegarde complète. Ouvrez-la depuis Menu, Sauvegarde et restauration.'); const l = Array.isArray(x.j) ? x.j : x.j?.recettes; if (!Array.isArray(l)) throw new NonEnregistre('Ce fichier ne contient pas de liste de recettes.'); apercuImport(l.filter((r) => r && typeof r === 'object'), x.m); },
  async toutEffacer() { if (!await demande({ titre: 'Effacer tout le carnet ?', texte: `${pl(S.recipes.size, 'recette')}, photos, semaines, listes et historique seront perdus. Seule une sauvegarde enregistrée dans Fichiers permettrait de les retrouver.`, oui: 'Continuer', danger: true })) return; if (!await demande({ titre: 'Dernière confirmation', texte: 'Cette action est irréversible.', oui: 'Tout effacer définitivement', danger: true })) return; const ops = DB.TABLES.map((t) => ({ t, vide: true })); for (const i of [1, 2, 3, 4]) ops.push(metSemaine(i, [])); await enregistre(ops); M.apprend({}); E = null; va('accueil'); },
};

// ================= champs et formulaires =================
const texteEtapes = new Map(); // texte pas encore enregistré, gardé si la fenêtre se ferme
const texteIngr = new Map();
const saisies = {
  ingredients(e) { const f = e.form; texteIngr.set(f.dataset.id, { t: f.t.value, p: f.p.value }); $('#nbIngr').textContent = nbIngr(f.t.value); },
  etapes(e) { texteEtapes.set(e.form.dataset.id, e.value); $('#nbEtapesF').textContent = nbEtapes(e.value); },
  cherche(e) { F.q = e.value; $('#resultats').innerHTML = resultats(); photos($('#resultats')); },
  chercheChoix(e) { choix.q = e.value; majChoix(); },
};
const changes = {
  async coche(e) { await metArticle(S.lists.get(e.dataset.l), e.dataset.v, { ok: e.checked }); affiche(); },
  async famille(e) { await metRecette(S.recipes.get(e.dataset.id), { famille: e.checked }); affiche(); },
  async nomSelection(e) { const s = selection(); await metSelection({ ...s, nom: e.value.trim() || s.nom }); dit('Nom enregistré'); },
  async etape(e) { const c = cuisine(e.dataset.id); const n = Number(e.dataset.v); await metCuisine({ ...c, ok: e.checked ? [...new Set([...c.ok, n])] : c.ok.filter((x) => x !== n) }); affiche(); },
  async reg(e) { const k = e.dataset.v; let v = e.value.trim(); if (k === 'rapide' || k === 'portions') { v = Math.round(M.parseNombre(v) || 0); if (v < 1) { e.value = reglage(k); return dit('Indiquez un nombre supérieur à zéro.', true); } } await metMeta('reglages', { ...meta('reglages', {}), [k]: v }); dit('Réglage enregistré'); },
};
const quantites = (f) => { const l = $$('[name=q]', f).map((x, i) => [x.value.trim(), $$('[name=u]', f)[i].value]); if (l.some(([v]) => v && M.parseNombre(v) == null)) { $('#errQ').hidden = false; return null; } return l.map(([v, u]) => ({ q: v ? M.parseNombre(v) : null, u })); };
const formulaires = {
  garniture(f) { const n = f.nom.value.trim().replace(/\s+/g, ' '); if (n) A.garnNeuf({ v: n[0].toUpperCase() + n.slice(1) }); },
  async ingredients(f) {
    const r = S.recipes.get(f.dataset.id); const portions = Math.round(M.parseNombre(f.p.value) || 0); if (portions < 1 || portions > 200) { dit('Indiquez le nombre de personnes.', true); f.p.focus(); return; }
    const ingredients = M.lireIngredients(f.t.value, r.ingredients);
    if (!ingredients.length && r.ingredients.length && !await demande({ titre: 'Effacer tous les ingrédients ?', texte: 'La zone est vide : les ingrédients de cette recette seront supprimés.', oui: 'Effacer les ingrédients', danger: true })) return;
    await metRecette(r, { ingredients, portions }); texteIngr.delete(r.id); delete portionsVues[r.id]; fermeFeuille(); affiche(); const ni = M.vraisIngredients(ingredients).length; dit(ni ? pl(ni, 'ingrédient enregistré', 'ingrédients enregistrés') : 'Ingrédients effacés');
  },
  async etapes(f) {
    const r = S.recipes.get(f.dataset.id); const etapes = etapesDe(r, f.t.value);
    if (!etapes.length && r.etapes.length && !await demande({ titre: 'Effacer toutes les étapes ?', texte: 'La zone est vide : les étapes de cette recette seront supprimées.', oui: 'Effacer les étapes', danger: true })) return;
    await enregistre([{ t: 'recipes', met: { ...r, etapes, modifieLe: Date.now() } }, ...(meta('cuisine')?.id === r.id ? [{ t: 'meta', ote: 'cuisine' }] : [])]);
    texteEtapes.delete(r.id); fermeFeuille(); affiche(); const ne = M.vraiesEtapes(etapes).length; dit(ne ? pl(ne, 'étape enregistrée', 'étapes enregistrées') : 'Étapes effacées');
  },
  async lien(f) {
    const url = M.lireLien(f.url.value); if (!url) { $('#errLien').hidden = false; f.url.focus(); return; } const r = S.recipes.get(f.dataset.id); const ms = r.medias || []; const id = f.dataset.v;
    if (ms.some((m) => m.url === url && m.id !== id)) { dit('Ce lien est déjà dans la recette.', true); return; }
    const m = { id: id || M.uid(), type: 'lien', url, titre: f.titre.value.trim(), genre: f.genre.value || (M.siteDe(url).video ? 'video' : 'recette'), ajouteLe: ms.find((x) => x.id === id)?.ajouteLe || Date.now() };
    await metRecette(r, { medias: id ? ms.map((x) => (x.id === id ? m : x)) : [...ms, m] }); fermeFeuille(); affiche(); dit('Lien enregistré');
  },
  async recette() {
    const d = E.r; const mauvais = d.ingredients.find((i) => i.nom.trim() && String(i.q).trim() && M.parseNombre(i.q) == null);
    if (!d.nom.trim()) { $('#errNom').hidden = false; $('[data-e=nom]').focus(); $('[data-e=nom]').scrollIntoView({ block: 'center' }); return; }
    if (mauvais) { dit(`La quantité « ${mauvais.q} » de ${mauvais.nom} n'est pas un nombre.`, true); return; }
    const ancien = S.recipes.get(d.id); d.etapes = etapesDe(d, d.etapesTexte); const vivant = ancien ? { genre: ancien.genre, garnitures: ancien.garnitures, photoId: ancien.photoId, medias: ancien.medias || [], favori: ancien.favori, famille: ancien.famille, note: ancien.note, archive: ancien.archive } : {};
    const r = M.normRecette({ ...d, ...vivant, nom: d.nom.replace(/\s+/g, ' '), modifieLe: Date.now() }); const ops = [{ t: 'recipes', met: r }, { t: 'meta', ote: 'brouillon' }];
    for (const w of S.weeks.values()) { const a = w.slots.includes(r.id); const v = E.semaines.includes(w.id); if (a && !v) ops.push(metSemaine(w.id, w.slots.filter((x) => x !== r.id))); if (!a && v) ops.push(metSemaine(w.id, [...w.slots, r.id])); }
    clearTimeout(tBrouillon); const neuve = !ancien; await enregistre(ops); E = null; delete portionsVues[r.id]; if (neuve || !profondeur) va('fiche/' + r.id, true); else history.back(); dit(M.estAccompagnement(r) ? 'Accompagnement enregistré' : 'Recette enregistrée');
  },
  async prepare(f) {
    const date = f.date.value; if (!M.dateValide(date) || date > M.isoJour()) { dit('Choisissez une date passée ou aujourd’hui.', true); return; } const r = S.recipes.get(P.recipeId);
    const h = { ...P, id: P.id || M.uid(), date, commentaire: f.commentaire.value.trim(), nom: r?.nom || P.nom, proteine: r?.proteine ?? P.proteine ?? '', accompagnements: r?.accompagnements ?? P.accompagnements ?? [], creeLe: P.creeLe || Date.now() };
    const ops = [{ t: 'history', met: h }]; if (r && h.note) ops.push({ t: 'recipes', met: { ...r, note: h.note, modifieLe: Date.now() } }); if (meta('cuisine')?.id === h.recipeId) ops.push({ t: 'meta', ote: 'cuisine' });
    await enregistre(ops); const enCuisine = route().n === 'cuisine'; fermeFeuille(); if (enCuisine) retour('fiche/' + h.recipeId); else affiche(); dit('Ajouté à votre historique');
  },
  async produit(f) { const q = quantites(f); if (!q) return; const nom = f.nom.value.trim(); if (!nom) return; await enregistre([{ t: 'pantry', met: { id: f.dataset.v || M.uid(), nom, q: q[0].q, u: q[0].q == null ? '' : q[0].u, rayon: f.rayon.value || M.devineRayon(nom), peremption: f.peremption.value || null } }]); fermeFeuille(); affiche(); },
  async article(f) { const i = M.parseIngredient(f.a.value); if (!i) return; const l = S.lists.get(f.dataset.l); const cle = M.cleCourses(i.nom, meta('synonymes', {}));
    const deja = l.items.find((a) => M.cleCourses(a.nom, meta('synonymes', {})) === cle && !a.ok && !a.maison);
    if (deja) { if (i.q != null) { const q = { q: i.q, u: i.u }; await metArticle(l, deja.id, { qs: M.additionne([...deja.qs, q]), ...(deja.manuel ? {} : { plusMain: M.additionne([...(deja.plusMain || []), q]) }) }); } affiche(); $('[name=a]')?.focus({ preventScroll: true }); dit(i.q != null ? `Ajouté à « ${deja.nom} »` : `« ${deja.nom} » est déjà dans la liste`); return; } await metListe({ ...l, items: [...l.items, { id: M.uid(), cle: M.cleNom(i.nom), nom: i.nom, rayon: i.rayon, qs: i.q == null ? [] : [{ q: i.q, u: i.u }], sansQ: i.q == null, pour: [], ok: false, manuel: true, maison: false }] }); affiche(); $('[name=a]')?.focus({ preventScroll: true }); },
  async modArticle(f) { const q = quantites(f); if (!q) return; const nom = f.nom.value.trim(); if (!nom) return; const l = S.lists.get(f.dataset.l); const a = l.items.find((x) => x.id === f.dataset.v); const change = f.rayon.value !== M.rayonDe(a.nom, a.rayon); const rayon = f.rayon.value; await metArticle(l, a.id, { nom, qs: q.filter((x) => x.q != null), rayon }); if (change) await apprendRayons([nom], rayon); fermeFeuille(); affiche(); if (change) dit(`« ${nom} » sera toujours dans ${rayon}`); },
  async nomListe(f) { const l = S.lists.get(f.dataset.v); await metListe({ ...l, nom: f.nom.value.trim() || l.nom }); fermeFeuille(); affiche(); },
  delai: (f) => A.delaiOui({ v: M.parseNombre(f.j.value) }),
};

const echec = (e) => { console.error(e); fermeFeuille(); dit(e instanceof NonEnregistre ? e.message : 'Une erreur est survenue. Vos données déjà enregistrées ne sont pas touchées.', true); };
let occupe = false; // évite un double enregistrement sur un double appui
async function lance(f) { if (occupe) return; occupe = true; try { await f(); } catch (e) { echec(e); } finally { occupe = false; } }
const LONGUES = new Set(['oui', 'non', 'fermer', 'prendre']);
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#/"]'); if (a) { if (a.getAttribute('href') !== location.hash) avance = true; else fermeFeuille(); return; }
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const d = { ...b.dataset }; const f = A[b.dataset.a]; if (!f) return;
  if (LONGUES.has(b.dataset.a)) f(d); else lance(() => f(d));
});
document.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; document.activeElement?.blur?.(); lance(() => formulaires[f.dataset.form]?.(f)); });
document.addEventListener('change', (e) => { const c = e.target.dataset?.c; if (c) lance(() => changes[c](e.target)); });
document.addEventListener('input', (e) => {
  const t = e.target; const d = t.dataset; if (d.i) { saisies[d.i](t); return; } if (!E) return;
  if (d.e) { E.r[d.e] = t.value; if (d.e === 'nom') $('#errNom').hidden = true; if (d.e === 'etapesTexte') $('#nbEtapes').textContent = nbEtapes(t.value); }
  else if (d.titre) E.r.ingredients[Number(d.titre)].nom = (t.value.trim() || 'Partie') + ' :';
  else if (d.ing) { const [n, k] = d.ing.split('|'); const i = E.r.ingredients[Number(n)]; i[k] = t.value; if (k === 'rayon') i.auto = false; if (k === 'nom' && i.auto) { i.rayon = M.devineRayon(t.value); const s = $(`[data-ing="${n}|rayon"]`); if (s) s.value = i.rayon; } } else return;
  poseBrouillon();
});

// Courses : glisser vers la gauche supprime, un appui long ouvre le menu du produit
let avaleTout = false; // après un appui long, lever le doigt ne doit ni cocher, ni refermer le menu
let avaleClic = 0; // le doigt qui se lève après un geste ne doit pas cocher la case
document.addEventListener('click', (e) => { if (avaleTout || (Date.now() < avaleClic && !e.target.closest('dialog, #messages'))) { e.preventDefault(); e.stopPropagation(); avaleClic = 0; } }, true);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-art]')) e.preventDefault(); });
document.addEventListener('pointerdown', (e) => {
  const li = e.target.closest('[data-art]'); if (!li || !e.isPrimary || e.button || occupe) return; const x0 = e.clientX; const y0 = e.clientY; const d = { l: li.dataset.l, v: li.dataset.art }; let glisse = false; let dx = 0; const large = li.offsetWidth;
  const fin = () => { clearTimeout(long); removeEventListener('pointermove', bouge); removeEventListener('pointerup', leve); removeEventListener('pointercancel', annule); };
  const replace = () => { li.style.transition = 'transform .18s ease-out'; li.style.transform = ''; li.classList.remove('part'); };
  const long = setTimeout(() => { fin(); avaleTout = true; const libre = () => { removeEventListener('pointerup', libre); removeEventListener('pointercancel', libre); setTimeout(() => { avaleTout = false; }, 350); }; addEventListener('pointerup', libre); addEventListener('pointercancel', libre); lance(() => A.menuArticle(d)); }, 480);
  const bouge = (m) => {
    dx = m.clientX - x0; const dy = m.clientY - y0;
    if (!glisse) { if (Math.hypot(dx, dy) < 10) return; clearTimeout(long); if (dx > 0 || Math.abs(dx) < Math.abs(dy) * 1.3) { fin(); return; } glisse = true; li.style.transition = 'none'; }
    li.style.transform = `translateX(${Math.min(0, dx)}px)`; li.classList.toggle('part', -dx > large * 0.3);
  };
  const leve = () => {
    fin(); if (!glisse) return; avaleClic = Date.now() + 400; if (-dx <= large * 0.3) { replace(); return; }
    li.style.transition = 'transform .16s ease-in'; li.style.transform = 'translateX(-100%)';
    setTimeout(() => lance(async () => { try { await retireArticles(S.lists.get(d.l), new Set([d.v])); if (!meta('glisseVu')) await metMeta('glisseVu', true); } finally { affiche(); } }), 150);
  };
  const annule = () => { fin(); if (glisse) replace(); };
  addEventListener('pointermove', bouge); addEventListener('pointerup', leve); addEventListener('pointercancel', annule);
});

// Glisser pour changer l'ordre d'une semaine
document.addEventListener('pointerdown', (e) => {
  const p = e.target.closest('.poignee'); if (!p || occupe) return; const li = p.closest('li'); const ol = li.parentElement; const lis = [...ol.children]; const de = lis.indexOf(li); const y0 = e.clientY + scrollY; const h = lis.map((x) => x.offsetTop + x.offsetHeight / 2); let vers = de; let y = e.clientY; let anim;
  p.setPointerCapture(e.pointerId); li.classList.add('tire'); e.preventDefault();
  const bouge = () => { const dy = y + scrollY - y0; li.style.transform = `translateY(${dy}px)`; const c = h[de] + dy; vers = h.filter((m, i) => i !== de && m < c).length; lis.forEach((x, i) => { if (i !== de) x.style.transform = i > de && i <= vers ? `translateY(${-li.offsetHeight}px)` : i < de && i >= vers ? `translateY(${li.offsetHeight}px)` : ''; }); };
  const suit = () => { const b = y > innerHeight - 130 ? 7 : y < 130 ? -7 : 0; if (b) { scrollBy(0, b); bouge(); } anim = requestAnimationFrame(suit); }; anim = requestAnimationFrame(suit);
  const mv = (x) => { y = x.clientY; bouge(); };
  const fin = (x) => { cancelAnimationFrame(anim); p.removeEventListener('pointermove', mv); p.removeEventListener('pointerup', fin); p.removeEventListener('pointercancel', fin); const s = [...S.weeks.get(Number(ol.dataset.semaine)).slots]; if (x.type === 'pointerup' && vers !== de) { const [r] = s.splice(de, 1); s.splice(vers, 0, r); lance(async () => { try { await enregistre([metSemaine(ol.dataset.semaine, s)]); } finally { affiche(); } }); } else affiche(); };
  p.addEventListener('pointermove', mv); p.addEventListener('pointerup', fin); p.addEventListener('pointercancel', fin);
});

// ================= hors connexion et mises à jour =================
let majVoulue = false;
async function horsConnexion() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (majVoulue) location.reload(); });
  try {
    const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); const pretMaj = (w) => { if (w && navigator.serviceWorker.controller) { attenteMaj = w; if (route().n !== 'editer') affiche(); } };
    pretMaj(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') pretMaj(w); }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
  } catch (e) { console.warn('Mode hors connexion indisponible', e); }
}
async function infos() {
  const z = $('#infos'); if (!z) return; const p = await navigator.storage?.persisted?.().catch(() => false); const e = await navigator.storage?.estimate?.().catch(() => null); const c = 'caches' in window ? (await caches.keys()).find((k) => k.startsWith('mes-petits-plats-')) : null;
  if (!z.isConnected) return; z.textContent = [c ? 'Version ' + c.replace('mes-petits-plats-', '') + ', utilisable hors connexion.' : 'Pas encore prête pour le hors connexion.', e?.usage ? `Espace utilisé : environ ${M.fmtNombre(e.usage / 1048576)} Mo${toutesVideos().length ? ', dont ' + mo(poidsVideos()) + ' de vidéos' : ''}.` : '', p ? 'L’iPhone a accepté de protéger ce stockage.' : 'L’iPhone n’a pas garanti ce stockage : sauvegardez régulièrement.'].filter(Boolean).join(' ');
}
new MutationObserver(infos).observe(vue, { childList: true });
document.addEventListener('visibilitychange', veille);
DB.surRemplacement(() => location.reload());

async function demarre() {
  try {
    for (const t of DB.TABLES) if (!LOURDS.has(t)) for (const x of await DB.litTout(t)) S[t].set(x.id, x);
    const manque = [1, 2, 3, 4].filter((i) => !S.weeks.has(i)); if (manque.length) { await DB.ecrit(manque.map((i) => metSemaine(i, []))); manque.forEach((i) => S.weeks.set(i, { id: i, slots: [] })); }
    stats = M.statistiques(S.history.values()); M.apprend(meta('rayons', {})); astuceGlisse = !meta('glisseVu');
    // Les titres de parties pris autrefois pour des produits quittent les listes de courses.
    const nett = [...S.lists.values()].map((l) => [l, l.items.filter((a) => a.manuel || a.qs.length || !M.titreDe(a.nom))]).filter(([l, x]) => x.length < l.items.length).map(([l, items]) => ({ t: 'lists', met: { ...l, items } })); if (nett.length) await enregistre(nett).catch(() => {});
  } catch (e) {
    console.error(e); vue.innerHTML = `<div class="vide" style="padding-top:30vh"><h2>Votre carnet n'a pas pu s'ouvrir</h2><p>Rien n'a été effacé. Fermez complètement l'application puis rouvrez-la. Si cela continue, redémarrez l'iPhone.</p><button class="b p">Réessayer</button></div>`; $('.vide .b')?.addEventListener('click', () => location.reload()); return;
  }
  affiche(false); horsConnexion(); veille(); nettoieVideos().catch(() => {}); navigator.storage?.persist?.().then(infos).catch(() => {});
  if (!meta('reglages') && (installee || !iphone)) ouvreFeuille('Bienvenue dans Sterehi', `<form data-form="bienvenue"><p>Votre carnet reste sur cet appareil, sans compte.</p><label class="ch"><span>Quel est votre prénom ?</span><input name="prenom" autocomplete="given-name" enterkeyhint="done"></label><button class="b p" style="margin-top:18px">Commencer</button></form>`);
}
formulaires.bienvenue = async (f) => { await metMeta('reglages', { ...meta('reglages', {}), prenom: f.prenom.value.trim() }); fermeFeuille(); affiche(); };
demarre();
