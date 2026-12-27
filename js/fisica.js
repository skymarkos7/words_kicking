// A física das palavras. Não sabe nada de tela: recebe caixas com largura e altura, devolve posições e avisa o que bateu.
//
// É a regra do logo do DVD, com três diferenças: as palavras se empurram de verdade, dá para chutar, e de vez em quando
// uma delas pega o caminho exato de um canto. Unidade: a da tela onde elas estão (pixels, ou pontos da TV). y cresce para baixo.

const PASSO = 1 / 120;
const limita = (v, a, b) => (v < a ? a : v > b ? b : v);
const acaso = (a, b) => a + Math.random() * (b - a);

/** Metade da largura e da altura que a caixa girada ocupa. */
const abraco = (p) => {
  const c = Math.abs(Math.cos(p.giro)), s = Math.abs(Math.sin(p.giro)), w = p.w * p.escala / 2, h = p.h * p.escala / 2;
  return [w * c + h * s, w * s + h * c];
};

export class Campo {
  /** @param {{w:number,h:number,ritmo:number,avisar?:(tipo:string,d:object)=>void}} o  ritmo: velocidade de cruzeiro, em unidades por segundo */
  constructor({ w, h, ritmo, avisar = () => {} }) {
    Object.assign(this, { w, h, ritmo, avisar, palavras: [], muros: [], sobra: 0, tempo: 0, cacada: null });
  }

