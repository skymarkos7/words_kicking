// O enquadramento: qual pedaço da foto da sala aparece na janela, e onde a tela da TV cai dentro dela.
import { medidas } from './medidas.js';

export const TUBO = { w: 640, h: 470 };                          // o campo das palavras dentro da TV
export const RECUO = [0.955, 0.94], CURVA = 0.03;                // o quanto a imagem fica para dentro do vidro, e a barriga dela

export class Enquadre {
  qual = null; w = 1; h = 1; dpr = 1;

  escolher(qual) { this.qual = qual; this.m = medidas[qual]; }

  /** A TV fica à direita do texto na janela larga, e no meio na janela em pé. */
  enquadrar(w, h, dpr) {
    Object.assign(this, { w, h, dpr }); const { m } = this, pe = this.qual === 'p';
    const fw = Math.max(w, h * m.proporcao, pe ? Math.min(0.93, 560 / w) * w / m.tv[2] : 0), fh = fw / m.proporcao;              // a foto inteira, em pixels da janela
    const cx = (m.tv[0] + m.tv[2] / 2) * fw, cy = (m.tv[1] + m.tv[3] / 2) * fh, prende = (v, livre) => Math.min(0, Math.max(livre, v));
    this.foto = { x: prende((pe ? 0.5 : 0.595) * w - cx, w - fw), y: prende(pe ? 0.485 * h - cy : (h - fh) * 0.55, h - fh), w: fw, h: fh }; this.vidro = this.ret(m.tela);
  }

  /** Retângulo das medidas (0 a 1 na foto) em pixels da janela. */
  ret([x, y, w, h]) { const f = this.foto; return { x: f.x + x * f.w, y: f.y + y * f.h, w: w * f.w, h: h * f.h }; }

  /** Ponto da janela -> ponto do campo da TV (o mesmo caminho da imagem). */
  naTV(x, y) {
    const v = this.vidro, a = (x - v.x) / v.w * 2 - 1, b = (y - v.y) / v.h * 2 - 1;
    return { x: (a * (1 + CURVA * b * b) / RECUO[0] * 0.5 + 0.5) * TUBO.w, y: (b * (1 + CURVA * a * a) / RECUO[1] * 0.5 + 0.5) * TUBO.h, dentro: Math.abs(a) < 1 && Math.abs(b) < 1 };
  }

  /** Ponto do campo da TV -> ponto da janela. */
  daTV(x, y) {
    const v = this.vidro, r = (x / TUBO.w * 2 - 1) * RECUO[0], s = (y / TUBO.h * 2 - 1) * RECUO[1]; let a = r, b = s;
    for (let i = 0; i < 4; i++) { a = r / (1 + CURVA * b * b); b = s / (1 + CURVA * a * a); }
    return { x: v.x + (a + 1) / 2 * v.w, y: v.y + (b + 1) / 2 * v.h };
  }

  /** Quantos pixels da janela vale um ponto do campo da TV. */
  get pontoTV() { return this.vidro.w * RECUO[0] / TUBO.w; }
}
