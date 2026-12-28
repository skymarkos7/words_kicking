// A página: junta as palavras, a física, a sala e quem está olhando.
import { anos, historia, notes, novas } from './palavras.js';
import { Campo } from './fisica.js';
import { Letras, FONTE } from './letras.js';
import { TUBO } from './enquadre.js';
import { Cena } from './cena.js';
import { Plana } from './plana.js';
import { Som } from './som.js';
import { tom, css, longe } from './cores.js';
import { JANELA, POR_SEGUNDO } from './nuvem.js';

const $ = (s) => document.querySelector(s), acaso = (a, b) => a + Math.random() * (b - a), limita = (v, a, b) => Math.min(b, Math.max(a, v)), suave = (t) => t * t * (3 - 2 * t);
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LISTA = historia(), MEU = 'you', NA_TV = 26, NA_SALA = 90, NA_FRENTE = 44, LEQUE = [-110, -72, -36, 0, 36, 72, 110];   // quantas cabem na TV, na sala e na frente da nuvem; os tons em uso, em volta do tom do momento
const guarda = { ler: (k, v) => { try { return JSON.parse(localStorage.getItem('wk_' + k)) ?? v; } catch { return v; } }, por: (k, v) => { try { localStorage.setItem('wk_' + k, JSON.stringify(v)); } catch { /* sem espaço ou proibido: segue sem guardar */ } } };

const soTextos = (v) => (Array.isArray(v) ? v.filter((t) => typeof t === 'string' && t.trim()) : []);
let minhas = soTextos(guarda.ler('minhas', [])), cantos = +guarda.ler('cantos', 0) || 0, pronta = false, pedido = null;
const est = { ano: null, parado: calmo, tempo: 0, lento: 1, lamp: 0, acesa: true, vivo: 0, chuvisco: 1, centro: 300, sus: 0, foco: [0, 0], tremor: 0, olhar: [0, 0], mira: [0, 0], onda: [], confete: [], fila: [], falta: 0, tamTV: 60, tamFora: 40, sujo: true, proxima: 9, osd: 0, recado: null, quer: null, troca: 2, nuvem: { n: 0, alvo: 0, pronta: false } };
const tv = [], fora = [], som = new Som();
let cena, letras, campoTV, campoFora, roteiro = [];

// ---------------------------------------------------------------- palavras
const REAIS = anos().flatMap((a) => a.novas), monte = (ano) => LISTA.find((a) => a.mais && a.ano === ano), fundoDe = (m) => m.total - NA_TV - NA_FRENTE; let comuns = [], vindo = null;
const textos = (ano) => { const m = monte(ano); return m ? [...REAIS, ...comuns.slice(0, m.total - REAIS.length)] : ano === MEU ? minhas : LISTA.filter((a) => a.ano <= ano).flatMap((a) => a.novas); };
const frente = () => (cena.qual === 'p' ? 20 : NA_FRENTE);                                                                // na tela em pé, menos e maiores
/** As que ganham corpo e dá para chutar. Com milhares, a TV fica com as primeiras da vida, a sala com as últimas, e a nuvem com todas as outras. */
const naFrente = (ano) => { const l = textos(ano); return monte(ano) ? [...l.slice(0, NA_TV), ...l.slice(Math.max(NA_TV, l.length - frente()))] : l.slice(-NA_SALA); };
const carregarNuvem = () => (vindo ??= (async () => {
  try { comuns = (await import('./comuns.js')).comuns; await cena.prepararNuvem([...REAIS.slice(NA_TV), ...comuns], fundoDe(LISTA.find((a) => a.mais))); } catch { /* sem a lista, ficam o número e as palavras de verdade */ }
  est.nuvem.pronta = true;
})());
const area = (lista) => lista.reduce((s, t) => { const d = letras.palavra(t); return s + (d ? (d.w + 0.12) * (d.h + 0.12) : 0); }, 0) || 1;
const espera = (alvo) => (alvo === 'tv' ? 0.085 : 0.07);

function novaCor(p) {
  const pode = LEQUE.map((d) => (est.centro + d + 360) % 360).filter((h) => longe(h, p.h) > 50);
  p.h = pode[Math.floor(Math.random() * pode.length)]; p.alvo = tom(p.h);
}

function nascer(texto, onde) {
  const desenho = letras.palavra(texto); if (!desenho) return;
  const p = { texto, desenho, onde, h: (est.centro + LEQUE[Math.floor(Math.random() * LEQUE.length)] + 360) % 360, brilho: 1.9, q: 0, vq: 6, z: onde === 'tv' ? 1 : 0, op: 0, some: 0, incl: [0, 0], vincl: [0, 0] };
  p.cor = p.alvo = tom(p.h);
  const campo = onde === 'tv' ? campoTV : campoFora, k = onde === 'tv' ? est.tamTV : est.tamFora, o = { id: texto, w: (desenho.w + 0.10) * k, h: (desenho.h + 0.10) * k };
  if (onde === 'tv') p.corpo = campo.por(o);
  else {                                                            // sai de dentro da TV, no tamanho que tinha lá
    const c = cena.daTV(acaso(150, 490), acaso(120, 350)), a = acaso(0, 6.283), v = campo.ritmo * acaso(5, 9); p.menor = est.tamTV * cena.pontoTV / k;
    p.corpo = campo.por({ ...o, x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, escala: p.menor }); p.corpo.vg = acaso(-7, 7); p.saindo = true; est.tremor = calmo ? 0 : Math.min(5, est.tremor + 1.7); est.chuvisco = Math.max(est.chuvisco, 0.16);
  }
  p.corpo.dona = p; (onde === 'tv' ? tv : fora).push(p); som.pulo(tv.length + fora.length); contar();
}