  medir(w, h, ritmo = this.ritmo) {
    const fx = w / this.w, fy = h / this.h;
    Object.assign(this, { w, h, ritmo, cacada: null });
    for (const p of this.palavras) { p.x *= fx; p.y *= fy; p.cacando = false; this.#prender(p); }
  }

  /** Coloca uma palavra. Sem x e y, procura o lugar mais vazio. */
  por({ id, w, h, x, y, vx, vy, ...resto }) {
    const p = { id, w, h, giro: 0, vg: 0, escala: 1, massa: Math.max(w * h, 1), passo: acaso(0.85, 1.2), chute: 0, preso: 0, cacando: false, ultimo: null, ...resto };
    if (x === undefined) [x, y] = this.vaga(w, h);
    const a = acaso(0.5, 1.05) * (Math.random() < 0.5 ? 1 : -1) + (Math.random() < 0.5 ? Math.PI : 0), v = this.ritmo * p.passo;
    Object.assign(p, { x, y, vx: vx ?? Math.cos(a) * v, vy: vy ?? Math.sin(a) * v });
    this.palavras.push(p);
    return p;
  }

  tirar(p) {
    const i = this.palavras.indexOf(p);
    if (i >= 0) this.palavras.splice(i, 1);
    if (this.cacada?.p === p) this.cacada = null;
  }

  /** O ponto mais folgado entre alguns sorteados. */
  vaga(w, h) {
    let melhor = [this.w / 2, this.h / 2], folga = -Infinity;
    for (let k = 0; k < 24; k++) {
      const x = acaso(w / 2, Math.max(w / 2, this.w - w / 2)), y = acaso(h / 2, Math.max(h / 2, this.h - h / 2));
      let f = Infinity;
      for (const q of [...this.palavras, ...this.muros.map((m) => ({ x: m.x + m.w / 2, y: m.y + m.h / 2, w: m.w, h: m.h }))])
        f = Math.min(f, Math.max(Math.abs(q.x - x) - (q.w + w) / 2, Math.abs(q.y - y) - (q.h + h) / 2));
      if (f > folga) { folga = f; melhor = [x, y]; }
    }
    return melhor;
  }

  em(x, y, folga = 0) {
    for (let i = this.palavras.length - 1; i >= 0; i--) {
      const p = this.palavras[i], c = Math.cos(-p.giro), s = Math.sin(-p.giro), dx = x - p.x, dy = y - p.y;
      if (Math.abs(dx * c - dy * s) <= p.w * p.escala / 2 + folga && Math.abs(dx * s + dy * c) <= p.h * p.escala / 2 + folga) return p;
    }
    return null;
  }

  /** Chuta: a palavra sai para longe do ponto tocado, girando. força 1 = chute normal. */
  chutar(p, x, y, forca = 1) {
    let dx = p.x - x, dy = p.y - y; const d = Math.hypot(dx, dy) || 1, meio = Math.hypot(p.w, p.h) / 2;
    if (d < meio * 0.12) { const a = Math.atan2(p.vy, p.vx); dx = Math.cos(a); dy = Math.sin(a); } else { dx /= d; dy /= d; }
    dy = dy * 1.6 + (Math.abs(dy) < 0.2 ? (Math.random() < 0.5 ? -0.35 : 0.35) : 0); const n = Math.hypot(dx, dy); dx /= n; dy /= n; // palavra é larga: sem isto quase todo chute sairia de lado
    const v = this.ritmo * 7.5 * forca;
    Object.assign(p, { vx: dx * v, vy: dy * v, vg: limita((x - p.x) / (p.w / 2 || 1), -1, 1) * -9 * forca + acaso(-1.5, 1.5), chute: 1 });
    if (p.cacando) this.#desistir();
  }

  /** Escolhe uma palavra e dá a ela o caminho exato de um canto. erro: a quantas unidades do canto ela vai bater (0 = na quina). */
  cacar({ p, erro = 0 } = {}) {
    if (this.cacada || !this.palavras.length) return null;
    const candidatas = (p ? [p] : this.palavras).filter((q) => q.escala >= 1 && !q.chute && q.w < this.w * 0.6);
    let melhor = null;
    for (const q of candidatas) for (const cx of [0, 1]) for (const cy of [0, 1]) {
      const [tx, ty] = this.#alvo(q, cx, cy, erro), dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy);
      if (d < this.h * 0.45 || Math.abs(dx) < d * 0.2 || Math.abs(dy) < d * 0.2 || this.#murado(q, tx, ty)) continue;
      const vira = Math.abs(Math.atan2(q.vx * dy - q.vy * dx, q.vx * dx + q.vy * dy)), nota = vira + d / this.w; // o que menos muda de rumo, para ninguém notar
      if (!melhor || nota < melhor.nota) melhor = { p: q, cx, cy, tx, ty, nota, erro };
    }
    if (!melhor) return null;
    melhor.p.cacando = true;
    this.cacada = melhor;
    this.avisar('cacada', melhor);
    return melhor;
  }

  /** Segundos até a palavra da vez chegar no canto (Infinity se não há nenhuma a caminho). */
  get falta() {
    const c = this.cacada;
    return c ? Math.hypot(c.tx - c.p.x, c.ty - c.p.y) / (this.ritmo * 1.25) : Infinity;
  }

  andar(dt) {
    this.sobra = Math.min(this.sobra + dt, 0.1);
    while (this.sobra >= PASSO) { this.sobra -= PASSO; this.#passo(PASSO); }
  }

  // ---------------------------------------------------------------- por dentro
  #alvo(p, cx, cy, erro) {
    const w = p.w * p.escala / 2, h = p.h * p.escala / 2, x = cx ? this.w - w : w, y = cy ? this.h - h : h;
    return erro ? [x + (cx ? -erro : erro), y] : [x, y];
  }

  #murado(p, tx, ty) {
    for (const m of this.muros) for (let k = 0; k <= 12; k++) {
      const x = p.x + (tx - p.x) * k / 12, y = p.y + (ty - p.y) * k / 12;
      if (Math.abs(x - m.x - m.w / 2) < (m.w + p.w) / 2 && Math.abs(y - m.y - m.h / 2) < (m.h + p.h) / 2) return true;
    }
    return false;
  }

  #desistir() { if (this.cacada) { this.cacada.p.cacando = false; this.cacada = null; this.avisar('desistiu', {}); } }

  #prender(p) {
    const [ex, ey] = abraco(p);
    p.x = 2 * ex >= this.w ? this.w / 2 : limita(p.x, ex, this.w - ex);
    p.y = 2 * ey >= this.h ? this.h / 2 : limita(p.y, ey, this.h - ey);
  }

  #passo(dt) {
    this.tempo += dt;
    const ps = this.palavras;
    for (const p of ps) {
      if (p.cacando) this.#guiar(p); else this.#cruzeiro(p, dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
    }
    // quem pode se encostar: ordena pela esquerda e só compara vizinhos
    const ordem = ps.map((p) => { const [ex, ey] = abraco(p); return { p, ex, ey, e: p.x - ex, d: p.x + ex }; }).sort((a, b) => a.e - b.e);
    for (let i = 0; i < ordem.length; i++) for (let j = i + 1; j < ordem.length && ordem[j].e < ordem[i].d; j++) {
      if (Math.abs(ordem[i].p.y - ordem[j].p.y) < ordem[i].ey + ordem[j].ey) this.#bater(ordem[i].p, ordem[j].p);
    }
    for (const p of ps) {
      let fundo = 0;
      for (const m of this.muros) fundo = Math.max(fundo, this.#muro(p, m));
      this.#paredes(p);
      p.preso = fundo > p.h * 0.4 ? p.preso + dt : 0;
      if (p.preso > 0.8) { [p.x, p.y] = this.vaga(p.w, p.h); p.preso = 0; this.avisar('pulou', { p }); } // ficou entalada atrás de um bloco da página: reaparece onde couber
    }
  }

