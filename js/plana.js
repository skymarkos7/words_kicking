// Para quem não tem placa de vídeo no navegador: a mesma sala numa foto só, e cada palavra é um texto comum que a física empurra.
import { Enquadre } from './enquadre.js';
import { css } from './cores.js';

const cria = (classe, pai, tipo = 'div') => { const e = Object.assign(document.createElement(tipo), { className: classe }); pai.append(e); return e; };

export class Plana extends Enquadre {
  plana = true; gravarLetra = undefined;

  constructor(canvas) {
    super(); const raiz = this.raiz = document.createElement('div'); raiz.className = 'plana'; raiz.ariaHidden = 'true'; canvas.before(raiz);
    this.foto_ = cria('', raiz, 'img'); this.foto_.alt = ''; this.tubo = cria('tubo', raiz); this.frente = cria('frente', raiz); this.textos = new Map();
  }

  async carregar(qual, base = 'img/') { this.foto_.src = `${base}${qual}-parada.webp`; await this.foto_.decode().catch(() => {}); this.escolher(qual); this.medir(this.w, this.h, this.dpr); }

  medir(w, h, dpr) {
    if (!this.m) return; this.enquadrar(w, h, dpr);
    for (const [e, r] of [[this.foto_, this.foto], [this.tubo, this.vidro]]) Object.assign(e.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
  }

  desenhar({ tv, fora, osd, zoom: z }) {
    const vivos = new Set(), v = this.vidro, k = this.pontoTV, por = (p, pai, x, y, tam) => {
      if (!p.texto) return; vivos.add(p.dono); let e = this.textos.get(p.dono); if (!e) this.textos.set(p.dono, e = Object.assign(cria('', pai, 'span'), { textContent: p.texto }));
      Object.assign(e.style, { fontSize: `${tam.toFixed(2)}px`, color: css(p.cor.map((c) => Math.min(1, c * Math.max(1, p.brilho)))), opacity: p.op, transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${p.giro.toFixed(3)}rad) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})` });
    };
    for (const p of tv) { const o = this.daTV(p.x, p.y); por(p, this.tubo, o.x - v.x, o.y - v.y, p.tam * k); }
    for (const p of fora) por(p, this.frente, p.x, p.y, p.tam);
    for (const [d, e] of this.textos) if (!vivos.has(d)) { e.remove(); this.textos.delete(d); }
    if (osd) { if (osd.parentNode !== this.tubo) this.tubo.append(osd); osd.hidden = false; } else if (this.tubo.lastChild?.nodeName === 'CANVAS') this.tubo.lastChild.hidden = true;
    if (z) this.raiz.style.transform = z.k > 1.0005 ? `translate(${(1 - z.k) * z.x}px, ${(1 - z.k) * z.y}px) scale(${z.k})` : '';
  }
}