/** Leva a sala para um ano (ou para a lista de quem visita). */
function ir(ano, { sozinho = false } = {}) {
  if (!sozinho) roteiro = [];
  est.quer = ano; const m = monte(ano); if (m && !est.nuvem.pronta) return void carregarNuvem().then(() => { if (est.quer === ano) ir(ano, { sozinho }); });
  est.nuvem.alvo = m ? fundoDe(m) : 0; est.troca = 5; const antes = est.ano; est.ano = ano; est.fila = []; est.osd = 3.4; est.sujo = true; if (antes !== null) est.chuvisco = calmo ? 0 : 0.9;
  const quer = naFrente(ano), dentro = new Set(quer.slice(0, NA_TV)), saem = new Set(quer.slice(NA_TV));
  for (const p of tv) if (!dentro.has(p.texto)) p.some ||= 0.001;
  for (const p of fora) if (!saem.has(p.texto)) p.some ||= 0.001;
  const tem = (l, t) => l.some((p) => p.texto === t && !p.some);
  for (const t of dentro) if (!tem(tv, t)) est.fila.push([t, 'tv']);
  for (const t of saem) if (!tem(fora, t)) est.fila.push([t, 'fora']);
  est.falta = antes === null ? 0.5 : 0.35; tamanhos(); rotulos(); contar();
  if (est.parado) { for (const [t, o] of est.fila.splice(0)) nascer(t, o); muros(); assentar(); setTimeout(() => { if (est.parado) { est.osd = 0; est.sujo = true; } }, 3400); }
}

/** Parado, ninguém nasce aos poucos: coloca todo mundo já espalhado. */
function assentar() {
  for (const l of [tv, fora]) for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; if (p.some) { (l === tv ? campoTV : campoFora).tirar(p.corpo); l.splice(i, 1); } else { p.z = p.op = p.corpo.escala = 1; p.saindo = false; } }
  est.tamTV = est.alvoTV; est.tamFora = est.alvoFora; medidasDosCorpos(); est.arrumando = true;
  for (const { corpo: c } of fora) { [c.x, c.y] = campoFora.vaga(c.w, c.h); c.giro = 0; } for (let i = 0; i < 90; i++) { campoTV.andar(1 / 60); campoFora.andar(1 / 60); }
  for (const p of [...tv, ...fora]) { p.q = p.vq = 0; p.incl = [0, 0]; p.vincl = [0, 0]; p.brilho = 1; p.cor = p.alvo; }
  est.nuvem.n = metaNuvem(); est.arrumando = false; est.chuvisco = est.tremor = 0; est.vivo = 1; est.lamp = alvoLamp(); est.sujo = true;
}

/** Até onde a conta da nuvem vai: passa do total para dar tempo de a última chegar ao lugar dela. */
const metaNuvem = () => (est.nuvem.alvo ? est.nuvem.alvo + JANELA : 0);

/** Quanto mais palavras acesas na sala, menos o abajur precisa. */
const alvoLamp = () => (est.acesa ? (0.92 - 0.46 * Math.min(1, (tv.length + fora.length) / 61)) * (1 - 0.8 * est.sus) : 0);

/** O tamanho da letra sai da conta de quanto espaço existe para quantas palavras. */
function tamanhos() {
  const l = naFrente(est.ano), a = l.slice(0, NA_TV), b = l.slice(NA_TV), cheio = 0.18 + 0.12 * Math.min(1, a.length / NA_TV);
  est.alvoTV = limita(Math.sqrt(cheio * TUBO.w * TUBO.h / area(a)), 20, 74);
  const livre = innerWidth * innerHeight - campoFora.muros.reduce((s, m) => s + m.w * m.h, 0), pe = cena.qual === 'p';
  if (b.length) est.alvoFora = limita(Math.sqrt((pe ? 0.21 : 0.15) * (monte(est.ano) ? 0.72 : 1) * livre / area(b)), pe ? 10.5 : 14, 88);
  else est.alvoFora ??= 40;
  const maior = (lista) => Math.max(0.1, ...lista.map((t) => (letras.palavra(t)?.w ?? 0) + 0.1));                         // a mais comprida ainda tem de caber
  est.alvoTV = Math.min(est.alvoTV, 0.92 * TUBO.w / maior(a)); if (b.length) est.alvoFora = Math.min(est.alvoFora, 0.9 * innerWidth / maior(b));
}

function medidasDosCorpos() {
  for (const [l, k] of [[tv, est.tamTV], [fora, est.tamFora]]) for (const p of l) { const c = p.corpo; c.w = (p.desenho.w + 0.10) * k; c.h = (p.desenho.h + 0.10) * k; c.massa = c.w * c.h; }
}