  #cruzeiro(p, dt) {
    const v = Math.hypot(p.vx, p.vy) || 1, alvo = this.ritmo * p.passo;
    const novo = v + (alvo - v) * (1 - Math.exp(-dt * (v > alvo ? 1.5 : 3))); // o chute perde força aos poucos; quem foi freada volta ao ritmo
    p.vx *= novo / v; p.vy *= novo / v;
    if (p.chute) { p.chute = Math.max(0, p.chute - dt * 0.9); if (novo < alvo * 1.4) p.chute = 0; }
    // movimento de DVD é na diagonal: quem anda quase reto entorta devagar
    const min = 0.34 * novo;
    if (Math.abs(p.vy) < min) p.vy += (p.vy < 0 ? -1 : 1) * novo * dt * 0.9;
    if (Math.abs(p.vx) < min) p.vx += (p.vx < 0 ? -1 : 1) * novo * dt * 0.9;
    p.vg += (-34 * Math.sin(p.giro) - 5.2 * p.vg) * dt; // volta a ficar em pé, balançando
  }

  #guiar(p) {
    const c = this.cacada, dx = c.tx - p.x, dy = c.ty - p.y, d = Math.hypot(dx, dy), v = this.ritmo * 1.25;
    p.giro *= 0.9; p.vg = 0;
    if (d <= v * PASSO * 1.01) {
      const quina = !c.erro; p.x = c.tx; p.y = c.ty; p.giro = 0; p.cacando = false; this.cacada = null;
      p.vx = (c.cx ? -1 : 1) * v * 0.72; p.vy = (c.cy ? -1 : 1) * v * 0.6 * (quina ? 1 : -1);
      if (!quina) { p.vy = (c.cy ? -1 : 1) * v * 0.6; p.vx = (c.cx ? 1 : -1) * v * 0.8; } // bateu ao lado: ainda vai encostar na outra parede
      p.ultimo = { x: this.tempo, y: this.tempo };
      this.avisar(quina ? 'canto' : 'quase', { exato: quina, p, cx: c.cx, cy: c.cy, x: c.cx * this.w, y: c.cy * this.h });
      this.avisar('parede', { p, forca: v, x: p.x, y: c.cy * this.h, nx: 0, ny: c.cy ? -1 : 1 });
      return;
    }
    p.vx = dx / d * v; p.vy = dy / d * v;
  }

  #paredes(p) {
    if (p.cacando) return;
    const [ex, ey] = abraco(p), u = (p.ultimo ??= { x: -9, y: -9 });
    const bate = (eixo, lado) => {
      const v = eixo === 'x' ? 'vx' : 'vy', forca = Math.abs(p[v]);
      if (p[v] * lado >= 0) return; // já está saindo
      p[v] = -p[v];
      p.vg += limita((eixo === 'x' ? -p.vy : p.vx) * lado / Math.max(p.w, p.h) * 0.5, -3, 3);
      const outro = u[eixo === 'x' ? 'y' : 'x']; u[eixo] = this.tempo;
      this.avisar('parede', { p, forca, x: eixo === 'x' ? (lado > 0 ? 0 : this.w) : p.x, y: eixo === 'y' ? (lado > 0 ? 0 : this.h) : p.y, nx: eixo === 'x' ? lado : 0, ny: eixo === 'y' ? lado : 0 });
      if (this.tempo - outro < 0.02 && Math.abs(p.giro) < 0.08) this.avisar('canto', { p, cx: p.x > this.w / 2 ? 1 : 0, cy: p.y > this.h / 2 ? 1 : 0, x: p.x > this.w / 2 ? this.w : 0, y: p.y > this.h / 2 ? this.h : 0 });
    };
    if (2 * ex < this.w) { if (p.x < ex) { p.x = ex; bate('x', 1); } else if (p.x > this.w - ex) { p.x = this.w - ex; bate('x', -1); } } else p.x = this.w / 2;
    if (2 * ey < this.h) { if (p.y < ey) { p.y = ey; bate('y', 1); } else if (p.y > this.h - ey) { p.y = this.h - ey; bate('y', -1); } } else p.y = this.h / 2;
  }

  /** Bloco parado da página (o título, por exemplo). Devolve o quanto a palavra entrou nele. */
  #muro(p, m) {
    if (p.cacando || m.deixa?.(p)) return 0;                       // deixa: o bloco pode abrir passagem para algumas
    const b = { x: m.x + m.w / 2, y: m.y + m.h / 2, w: m.w, h: m.h, giro: 0, escala: 1 }, c = contato(p, b);
    if (!c) return 0;
    p.x -= c.nx * c.fundo; p.y -= c.ny * c.fundo;
    const v = p.vx * c.nx + p.vy * c.ny;
    if (v > 0) { p.vx -= 2 * v * c.nx; p.vy -= 2 * v * c.ny; p.vg += limita((c.px - p.x) * c.ny - (c.py - p.y) * c.nx, -1, 1) * -1.2; this.avisar('muro', { p, muro: m, forca: v, x: c.px, y: c.py, nx: Math.abs(c.nx) > Math.abs(c.ny) ? 1 : 0 }); }
    return c.fundo;
  }

  #bater(a, b) {
    const c = contato(a, b);
    if (!c) return;
    const { nx, ny, fundo, px, py } = c, ma = a.cacando ? 0 : 1 / a.massa, mb = b.cacando ? 0 : 1 / b.massa, soma = ma + mb;
    if (!soma) return;
    const anda = Math.max(fundo - 0.05, 0) * 0.6;
    a.x -= nx * anda * ma / soma; a.y -= ny * anda * ma / soma; b.x += nx * anda * mb / soma; b.y += ny * anda * mb / soma;
    const ax = px - a.x, ay = py - a.y, bx = px - b.x, by = py - b.y;
    const vx = b.vx - b.vg * by - a.vx + a.vg * ay, vy = b.vy + b.vg * bx - a.vy - a.vg * ax, vn = vx * nx + vy * ny;
    if (vn >= 0) return;
    const ia = a.cacando ? 0 : 12 / (a.massa * (a.w * a.w + a.h * a.h)), ib = b.cacando ? 0 : 12 / (b.massa * (b.w * b.w + b.h * b.h)), ra = ax * ny - ay * nx, rb = bx * ny - by * nx;
    const j = -2 * vn / (soma + ra * ra * ia + rb * rb * ib);
    a.vx -= j * nx * ma; a.vy -= j * ny * ma; a.vg = limita(a.vg - ra * j * ia, -14, 14);
    b.vx += j * nx * mb; b.vy += j * ny * mb; b.vg = limita(b.vg + rb * j * ib, -14, 14);
    this.avisar('batida', { a, b, forca: -vn, x: px, y: py, nx, ny });
  }
}

