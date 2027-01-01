// Mega Hortifruti · desenhos dos produtos: Noto Emoji (Google, licença livre OFL), todos num arquivo só para aparecerem juntos
import { h } from './base.js'
const A = [[/\b(batata[ -]doce)\b/, 2], [/\b(batata)\b/, 3], [/\b(banana)\b/, 0], [/\b(tomate)\b/, 1], [/\b(cenoura)\b/, 4], [/\b(pepino)\b/, 5], [/\b(cebolinha|cheiro|salsa|salsinha|coentro|hortela|manjericao|alecrim|tomilho)\b/, 26], [/\b(cebola)\b/, 6], [/\b(alho)\b/, 7], [/\b(laranja|tangerina|mexerica|ponkan|bergamota)\b/, 8], [/\b(maca verde)\b/, 10], [/\b(macas?)\b/, 9], [/\b(siciliano)\b/, 12], [/\b(limao|limoes)\b/, 11], [/\b(uvas?)\b/, 13], [/\b(mangas?)\b/, 14], [/\b(peras?)\b/, 15], [/\b(abacate|avocado)\b/, 16], [/\b(melancia)\b/, 17], [/\b(melao|meloes)\b/, 18], [/\b(pimentao|pimentoes)\b/, 19], [/\b(pimentas?)\b/, 20], [/\b(abacaxi)\b/, 21], [/\b(morangos?)\b/, 22], [/\b(ovos?)\b/, 23], [/\b(brocolis?|couve[ -]flor)\b/, 24], [/\b(salada|mix de folhas)\b/, 42], [/\b(couve|repolho|alface|rucula|agriao|espinafre|acelga|chicoria|almeirao)\b/, 25], [/\b(kiwi)\b/, 27], [/\b(cocos?)\b/, 28], [/\b(pessegos?|nectarina)\b/, 29], [/\b(cerejas?)\b/, 30], [/\b(milho)\b/, 31], [/\b(berinjela)\b/, 32], [/\b(gengibre)\b/, 33], [/\b(ervilhas?|vagem)\b/, 34], [/\b(feijao|feijoes)\b/, 35], [/\b(mirtilos?|blueberry)\b/, 36], [/\b(castanhas?|noz|nozes)\b/, 37], [/\b(amendoim)\b/, 38], [/\b(mel)\b/, 39], [/\b(queijos?)\b/, 40], [/\b(paes|pao)\b/, 41], [/\b(beterrabas?)\b/, 43], [/\b(leite)\b/, 44], [/\b(agua)\b/, 45], [/\b(sucos?)\b/, 46], [/\b(flor|flores)\b/, 47]]
const cache = new Map()
const acha = (nome) => { if (!cache.has(nome)) { const n = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), a = A.find(([r]) => r.test(n)); cache.set(nome, a ? a[1] : -1) } return cache.get(nome) }
/** número do desenho grande em icones/produtos/, ou -1 */
export const numArte = acha
/** desenho pelo nome; sem desenho, mostra a inicial */
export function arte(nome) {
  const n = acha(nome); return n < 0 ? h`<span class="arte ini">${nome.trim()[0]?.toUpperCase()}</span>` : h`<span class="arte" style="--x:${n % 8};--y:${Math.floor(n / 8)}"></span>`
}