// ---------------------------------------------------------------- o que a física avisa
function avisar(lugar) {
  const naTV = lugar === 'tv';
  return (tipo, d) => {
    if (est.arrumando) return;
    const lado = (naTV ? cena.daTV(d.x, d.y).x : d.x) / innerWidth * 2 - 1, p = d.p?.dona;
    if (tipo === 'parede' || tipo === 'muro') {
      if (!p) return; novaCor(p); p.brilho = Math.max(p.brilho, 1.75); const f = Math.min(1.6, d.forca / (naTV ? campoTV : campoFora).ritmo);
      if (d.nx) p.vq -= 4.5 * f; else p.vq += 4.5 * f; p.vincl[0] += acaso(-1, 1) * f; p.vincl[1] += acaso(-1, 1) * f; som.nota(p.h, f, lado); if (d.muro?.tv) est.chuvisco = Math.max(est.chuvisco, 0.10 * f);
    } else if (tipo === 'batida') { const f = Math.min(1.5, d.forca / (naTV ? campoTV : campoFora).ritmo) * 0.6; for (const c of [d.a, d.b]) { const q = c.dona; if (q) { q.vq += (Math.abs(d.nx) > Math.abs(d.ny) ? -3 : 3) * f; q.vincl[0] += acaso(-0.7, 0.7) * f; } } }
    else if (tipo === 'canto' && naTV) canto(d);
    else if (tipo === 'quase' && naTV) { recado('SO CLOSE', 1.8); est.proxima = acaso(9, 16); }
  };
}

function canto(d) {
  cantos++; guarda.por('cantos', cantos); mostrarCantos(); muros(); recado('PERFECT CORNER', 2.8); som.canto(); est.proxima = acaso(28, 48);
  const p = d.p.dona; if (p) p.brilho = 3; if (calmo) return;
  const o = cena.daTV(d.x, d.y), cor = tom(p?.h ?? 80, 0.85, 0.12), dx = innerWidth / 2 - o.x, dy = innerHeight / 2 - o.y, rumo = Math.atan2(d.cy ? -1 : 0.4, d.cx ? -1 : 1);
  est.onda.push({ x: o.x, y: o.y, raio: 0, forca: 0.55, cor }); est.tremor = 7;
  const escala = Math.max(innerWidth, innerHeight) / 1400, sopa = tv.map((q) => q.texto).join('').replace(/\s/g, '');
  for (let i = 0; i < 46; i++) { const a = rumo + acaso(-1.15, 1.15), v = acaso(260, 1150) * escala, h = (est.centro + acaso(-130, 130) + 360) % 360; est.confete.push({ desenho: letras.palavra(sopa[Math.floor(Math.random() * sopa.length)]), x: o.x, y: o.y, vx: Math.cos(a) * v + dx * 0.12, vy: Math.sin(a) * v + dy * 0.1 - 260 * escala, giro: acaso(-1, 1), vg: acaso(-9, 9), tam: acaso(15, 40) * Math.max(0.72, escala), cor: tom(h), vida: acaso(1.5, 2.5), g: 1150 * escala }); }
}

function recado(texto, dura) { est.recado = texto; est.recadoAte = est.tempo + dura; est.sujo = true; if (est.parado) setTimeout(() => { if (est.parado && est.recado === texto) { est.recado = null; est.sujo = true; } }, dura * 1000); }
const mostrarCantos = () => { $('#cantos').textContent = cantos ? `${cantos} perfect corner${cantos > 1 ? 's' : ''} so far` : ''; };

// ---------------------------------------------------------------- chutar
function chutar(p, x, y, forca = 1) {
  if (est.parado) alternarPausa(false);
  const naTV = p.onde === 'tv', c = p.corpo; (naTV ? campoTV : campoFora).chutar(c, x ?? c.x + acaso(-0.4, 0.4) * c.w, y ?? c.y + acaso(0.3, 0.6) * c.h, forca);
  novaCor(p); p.brilho = 2.6; p.vq += acaso(-1, 1) * 8; p.vincl = [acaso(-5, 5), acaso(-5, 5)]; const j = naTV ? cena.daTV(c.x, c.y) : c; som.chute(j.x / innerWidth * 2 - 1); som.falar(p.texto); if (!calmo) est.tremor = Math.max(est.tremor, 3);
}

/** O que está debaixo do ponteiro. */
function em(x, y) {
  const z = zoom(); x = (x - z.x) / z.k + z.x; y = (y - z.y) / z.k + z.y;
  let c = campoFora.em(x, y, 4); if (c) return { p: c.dona, x, y };
  const t = cena.naTV(x, y); if (t.dentro) { c = campoTV.em(t.x, t.y, 5 / cena.pontoTV); return c ? { p: c.dona, x: t.x, y: t.y } : null; }
  const no = (r) => { const q = cena.ret(r); return x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h; };
  if (no(cena.m.lampada)) return { lampada: true };
  for (const [k, r] of Object.entries(cena.m.caixas)) if (no(r)) return { ano: k === MEU ? MEU : +k };
  return null;
}

