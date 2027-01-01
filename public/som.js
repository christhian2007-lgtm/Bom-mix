// Mega Hortifruti · som dos vídeos: música e efeitos criados aqui mesmo, por código (sem direito autoral de ninguém), e a voz gravada pela pessoa.
const HZ = (n) => 440 * 2 ** ((n - 69) / 12)
export const MUSICAS = { animada: 'Animada', forro: 'Forró', pagode: 'Batucada', calma: 'Tranquila', '': 'Sem música' }
/** monta a trilha inteira de uma vez: música mais baixa enquanto tem voz, efeitos nas trocas de cena e a voz por cima */
export async function trilha({ dur, tipo, cortes = [], batidas = [], vozes = [] }) {
  const SR = 44100, c = new OfflineAudioContext(2, Math.ceil(dur * SR), SR), fim = c.createDynamicsCompressor(); fim.threshold.value = -12; fim.ratio.value = 5; fim.connect(c.destination)
  const m = c.createGain(), fx = c.createGain(), vz = c.createGain(); m.connect(fim); fx.connect(fim); vz.connect(fim); fx.gain.value = .5; vz.gain.value = 1.5
  const vol = .5; m.gain.setValueAtTime(vol, 0); for (const v of vozes) { m.gain.setTargetAtTime(vol * .28, Math.max(0, v.em - .12), .06); m.gain.setTargetAtTime(vol, v.em + v.som.duration, .18) } m.gain.setTargetAtTime(0, Math.max(0, dur - 1), .28)
  const rui = c.createBuffer(1, SR, SR), rd = rui.getChannelData(0); let s = 7; for (let i = 0; i < SR; i++) { s = (s * 16807) % 2147483647; rd[i] = s / 1073741823 - 1 }
  const env = (t, a, q, out = m) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + q); g.connect(out); return g }
  const tom = (t, f, a, q, onda = 'triangle', f2, out, corte) => { if (t >= dur) return; const o = c.createOscillator(); o.type = onda; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + q * .7); let n = env(t, a, q, out); if (corte) { const l = c.createBiquadFilter(); l.frequency.value = corte; l.connect(n); n = l } o.connect(n); o.start(t); o.stop(t + q + .02) }
  const chia = (t, a, q, f, tp = 'highpass', out, f2) => { if (t >= dur) return; const b = c.createBufferSource(), l = c.createBiquadFilter(); b.buffer = rui; b.loop = true; l.type = tp; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + q); l.Q.value = tp === 'bandpass' ? 1.2 : .5; b.connect(l); l.connect(env(t, a, q, out)); b.start(t, (t * 7) % .8); b.stop(t + q + .02) }
  const bum = (t, a = .9) => tom(t, 150, a, .24, 'sine', 48), pal = (t, a = .34) => { chia(t, a, .14, 1700, 'bandpass'); chia(t + .012, a * .7, .1, 2400, 'bandpass') }
  const RIT = {
    animada: { bpm: 126, ac: [[55, 59, 62], [62, 66, 69], [64, 67, 71], [60, 64, 67]], f: (t, b, ac, n) => { bum(t); if (n % 2) pal(t); chia(t + b / 2, .13, .05, 8000); for (const k of [0, .5]) tom(t + k * b, HZ(ac[0] - 12), .3, b * .42, 'sawtooth', 0, m, 520); for (let k = 0; k < 4; k++) tom(t + k * b / 4, HZ(ac[[0, 2, 1, 2][k]] + 12 + (n % 8 > 3 && k === 3 ? 12 : 0)), .12, .2, 'square', 0, m, 2600); if (n % 4 === 0) for (const a of ac) tom(t, HZ(a + 12), .07, b * 3.4, 'sawtooth', 0, m, 1500) } },
    forro: { bpm: 104, ac: [[57, 61, 64], [57, 61, 64], [62, 66, 69], [64, 68, 71]], f: (t, b, ac, n) => { bum(t, .85); tom(t + b * .75, 190, .4, .1, 'sine', 120); if (n % 2) bum(t + b * .5, .6); for (let k = 0; k < 4; k++) chia(t + k * b / 4, k === 2 ? .17 : .07, k === 2 ? .13 : .035, 7200); tom(t, HZ(ac[0] - 12), .34, b * .6, 'triangle'); tom(t + b * .75, HZ(ac[2] - 12), .26, b * .24, 'triangle'); const mel = [[12, 16, 19, 16], [19, 17, 16, 12], [12, 14, 16, 19], [21, 19, 16, 14]][n % 4]; for (let k = 0; k < 4; k++) for (const d of [-.6, .6]) tom(t + k * b / 4, HZ(ac[0] + mel[k]) + d * 2, .06, .16, 'sawtooth', 0, m, 2400) } },
    pagode: { bpm: 100, ac: [[60, 64, 67], [57, 60, 64], [62, 65, 69], [55, 59, 62]], f: (t, b, ac, n) => { bum(t + (n % 2 ? 0 : b * 0), n % 2 ? .95 : .4); const pad = n % 2 ? [1, 0, 1, 1] : [0, 1, 0, 1]; for (let k = 0; k < 4; k++) { chia(t + k * b / 4, k % 2 ? .06 : .12, .045, 6000); if (pad[k]) { tom(t + k * b / 4, 420, .2, .07, 'sine', 300); for (const a of ac) tom(t + k * b / 4, HZ(a + 12), .06, .15, 'sawtooth', 0, m, 2000) } } if (n % 4 === 3) for (const k of [.5, .75]) chia(t + k * b, .2, .08, 1400, 'bandpass'); tom(t, HZ(ac[0] - 12), .32, b * .8, 'triangle') } },
    calma: { bpm: 88, ac: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], f: (t, b, ac, n) => { if (n % 2 === 0) bum(t, .4); chia(t + b / 2, .05, .06, 7000); if (n % 4 === 0) for (const a of ac) tom(t, HZ(a), .1, b * 4, 'triangle'); for (let k = 0; k < 2; k++) { const f = HZ(ac[(n * 2 + k) % 3] + 24); tom(t + k * b / 2, f, .13, .5, 'sine'); tom(t + k * b / 2, f * 3.9, .03, .1, 'sine') } tom(t, HZ(ac[0] - 12), .2, b * .9, 'sine') } },
  }
  const r = RIT[tipo]; if (r) { const b = 60 / r.bpm; for (let n = 0, t = .02; t < dur; n++, t += b) r.f(t, b, r.ac[Math.floor(n / 4) % 4], n) }
  for (const t of cortes) chia(Math.max(0, t - .28), .5, .5, 500, 'bandpass', fx, 4200)
  for (const t of batidas) { tom(t, 120, .9, .3, 'sine', 45, fx); tom(t + .03, 1318, .18, .5, 'sine', 0, fx); tom(t + .1, 1976, .14, .6, 'sine', 0, fx) }
  for (const v of vozes) { const o = c.createBufferSource(); o.buffer = v.som; o.connect(vz); o.start(v.em) }
  return c.startRendering()
}
/** tira o silêncio do começo e do fim da gravação e deixa o volume parelho */
export function apara(b) {
  const d = b.getChannelData(0); let pico = 0; for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i])); if (pico < .012) return null
  const lim = pico * .07; let a = 0, z = d.length - 1; while (a < z && Math.abs(d[a]) < lim) a++; while (z > a && Math.abs(d[z]) < lim) z--; a = Math.max(0, a - b.sampleRate * .06 | 0); z = Math.min(d.length, z + b.sampleRate * .14 | 0); if (z - a < b.sampleRate * .25) return null
  const n = new AudioBuffer({ length: z - a, numberOfChannels: 1, sampleRate: b.sampleRate }), o = n.getChannelData(0), g = Math.min(8, .85 / pico); for (let i = 0; i < o.length; i++) o[i] = d[a + i] * g; return n
}
