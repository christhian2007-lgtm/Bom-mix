// Mega Hortifruti · desenhos dos produtos, feitos em vetor para o próprio app
import { h } from './base.js'
const folhinha = '<path d="M31 17c0-6 4-9 10-9 0 6-4 9-10 9z" fill="#3f8a4d"/><path d="M31 19v-6" stroke="#5b3d20" stroke-width="2.4" stroke-linecap="round"/>'
const redondo = (c, e, t = folhinha) => `<circle cx="32" cy="36" r="19" fill="${c}"/><path d="M45 26a19 19 0 01-26 26 19 19 0 0026-26z" fill="${e}" opacity=".45"/>${t}<ellipse cx="25" cy="29" rx="4.5" ry="3" fill="#fff" opacity=".38" transform="rotate(-35 25 29)"/>`
const oval = (c, e, x = '') => `<g transform="rotate(-24 32 34)"><ellipse cx="32" cy="34" rx="22" ry="14.5" fill="${c}"/><path d="M12 39a22 14.500 0 0041 1 26 12 0 01-41-1z" fill="${e}" opacity=".5"/>${x}</g>`
const folha = (c, e) => `<path d="M32 58c-3-8-20-8-20-22 0-6 4-8 5-12 1-5 5-6 8-9 3-3 5-4 7-4s4 1 7 4c3 3 7 4 8 9 1 4 5 6 5 12 0 14-17 14-20 22z" fill="${c}"/><path d="M32 56V20M32 44l-10-8M32 44l10-8M32 34l-7-7M32 34l7-7" stroke="${e}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
const longo = (c, e, t) => `<g transform="rotate(38 32 32)"><path d="M23 14h18c2 14-2 34-9 43-7-9-11-29-9-43z" fill="${c}"/><path d="M35 14h6c2 14-2 34-9 43 4-12 5-29 3-43z" fill="${e}" opacity=".5"/>${t}</g>`
const A = [
  [/banana/, '<path d="M13 21c3 20 18 32 37 27 4-1 4-6 0-6-13 0-24-8-29-22z" fill="#f4c430"/><path d="M13 21c3 20 18 32 37 27-16 1-29-9-33-28z" fill="#d99c17"/><path d="M12 21l-1-6 6-1 4 6z" fill="#6b4a1d"/>'],
  [/tomate|caqui/, redondo('#e04a35', '#a92a1b', '<path d="M32 20l-9-2 6-3-2-6 5 4 5-4-2 6 6 3z" fill="#3f8a4d"/>')],
  [/batata-doce|batata doce/, oval('#b5526b', '#7d3148')], [/batata/, oval('#d9ae6c', '#a87a3a', '<g fill="#a87a3a"><circle cx="24" cy="31" r="1.500"/><circle cx="36" cy="28" r="1.500"/><circle cx="41" cy="36" r="1.500"/></g>')],
  [/aipim|mandioca|inhame/, longo('#8a5f3c', '#5e3c22', '')], [/cenoura/, longo('#f08a2c', '#c4601a', '<path d="M32 14c-8-2-9-8-7-11 4 2 5 5 7 8 1-4 2-8 5-9 2 4-1 9-5 12z" fill="#3f8a4d"/>')],
  [/pepino|abobrinha|quiabo/, longo('#5fa052', '#34713a', '<rect x="28" y="8" width="8" height="7" rx="2" fill="#34713a"/>')],
  [/cebola/, '<path d="M32 12c2 8 20 11 20 26 0 10-9 16-20 16s-20-6-20-16c0-15 18-18 20-26z" fill="#d98b4a"/><path d="M32 14c-8 12-9 28 0 40M32 14c8 12 9 28 0 40" stroke="#a85d25" stroke-width="2" fill="none"/>'],
  [/alho/, '<path d="M32 10c1 9 18 14 18 28 0 9-8 14-18 14s-18-5-18-14c0-14 17-19 18-28z" fill="#efe7da"/><path d="M32 18c-7 11-8 22-3 33M32 18c7 11 8 22 3 33" stroke="#c4b49a" stroke-width="2" fill="none"/>'],
  [/laranja|tangerina|mexerica/, redondo('#f39a2d', '#c96a10')], [/ma[cç][aã]/, redondo('#c8322f', '#8a1a1f')], [/lim[aã]o/, redondo('#8bbf3f', '#55872a')], [/beterraba/, redondo('#8e2550', '#5c1233')], [/uva|ameixa/, redondo('#6b3d86', '#432257')],
  [/mam[aã]o|papaia/, oval('#f0a03a', '#c97418', '<path d="M50 32c6 0 6 4 0 4z" fill="#6b4a1d"/>')], [/manga/, oval('#f2b233', '#d8562f')], [/pera|abacate/, '<path d="M32 12c8 0 8 9 11 15 3 5 6 8 6 14 0 9-8 14-17 14s-17-5-17-14c0-6 3-9 6-14 3-6 3-15 11-15z" fill="#a9c04a"/><path d="M32 12v-5" stroke="#5b3d20" stroke-width="2.600" stroke-linecap="round"/>'],
  [/melancia/, '<path d="M8 26h48a24 24 0 01-48 0z" fill="#2f7a43"/><path d="M12 26h40a20 20 0 01-40 0z" fill="#f3efe2"/><path d="M15 26h34a17 17 0 01-34 0z" fill="#e0453f"/><g fill="#3a1d16"><ellipse cx="25" cy="32" rx="1.400" ry="2.200"/><ellipse cx="33" cy="35" rx="1.400" ry="2.200"/><ellipse cx="40" cy="31" rx="1.400" ry="2.200"/></g>'],
  [/mel[aã]o/, oval('#ead15a', '#c3a02c')], [/piment/, '<path d="M32 20c4-4 17-3 17 9 0 13-7 26-12 26-2 0-3-2-5-2s-3 2-5 2c-5 0-12-13-12-26 0-12 13-13 17-9z" fill="#4c9a48"/><path d="M32 22c-3 9-3 20 0 30" stroke="#2f7034" stroke-width="2" fill="none"/><path d="M32 20c0-6-1-8-5-10" stroke="#2f7034" stroke-width="4" stroke-linecap="round" fill="none"/>'],
  [/chuchu/, '<path d="M32 12c10 0 17 12 17 24 0 10-7 18-17 18s-17-8-17-18c0-12 7-24 17-24z" fill="#a5cc6f"/><path d="M32 14v36M23 18c-3 10-3 20 0 30M41 18c3 10 3 20 0 30" stroke="#78a345" stroke-width="2" fill="none"/>'],
  [/abacaxi/, '<path d="M32 22l-10-9 7 2-1-9 4 6 4-6-1 9 7-2z" fill="#3f8a4d"/><ellipse cx="32" cy="39" rx="14" ry="18" fill="#e6ad35"/><path d="M21 30l20 22M19 39l14 16M27 23l18 20M43 30L23 52M45 39L31 55M37 23L19 43" stroke="#b87a1a" stroke-width="1.700"/>'],
  [/morango/, '<path d="M32 56C22 50 13 38 15 27c1-7 11-7 17-4 6-3 16-3 17 4 2 11-7 23-17 29z" fill="#d8353b"/><path d="M32 25l-10-3 7-3 3-7 3 7 7 3z" fill="#3f8a4d"/><g fill="#ffe2a8"><circle cx="24" cy="33" r="1.300"/><circle cx="32" cy="36" r="1.300"/><circle cx="40" cy="33" r="1.300"/><circle cx="28" cy="43" r="1.300"/><circle cx="36" cy="43" r="1.300"/></g>'],
  [/ovo/, '<ellipse cx="22" cy="35" rx="10" ry="13" fill="#f2e4cf"/><ellipse cx="42" cy="35" rx="10" ry="13" fill="#e3c5a0"/><path d="M8 38h48l-4 13a4 4 0 01-4 3H16a4 4 0 01-4-3z" fill="#7d8f86"/><path d="M8 38h48l-1 4H9z" fill="#5f7168"/>'],
  [/couve|repolho|br[oó]colis/, folha('#2f7d4f', '#bfe0c4')], [/alface|r[uú]cula|agri[aã]o|espinafre/, folha('#6db04f', '#d9f0c4')], [/cheiro|salsa|coentro|cebolinha|hortel/, '<g fill="#3f9150"><circle cx="20" cy="22" r="8"/><circle cx="32" cy="16" r="9"/><circle cx="44" cy="22" r="8"/><circle cx="26" cy="28" r="7"/><circle cx="38" cy="28" r="7"/></g><path d="M32 56V26M31 54L21 28M33 54l10-26" stroke="#2c6b3a" stroke-width="3" stroke-linecap="round"/><rect x="26" y="44" width="12" height="4" rx="2" fill="#e6ad35"/>'],
]
const cache = new Map()
/** desenho pelo nome; sem desenho, mostra a inicial */
export function arte(nome) {
  if (!cache.has(nome)) { const n = nome.toLowerCase(), a = A.find(([r]) => r.test(n)); cache.set(nome, a ? `<svg viewBox="0 0 64 64" aria-hidden="true">${a[1]}</svg>` : null) }
  const a = cache.get(nome); return a ? h.cru`<span class="arte">${a}</span>` : h`<span class="arte ini">${nome.trim()[0]?.toUpperCase()}</span>`
}