// digitar uma palavra também chuta
let digitado = '', relogio = 0, ultimaLetra = -1e6;
const naSala = () => [...tv, ...fora].filter((p) => !p.some), igual = (t) => naSala().find((p) => p.texto.toLowerCase() === t), comeca = (t, menos) => naSala().some((p) => p !== menos && p.texto.toLowerCase().startsWith(t));
function tecla(e) {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const l = [...LISTA.map((a) => a.ano), MEU], i = l.indexOf(est.ano) + (e.key === 'ArrowRight' ? 1 : -1); if (l[i] !== undefined) ir(l[i]); e.preventDefault(); return; }
  const noBotao = !!e.target.closest?.('button'), espaco = e.key === ' ';
  if (espaco && !digitado) { if (noBotao) return; e.preventDefault(); if (!e.repeat && e.timeStamp - ultimaLetra > 900) alternarPausa(); return; }   // sozinho, pausa; logo depois de uma palavra, não é nada
  if (espaco) e.preventDefault(); if (e.key === 'Enter' && noBotao) return;
  if (e.key === 'Escape' || e.key === 'Backspace') digitado = e.key === 'Escape' ? '' : digitado.slice(0, -1);
  else if (e.key === 'Enter' || (espaco && igual(digitado) && !comeca(`${digitado} `))) { if (digitado) julgar(); }
  else if (e.key.length === 1 && /[\p{L}'\- ]/u.test(e.key)) digitado = (digitado + e.key.toLowerCase()).slice(-24); else return;
  const p = digitado.length > 1 && igual(digitado); if (p) { chutar(p, undefined, undefined, 1.15); if (!comeca(digitado, p)) digitado = ''; }   // de uma letra só ("I") espera: pode ser o começo de outra
  ultimaLetra = e.timeStamp; clearTimeout(relogio); relogio = setTimeout(() => { if (digitado) julgar(); est.sujo = true; }, igual(digitado) ? 600 : 1500); est.sujo = true;
}

/** Terminou de escrever: chuta a de uma letra só, ou diz em que ano a palavra chega, se chega. */
function julgar() {
  const t = digitado.trim(), p = igual(t); digitado = ''; if (p && t.length === 1) chutar(p, undefined, undefined, 1.15); if (p || t.length < 2) return;
  if (monte(est.ano)) {                                              // no meio de milhares: se está lá, ela vem
    const esta = textos(est.ano).find((x) => x.toLowerCase() === t); if (esta) { if (est.parado) alternarPausa(false); nascer(esta, 'fora'); som.falar(esta); }
    return recado(`${t.toUpperCase()}? ${esta ? 'GOT IT' : 'NOT SURE'}`, 2.2);
  }
  const a = LISTA.find((x) => x.novas.some((n) => n.toLowerCase() === t)); recado(`${t.toUpperCase()}? ${a && a.ano > est.ano ? `IN ${a.ano}` : 'NOT YET'}`, 2.2);
}

// ---------------------------------------------------------------- textos da página
const botoes = new Map();
function montarAnos() {
  const caixa = $('.anos'); let antes = null;
  for (const a of [...LISTA, { ano: MEU, novas: minhas, total: minhas.length }]) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'ano' + (antes && a.ano - antes > 1 ? ' salto' : '') + (a.ano === MEU ? ' meu' : '') + (a.mais ? ' monte' : '') });
    b.innerHTML = '<span class="quanto"></span><span class="riscos" aria-hidden="true"><i class="novas"></i><i class="velhas"></i></span><span class="quando"></span>';
    b.querySelector('.quando').textContent = a.ano; b.dataset.muro = ''; b.onclick = (e) => { if (pronta) ir(a.ano); else pedido = a.ano; if (e.detail) b.blur(); }; caixa.append(b); botoes.set(a.ano, b); antes = a.ano === MEU ? null : a.ano;
  }
  pintarAnos();
}

function pintarAnos() {
  $('.anos').classList.toggle('alto', !!monte(est.ano)); $('.anos').style.setProperty('--todas', LISTA.at(-1).total);
  for (const [ano, b] of botoes) {
    const a = ano === MEU ? { novas: minhas, total: minhas.length } : LISTA.find((x) => x.ano === ano), [n, v] = b.querySelectorAll('i'), k = a.mais ? a.total : Math.min(a.novas.length, 61);
    n.style.setProperty('--n', k); v.style.setProperty('--n', a.mais ? 0 : a.total - a.novas.length); n.classList.toggle('vazia', !a.novas.length && !a.mais); b.querySelector('.quanto').textContent = a.mais ? `${a.total / 1000}k+` : a.total || '';
    b.ariaPressed = String(ano === est.ano); b.ariaLabel = ano === MEU ? `You: ${a.total ? a.total + ' words' : 'a blank disc for your own words'}` : a.mais ? `${ano}: more than ${milhar(a.total)} words` : `${ano}: ${a.total} words, ${a.novas.length} of them new`;
  }
}

function rotulos() {
  const eu = est.ano === MEU; document.body.classList.toggle('disco', eu); document.body.classList.toggle('milhares', !!monte(est.ano)); pintarAnos(); $('#caderno').hidden = !eu; $('#nota').hidden = eu && innerWidth / innerHeight < 1.15;
  $('#nota').textContent = eu ? (minhas.length ? 'Your disc. It stays in this browser.' : 'A blank disc. How many can you fill it with?') : notes[est.ano] ?? `${LISTA.find((a) => a.ano === est.ano).novas.length} new words.`;
  $('#lista').replaceChildren(...naFrente(est.ano).map((t) => Object.assign(document.createElement('li'), { textContent: t }))); requestAnimationFrame(muros);
}

const milhar = (n) => n.toLocaleString('en-US');
/** O número grande conta as palavras que já estão na sala. */
function contar() {
  const m = monte(est.ano), vivas = tv.length + fora.length; if (m) { const n = est.nuvem.n < est.nuvem.alvo ? Math.min(m.total, Math.max(REAIS.length, vivas + Math.round(est.nuvem.n))) : m.total; $('#total').textContent = milhar(n) + (n === m.total ? '+' : ''); $('.frase').textContent = 'words I know that I know'; return mostrador(n); }
  const todas = textos(est.ano).length, n = est.fila.length ? Math.max(0, todas - NA_SALA) + [...tv, ...fora].filter((p) => !p.some).length : todas;
  $('#total').textContent = n; $('.frase').textContent = `word${n === 1 ? '' : 's'} ${est.ano === MEU ? 'you know that you know' : 'I know that I know'}`; mostrador(n);
}