/** Duas caixas giradas se tocam? Devolve a direção de a para b, o quanto entraram e o ponto do toque. */
export function contato(a, b) {
  const eixos = [], quinas = [a, b].map((p) => {
    const c = Math.cos(p.giro), s = Math.sin(p.giro), w = p.w * p.escala / 2, h = p.h * p.escala / 2;
    eixos.push([c, s], [-s, c]);
    return [[w, h], [-w, h], [-w, -h], [w, -h]].map(([x, y]) => [p.x + x * c - y * s, p.y + x * s + y * c]);
  });
  let fundo = Infinity, nx = 0, ny = 0;
  for (const [ex, ey] of eixos) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of quinas[0]) { const d = x * ex + y * ey; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, y] of quinas[1]) { const d = x * ex + y * ey; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    const f = Math.min(a1 - b0, b1 - a0);
    if (f <= 0) return null;
    if (f < fundo) { fundo = f; const lado = (b.x - a.x) * ex + (b.y - a.y) * ey < 0 ? -1 : 1; nx = ex * lado; ny = ey * lado; }
  }
  // o ponto do toque: a média das quinas que entraram na outra caixa
  let px = 0, py = 0, n = 0;
  const dentro = (p, x, y) => { const c = Math.cos(p.giro), s = Math.sin(p.giro), dx = x - p.x, dy = y - p.y; return Math.abs(dx * c + dy * s) <= p.w * p.escala / 2 + 0.5 && Math.abs(-dx * s + dy * c) <= p.h * p.escala / 2 + 0.5; };
  for (const [x, y] of quinas[0]) if (dentro(b, x, y)) { px += x; py += y; n++; }
  for (const [x, y] of quinas[1]) if (dentro(a, x, y)) { px += x; py += y; n++; }
  if (n) { px /= n; py /= n; } else { px = (a.x + b.x) / 2; py = (a.y + b.y) / 2; }
  return { nx, ny, fundo, px, py };
}
