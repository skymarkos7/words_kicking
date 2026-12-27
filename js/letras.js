// O desenho das letras. Cada letra vira um mapa de distância (a quantos pontos está a beirada mais próxima), guardado numa
// textura só. Com ele a placa de vídeo desenha a mesma letra nítida em qualquer tamanho, com chanfro, lateral e halo.
// As letras entram na textura na primeira vez que aparecem, então qualquer palavra digitada funciona.

export const CORPO = 104, BORDA = 14, CELULA = 160, COLUNAS = 10, LINHAS = 10;   // em pontos da textura
export const FONTE = `italic 900 ${CORPO}px Archivo`;
const LONGE = 1e12;

/** Distância ao quadrado até o zero mais próximo, numa linha só (Felzenszwalb e Huttenlocher). */
function linha(f, inicio, salto, n, v, z, g) {
  for (let q = 0; q < n; q++) g[q] = f[inicio + q * salto];
  let k = 0; v[0] = 0; z[0] = -LONGE; z[1] = LONGE;
  for (let q = 1; q < n; q++) {
    let s;
    do { const r = v[k]; s = (g[q] - g[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = LONGE;
  }
  for (let q = 0, i = 0; q < n; q++) { while (z[i + 1] < q) i++; const r = v[i]; f[inicio + q * salto] = g[r] + (q - r) ** 2; }
}

/** Cobertura (0 a 255) -> distância com sinal, 128 na beirada, BORDA pontos para cada lado. */
export function distancias(alfa, w, h, alcance = BORDA) {
  const n = w * h, fora = new Float64Array(n), dentro = new Float64Array(n), m = Math.max(w, h), v = new Uint16Array(m), z = new Float64Array(m + 1), g = new Float64Array(m), sai = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const a = alfa[i] / 255, d = 0.5 - a; fora[i] = a === 1 ? 0 : a === 0 ? LONGE : Math.max(0, d) ** 2; dentro[i] = a === 1 ? LONGE : a === 0 ? 0 : Math.max(0, -d) ** 2; }
  for (const f of [fora, dentro]) { for (let x = 0; x < w; x++) linha(f, x, w, h, v, z, g); for (let y = 0; y < h; y++) linha(f, y * w, 1, w, v, z, g); }
  for (let i = 0; i < n; i++) sai[i] = Math.max(0, Math.min(255, Math.round(128 + 127 * (Math.sqrt(dentro[i]) - Math.sqrt(fora[i])) / alcance)));
  return sai;
}

export class Letras {
  /** @param {(x:number,y:number,w:number,h:number,dados:Uint8Array)=>void} gravar  onde a textura mora */
  constructor(gravar = () => {}) {
    this.gravar = gravar; this.mapa = new Map(); this.pares = new Map(); this.medidas = new Map();
    const c = this.tela = Object.assign(document.createElement('canvas'), { width: CELULA, height: CELULA });
    this.ctx = c.getContext('2d', { willReadFrequently: true }); this.ctx.font = FONTE; this.ctx.fontKerning = 'normal'; this.ctx.textBaseline = 'alphabetic';
  }

  letra(c) {
    let l = this.mapa.get(c); if (l) return l;
    const { ctx } = this, m = ctx.measureText(c), n = this.mapa.size, esq = Math.ceil(m.actualBoundingBoxLeft), dir = Math.ceil(m.actualBoundingBoxRight), cima = Math.ceil(m.actualBoundingBoxAscent), baixo = Math.ceil(m.actualBoundingBoxDescent);
    const w = Math.min(CELULA, esq + dir + 2 * BORDA), h = Math.min(CELULA, cima + baixo + 2 * BORDA), casa = n % (COLUNAS * LINHAS), cx = (casa % COLUNAS) * CELULA, cy = Math.floor(casa / COLUNAS) * CELULA;
    l = { avanca: m.width / CORPO, vazia: !(esq + dir > 0), cx, cy, w, h, // caixa dentro da textura, e onde ela fica em relação à linha de base (em corpos)
      x: -(esq + BORDA) / CORPO, y: -(cima + BORDA) / CORPO, tinta: [-m.actualBoundingBoxLeft / CORPO, m.actualBoundingBoxRight / CORPO, -m.actualBoundingBoxAscent / CORPO, m.actualBoundingBoxDescent / CORPO] };
    if (!l.vazia) {
      ctx.clearRect(0, 0, CELULA, CELULA); ctx.fillStyle = '#fff'; ctx.fillText(c, esq + BORDA, cima + BORDA);
      const d = ctx.getImageData(0, 0, w, h).data, alfa = new Uint8Array(w * h);
      for (let i = 0; i < alfa.length; i++) alfa[i] = d[i * 4 + 3];
      this.gravar(cx, cy, w, h, distancias(alfa, w, h));
    }
    this.mapa.set(c, l);
    return l;
  }

  #par(a, b) {
    const k = a + b; let v = this.pares.get(k);
    if (v === undefined) { const w = (t) => this.ctx.measureText(t).width; this.pares.set(k, v = (w(k) - w(a) - w(b)) / CORPO); }
    return v;
  }

  /** A palavra montada, com a caixa da tinta centrada em (0, 0). Tudo em corpos: multiplique pelo tamanho da letra. */
  palavra(texto) {
    let p = this.medidas.get(texto); if (p) return p;
    const letras = []; let x = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, antes = '', i = -1;
    for (const c of texto) {
      i++;
      const l = this.letra(c); if (antes) x += this.#par(antes, c) - 0.012;
      if (!l.vazia) { letras.push({ l, x, i }); x0 = Math.min(x0, x + l.tinta[0]); x1 = Math.max(x1, x + l.tinta[1]); y0 = Math.min(y0, l.tinta[2]); y1 = Math.max(y1, l.tinta[3]); }
      x += l.avanca; antes = c;
    }
    if (!letras.length) return null;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    p = { w: x1 - x0, h: y1 - y0, letras: letras.map(({ l, x: q, i: k }) => ({ l, i: k, x: q + l.x - mx, y: l.y - my })) };
    this.medidas.set(texto, p);
    return p;
  }
}