const osd = Object.assign(document.createElement('canvas'), { width: TUBO.w, height: TUBO.h }), visor = Object.assign(document.createElement('canvas'), { width: 340, height: 56 }); let osdChave = '', temOSD = false;
function mostrador(n) {
  const c = visor.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 340, 56); c.fillStyle = '#fff'; c.font = '50px VT323'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(String(est.ano ?? '').toUpperCase(), 14, 29); c.textAlign = 'right'; c.fillText(n < 1000 ? `${n} WORD${n === 1 ? '' : 'S'}` : `${milhar(n)}+`, 326, 29); visor.novo = true;
}

function pintarOSD() {
  const n = tv.length + fora.length, volume = est.osd > 0 && est.ano !== null, digita = digitado.toUpperCase(), pisca = Math.floor(est.tempo * 3) % 2, fala = est.recado, chave = `${volume}|${est.ano}|${volume && n}|${digita}|${digita && pisca}|${fala}|${est.parado}`;
  if (chave === osdChave) return; osdChave = chave; temOSD = volume || !!digita || !!fala || est.parado; const c = osd.getContext('2d'), { w, h } = TUBO; c.clearRect(0, 0, w, h); osd.novo = true;
  c.font = '58px VT323'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; const diz = (t, x, y, lado = 'left') => { c.textAlign = lado; c.lineWidth = 9; c.strokeStyle = 'rgb(2 8 4 / .8)'; c.strokeText(t, x, y); c.fillStyle = '#7dff9c'; c.fillText(t, x, y); };
  if (volume) {
    diz(String(est.ano).toUpperCase(), w - 34, 62, 'right'); const max = Math.max(61, n), t = monte(est.ano) ? 40 : 26, x = 34, y = h - 62; c.font = '40px VT323'; diz('VOCABULARY', x, y); c.font = '58px VT323';
    for (let i = 0; i < t; i++) { c.fillStyle = 'rgb(2 8 4 / .8)'; c.fillRect(x + i * 22 - 2, y + 12, 18, 30); const cheio = i < Math.round(n / max * t); c.fillStyle = cheio ? '#7dff9c' : 'rgb(125 255 156 / .28)'; c.fillRect(x + i * 22, cheio ? y + 14 : y + 25, 14, cheio ? 26 : 4); }
  }
  if (est.parado) diz('PAUSE', 34, 62); if (fala) { diz(fala, w / 2, volume ? h / 2 : h - 34, 'center'); } if (digita && !fala) diz(`>${digita}${pisca ? '_' : ' '}`, 34, volume ? 118 : h - 34);
}

// ---------------------------------------------------------------- janela
let qualidade = 1;
async function medir() {
  const w = innerWidth, h = innerHeight, qual = w / h < 1.15 ? 'p' : 'l', mudou = campoFora.w !== w || campoFora.h !== h;
  if (cena.qual !== qual) {
    await cena.carregar(qual).catch((e) => { if (!cena.qual) throw e; });                 // sem as fotos da outra posição, fica com as que já tem
    if (w !== innerWidth || h !== innerHeight) return medir();                           // girou de novo enquanto elas vinham
  }
  cena.medir(w, h, Math.min(devicePixelRatio || 1, 2) * qualidade); campoFora.medir(w, h, (w * h) ** 0.5 * 0.085); muros(); est.sujo = true; if (est.parado && mudou && est.ano !== null) assentar();
}

/** O título, os anos e os botões seguram as palavras que estão do lado de fora. */
function muros() {
  const c = $('.camera'), t = c.style.transform; c.style.transform = '';                 // mede sem a aproximação da câmera
  campoFora.muros = [...document.querySelectorAll('[data-muro]')].map((e) => { const r = e.getBoundingClientRect(), f = 8; return { x: r.x - f, y: r.y - f, w: r.width + 2 * f, h: r.height + 2 * f }; }).filter((m) => m.w > 20 && m.h > 20);
  const l = [...document.querySelectorAll('main [data-muro]')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 20), menor = (f) => Math.min(...l.map(f)), maior = (f) => Math.max(...l.map(f));
  est.coluna = l.length && cena.qual !== 'p' ? { x: menor((r) => r.left), y: menor((r) => r.top), w: maior((r) => r.right) - menor((r) => r.left), h: maior((r) => r.bottom) - menor((r) => r.top), piso: 0.18, beira: 120 } : null;   // no computador, a coluna do texto inteira descansa da nuvem
  c.style.transform = t; const v = est.vidro = cena.vidro; campoFora.muros.push({ ...v, tv: true, deixa: (c) => c.dona.saindo || c.dona.some });   // quem saiu da TV não volta para a frente da tela
  if (est.ano !== null) tamanhos(); est.sujo = true;
}

const zoom = () => ({ x: est.foco[0], y: est.foco[1], k: 1 + 0.06 * est.sus });

function alternarPausa(v = !est.parado) { est.parado = v; $('#pausa').ariaPressed = String(v); est.sujo = true; }

// ---------------------------------------------------------------- cada quadro
let antes = 0, medidos = 0, soma = 0, semCorte = 0, chega = false;
function quadro(agora) {
  requestAnimationFrame(quadro);
  const real = Math.min((agora - antes) / 1000, 0.25), dt = Math.min(real, 0.05); antes = agora; if (est.parado && !est.sujo) return; est.sujo = false; ritmo(real);
  passo(est.parado ? 0 : dt); desenhar(est.parado ? 0 : dt);
}

/** Aparelho lento: desenha com menos pontos em vez de engasgar. Se não adiantou (bateria economizando, por exemplo), volta e não insiste. */
function ritmo(s) {
  if (chega || document.hidden || est.tempo < 3) return; soma += s; if (++medidos < 90) return;
  const media = soma / medidos; medidos = soma = 0;
  if (semCorte && media > semCorte * 0.85) { qualidade /= 0.75; chega = true; medir(); }
  else if (media > 0.036 && qualidade > 0.5) { semCorte = media; qualidade *= 0.75; medir(); }
  else semCorte = 0;
}

function passo(dt) {
  est.tempo += dt; const k = (s) => 1 - Math.exp(-dt / s), indo = campoTV.falta < 1.5, ds = dt * est.lento;
  // o ritmo da história
  if (roteiro.length && (roteiro[0].em -= dt) <= 0) ir(roteiro.shift().ano, { sozinho: true });
  est.falta -= dt; while (est.fila.length && est.falta <= 0) { const [t, o] = est.fila.shift(); nascer(t, o); est.falta += espera(o); } if (!est.fila.length) est.falta = Math.max(est.falta, 0);
  const nu = est.nuvem, meta = metaNuvem(); if (nu.n !== meta) { nu.n = nu.n < meta ? Math.min(meta, nu.n + POR_SEGUNDO * dt) : Math.max(meta, nu.n - 4800 * dt); if (monte(est.ano)) contar(); }
  if (nu.alvo && !est.fila.length && nu.n === meta && (est.troca -= ds) <= 0) trocar();
  if (est.osd > 0 && !est.fila.length) est.osd -= dt; if (est.recado && est.tempo > est.recadoAte) est.recado = null;
  if ((est.proxima -= ds) <= 0 && !est.fila.length && !campoTV.cacada && tv.length && est.ano !== null) est.proxima = campoTV.cacar({ erro: Math.random() < 0.33 ? acaso(11, 20) : 0 }) ? 60 : 1.5;
  // suspense: a palavra da vez vai chegar no canto
  if (indo) { const c = campoTV.cacada; est.foco = Object.values(cena.daTV(c.cx * TUBO.w, c.cy * TUBO.h)); }
  if (!calmo) { est.sus += ((indo ? 1 : 0) - est.sus) * k(indo ? 0.45 : 0.32); est.lento += ((indo ? 0.36 : 1) - est.lento) * k(indo ? 0.22 : 0.12); }
  campoTV.andar(ds); campoFora.andar(ds);
  est.centro = (est.centro + dt * 4.2) % 360; est.vivo += (1 - est.vivo) * k(0.35); est.chuvisco = Math.max(0, est.chuvisco - dt * 2.1); est.tremor *= Math.exp(-dt * 9);
  est.lamp += (alvoLamp() - est.lamp) * k(est.acesa ? 0.4 : 0.05);
  est.tamTV += (est.alvoTV - est.tamTV) * k(0.25); est.tamFora += (est.alvoFora - est.tamFora) * k(0.3); medidasDosCorpos();
  for (const l of [tv, fora]) for (let i = l.length - 1; i >= 0; i--) {
    const p = l[i], c = p.corpo, vez = campoTV.cacada?.p === c;
    p.vq += (-430 * p.q - 17 * p.vq) * dt; p.q = limita(p.q + p.vq * dt, -0.34, 0.34); p.brilho += ((l === tv && est.sus > 0.05 && !vez ? 1 - 0.62 * est.sus : vez ? 1 + 0.9 * est.sus : 1) - p.brilho) * k(0.17); for (let j = 0; j < 3; j++) p.cor = p.cor.map((v, n) => v + (p.alvo[n] - v) * k(0.10));
    for (let j = 0; j < 2; j++) { p.vincl[j] += (-60 * p.incl[j] - 5 * p.vincl[j]) * dt; p.incl[j] = limita(p.incl[j] + p.vincl[j] * dt, -0.7, 0.7); }
    p.op = Math.min(1, p.op + dt / 0.12); if (p.z < 1) { p.z = Math.min(1, p.z + dt / 0.75); c.escala = p.menor + (1 - p.menor) * suave(p.z); }
    if (p.saindo) { const v = est.vidro; if (!v || Math.abs(c.x - v.x - v.w / 2) > (v.w + c.w) / 2 || Math.abs(c.y - v.y - v.h / 2) > (v.h + c.h) / 2) p.saindo = false; }
    if (p.some) {                                                    // vai embora: a de fora volta para dentro da TV
      p.some += dt / (l === tv ? 0.22 : 0.55); if (l === fora) { const o = cena.daTV(320, 235), t = k(0.12); c.x += (o.x - c.x) * t; c.y += (o.y - c.y) * t; c.escala = Math.max(0.05, 1 - suave(Math.min(1, p.some)) * 0.8); }
      if (p.some >= 1) { (l === tv ? campoTV : campoFora).tirar(c); l.splice(i, 1); }
    }
  }
  for (const c of est.confete) { c.vy += c.g * ds; c.vx *= Math.exp(-ds * 0.7); c.x += c.vx * ds; c.y += c.vy * ds; c.giro += c.vg * ds; c.vida -= ds; } est.confete = est.confete.filter((c) => c.vida > 0 && c.y < innerHeight + 80);
  for (const o of est.onda) { o.raio += ds * 1.05; o.forca *= Math.exp(-ds * 1.7); } est.onda = est.onda.filter((o) => o.raio < 1.5);
  for (let j = 0; j < 2; j++) est.olhar[j] += (est.mira[j] - est.olhar[j]) * k(0.35);
}

/** Na frente da nuvem as palavras se revezam: uma volta para a TV, outra sai. */
function trocar() {
  est.troca = 1.5; const velha = fora.find((p) => !p.some && p.z === 1); if (!velha) return; velha.some = 0.001; if (fora.length > frente() + 1) return;
  const l = textos(est.ano), t = l[Math.floor(acaso(NA_TV, l.length))]; if (!naSala().some((p) => p.texto === t)) est.fila.push([t, 'fora']);
}

function desenhar(dt) {
  const t = est.tempo, longe_ = Math.max(innerWidth, innerHeight) * 1.05, meio = [innerWidth * 0.52, innerHeight * 0.47], fundo = 0.36, aceso = (p) => (digitado && p.texto.toLowerCase().startsWith(digitado) ? (l) => (l.i < digitado.length ? 1 : 0) : undefined);
  const item = (p, tam) => { const c = p.corpo, some = p.onde === 'tv' ? 1 - suave(Math.min(1, p.some)) : c.escala; return { dono: p, texto: p.texto, letras: p.desenho.letras, larg: p.desenho.w, alt: p.desenho.h, x: c.x, y: c.y, giro: c.giro, sx: (1 + p.q) * some, sy: (1 - p.q * 0.8) * some, tam, cor: p.cor, brilho: p.brilho * (p === sobre ? 1.35 : 1), op: p.op * (p.some && p.onde !== 'tv' ? 1 - suave(limita(p.some * 1.6 - 0.6, 0, 1)) : 1), aceso: aceso(p) }; };
  const relevo = (o, incl) => { const c = Math.cos(o.giro), s = Math.sin(o.giro), dx = (o.x - meio[0]) / longe_ * fundo + incl[0] * 0.16, dy = (o.y - meio[1]) / longe_ * fundo + incl[1] * 0.16; o.fundo = [(dx * c + dy * s) / (o.sx || 1) * Math.min(o.sx, 1), (-dx * s + dy * c) / (o.sy || 1) * Math.min(o.sy, 1)]; return o; };
  const confete = est.confete.map((c) => relevo({ letras: c.desenho.letras, larg: c.desenho.w, alt: c.desenho.h, x: c.x, y: c.y, giro: c.giro, sx: 1, sy: 1, tam: c.tam, cor: c.cor, brilho: 1.5, op: Math.min(1, c.vida * 2.5) }, [Math.sin(c.giro * 2) * 0.8, Math.cos(c.giro * 1.7) * 0.8]));
  pintarOSD(); const respira = calmo ? 0 : 1, a = est.tremor;
  cena.desenhar({ tv: tv.map((p) => item(p, est.tamTV)), fora: [...fora.map((p) => relevo(item(p, est.tamFora), p.incl)), ...confete], luz: { lamp: est.lamp * (0.985 + 0.015 * Math.sin(t * 13)), fill: 0.95 - 0.25 * est.sus, tv: 2.6 * est.vivo, fora: 4.2 }, osd: temOSD ? osd : null, visor, dt, tempo: t, chuvisco: est.chuvisco, vivo: est.vivo, nuvem: { n: est.nuvem.n, alvo: est.nuvem.alvo, cores: LEQUE.map((d) => tom((est.centro + d + 360) % 360)), muros: est.coluna ? [...campoFora.muros, est.coluna] : campoFora.muros },
    olhar: [(est.olhar[0] + Math.sin(t * 0.31) * 0.35 * respira) * 26, (est.olhar[1] + Math.sin(t * 0.23 + 1) * 0.3 * respira) * 12], zoom: zoom(), tremor: [Math.sin(t * 91) * a, Math.cos(t * 77) * a * 0.7], onda: est.onda });
  if (!calmo) { const z = zoom(), k = z.k > 1.0005 ? `translate(${((1 - z.k) * z.x).toFixed(2)}px, ${((1 - z.k) * z.y).toFixed(2)}px) scale(${z.k.toFixed(4)})` : ''; if (k !== est.camera) { est.camera = k; $('.camera').style.transform = k; } }   // o texto anda junto com a câmera
  if (Math.floor(t * 2) !== est.marca) { est.marca = Math.floor(t * 2); document.documentElement.style.setProperty('--cor', css(tom(est.centro, 0.78, 0.16))); }
}

// ---------------------------------------------------------------- começo
let sobre = null;
function ouvir() {
  const c = $('#sala'), mudaMao = (a) => document.body.classList.toggle('sobre-palavra', !!a);
  c.addEventListener('pointermove', (e) => { est.mira = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; if (e.pointerType === 'mouse') { const a = em(e.clientX, e.clientY); sobre = a?.p ?? null; mudaMao(a); } });
  c.addEventListener('pointerleave', () => { sobre = null; mudaMao(null); est.mira = [0, 0]; });
  c.addEventListener('pointerdown', (e) => { if (e.button) return; const a = em(e.clientX, e.clientY); if (!a) return; if (a.p) chutar(a.p, a.x, a.y); else if (a.lampada) { est.acesa = !est.acesa; if (est.parado) est.lamp = alvoLamp(); est.sujo = true; } else ir(a.ano); });
  addEventListener('keydown', tecla); let espera_; addEventListener('resize', () => { clearTimeout(espera_); espera_ = setTimeout(medir, 80); });
  const solta = (e) => { if (e.detail) e.currentTarget.blur(); };
  $('#som').onclick = (e) => { som.ligar(!som.ligado); $('#som').ariaPressed = String(som.ligado); recado(som.ligado ? 'SOUND ON' : 'MUTE', 1.4); solta(e); };
  $('#pausa').onclick = (e) => { alternarPausa(); solta(e); }; addEventListener('hashchange', doEndereco); document.addEventListener('visibilitychange', () => { antes = performance.now(); som.acordar(); }); addEventListener('pointerdown', () => som.acordar());
  $('#palavra').onpaste = (e) => { const t = e.clipboardData?.getData('text') ?? '', i = e.target; if (!/\n/.test(t.trim())) return; e.preventDefault(); i.setRangeText(t.trim().split(/\s*\n\s*/).join(', '), i.selectionStart, i.selectionEnd, 'end'); };   // uma por linha também vale
  $('#caderno').onsubmit = (e) => {
    e.preventDefault(); const i = $('#palavra'), outra = soTextos(guarda.ler('minhas', [])), juntou = outra.length > minhas.length; if (juntou) minhas = outra;   // outra aba pode ter escrito
    const n = novas(i.value.split(/[,;\n"[\]]+/).map((t) => t.trim().slice(0, 24)), new Set(minhas.map((x) => x.toLowerCase()))); i.value = ''; if (!n.length) return;
    minhas = [...minhas, ...n]; guarda.por('minhas', minhas); roteiro = []; if (est.parado) alternarPausa(false); if (juntou || minhas.length > NA_SALA) return ir(MEU);
    for (const t of n) est.fila.push([t, minhas.indexOf(t) < NA_TV ? 'tv' : 'fora']); tamanhos(); rotulos(); contar();
  };
  $('#copiar').onclick = async (e) => { const t = JSON.stringify(minhas); try { await navigator.clipboard.writeText(t); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Could not copy'; } setTimeout(() => { e.target.textContent = 'Copy my list'; }, 1600); };
  $('#apagar').onclick = (e) => { if (e.target.dataset.certo !== '1') { e.target.dataset.certo = '1'; e.target.textContent = `Erase ${minhas.length} words?`; setTimeout(() => { e.target.dataset.certo = ''; e.target.textContent = 'Start over'; }, 3000); return; } minhas = []; guarda.por('minhas', minhas); e.target.dataset.certo = ''; e.target.textContent = 'Start over'; ir(MEU); };
  c.addEventListener('webglcontextlost', (e) => {                      // recarrega duas vezes; se continuar caindo, segue sem a placa
    e.preventDefault(); if (cena.plana) return; let n = 9; try { n = sessionStorage.wk_quedas = (+sessionStorage.wk_quedas || 0) + 1; } catch { /* sem onde contar */ }
    if (n > 2) return semPlaca().then(medir); if (est.ano) history.replaceState(null, '', `#${est.ano}`); location.reload();
  });
}

function doEndereco() { const h = location.hash.slice(1), ano = h === MEU ? MEU : LISTA.find((a) => String(a.ano) === h)?.ano; if (ano) ir(ano); return !!ano; }

/** Sem placa de vídeo, ou sem as fotos dela: a sala numa foto só, com as palavras em texto. */
async function semPlaca() {
  const c = $('#sala'), n = new Plana(c); c.style.opacity = 0; await n.carregar(innerWidth / innerHeight < 1.15 ? 'p' : 'l'); cena = n; letras = new Letras(); if (comuns.length) await n.prepararNuvem([...REAIS.slice(NA_TV), ...comuns], fundoDe(LISTA.find((a) => a.mais)));
}

async function comecar() {
  if (matchMedia('(hover: none)').matches) $('#como').textContent = 'Tap a word to kick it.';
  mostrarCantos(); montarAnos(); $('#pausa').ariaPressed = String(est.parado);
  await Promise.allSettled([document.fonts.load(FONTE, 'Words'), document.fonts.load('58px VT323', '2024')]);                 // sem as fontes, segue com as do aparelho
  try { cena = new Cena($('#sala')); letras = new Letras(cena.gravarLetra); } catch { await semPlaca(); }
  campoTV = new Campo({ ...TUBO, ritmo: 78, avisar: avisar('tv') }); campoFora = new Campo({ w: innerWidth, h: innerHeight, ritmo: 100, avisar: avisar('fora') });
  try { await medir(); } catch { await semPlaca(); await medir(); } ouvir(); pronta = true;
  if (pedido !== null) ir(pedido); else if (!doEndereco()) { if (calmo) ir(LISTA.at(-1).ano); else { ir(LISTA[0].ano, { sozinho: true }); roteiro = LISTA.slice(1).map((a, i) => ({ ano: a.ano, em: i ? 4.6 : 5.6 })); setTimeout(carregarNuvem, 1500); } }
  document.body.classList.add('pronta'); requestAnimationFrame((t) => { antes = t; quadro(t); });
}

window.wordsKicking = { go: ir, kick: (t) => { const p = [...tv, ...fora].find((q) => q.texto.toLowerCase() === String(t).toLowerCase()); if (p) chutar(p); return !!p; }, corner: () => { est.proxima = 0; }, passo, desenhar, est, tv, fora, get cena() { return cena; }, get campoTV() { return campoTV; }, get campoFora() { return campoFora; } };
comecar();
