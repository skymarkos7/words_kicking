// A sala e as letras, na placa de vídeo (WebGL2), sem biblioteca.
//
// A sala é uma foto? São quatro: a mesma cena com uma luz acesa de cada vez (abajur, rua, TV, palavras do lado de fora).
// Luz se soma, então a página acende cada uma com a força e a cor que quiser, e a TV e as palavras iluminam a sala de verdade.
import * as S from './sombras.js';
import { Enquadre, TUBO, RECUO, CURVA } from './enquadre.js';
import { CELULA, COLUNAS, LINHAS, CORPO, BORDA } from './letras.js';
import * as N from './nuvem.js';

const POR_LETRA = 24, LETRAS = 1600;

export class Cena extends Enquadre {
  graos = 1;                                                     // granulado de filme; 0 para gravar o GIF, que não gosta de ruído

  constructor(canvas) {
    super(); const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem WebGL2');
    Object.assign(this, { canvas, gl, meio: !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')), fotos: {} });
    this.prog = { luz: this.#programa(S.cheio, S.luz), borrar: this.#programa(S.cheio, S.borrar), resto: this.#programa(S.cheio, S.resto), sala: this.#programa(S.cheio, S.sala), chapada: this.#programa(S.letraV, S.chapadaF), acrilico: this.#programa(S.letraV, S.acrilicoF), nuvem: this.#programa(S.nuvemV, S.nuvemF) };
    // letras: um retângulo por letra, dados num buffer só
    this.dados = new Float32Array(LETRAS * POR_LETRA); this.buf = gl.createBuffer(); this.vao = gl.createVertexArray(); this.vazio = gl.createVertexArray();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.dados.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, POR_LETRA * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    this.atlas = this.#textura(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, CELULA * COLUNAS, CELULA * LINHAS, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    this.visor = this.#textura();
    this.pesos = { tv: new Float32Array(72), frente: new Float32Array(72) };
  }

  /** Recebe o desenho de uma letra nova. */
  gravarLetra = (x, y, w, h, dados) => {
    const { gl } = this; gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, CELULA, CELULA, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(CELULA * CELULA)); // apaga a letra que morava ali
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RED, gl.UNSIGNED_BYTE, dados);
  };

  /** Pinta a folha da nuvem, algumas linhas por vez para a página não engasgar. `folga` espera o próximo quadro. */
  async prepararNuvem(lista, faixa, folga = () => new Promise((f) => setTimeout(f, 12))) {
    const { gl } = this, w = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), c = Object.assign(document.createElement('canvas'), { width: w, height: N.LINHA * N.FAIXA }), x = c.getContext('2d', { willReadFrequently: true });
    const { caixas, altura } = N.arrumar(lista, w, x), h = Math.ceil(altura / c.height) * c.height, t = this.#textura(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, null);
    x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
    for (let y = 0, i = 0; y < h; y += c.height) {
      x.fillStyle = '#000'; x.fillRect(0, 0, w, c.height); x.fillStyle = '#fff'; for (; i < lista.length && caixas[i * 4 + 1] < y + c.height; i++) x.fillText(lista[i], caixas[i * 4] + 2, caixas[i * 4 + 1] - y + 14);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RED, gl.UNSIGNED_BYTE, c); await folga();
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [i, d] of [N.sorte(lista.length), caixas].entries()) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); this.nuvem = { t, vao, w, h, total: lista.length, faixa };
  }

  #nuvem(e, vira, z = { x: 0, y: 0, k: 1 }, tr = [0, 0]) {
    const { gl, nuvem: v, prog: { nuvem: p } } = this, n = Math.min(v.total, Math.ceil(e.nuvem.n)), b = this.ret(this.m.tv), u = p.u, m = e.nuvem.muros.slice(0, 14); this.#usar(p); this.#tex('uFolha', v.t, 0);
    gl.uniform2f(u.uTam, this.w, this.h); gl.uniform2f(u.uFolhaTam, v.w, v.h); gl.uniform2f(u.uTreme, ...tr); gl.uniform2f(u.uGiro, N.GIRO.deita, N.GIRO.longe); gl.uniform3f(u.uZoom, z.x, z.y, z.k); gl.uniform4f(u.uTv, b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2);
    for (const [k, x] of [['uVira', vira], ['uTempo', e.tempo], ['uN', e.nuvem.n], ['uJanela', N.JANELA], ['uFaixa', v.faixa], ['uCorpo', N.CORPO], ['uLetra', Math.max(3.6, b.w * 0.0142)], ['uForca', vira < 0 ? 0.3 : 0.7], ['uOpaca', 0.5]]) gl.uniform1f(u[k], x);
    gl.uniform3fv(u['uCores[0]'], e.nuvem.cores.flat()); gl.uniform1i(u.uQuantos, m.length); gl.uniform4fv(u['uMuros[0]'], m.flatMap((r) => [r.x, r.y, r.w, r.h])); gl.uniform2fv(u['uPiso[0]'], m.flatMap((r) => (r.tv ? [0.05, 40] : [r.piso ?? 0.03, r.beira ?? 46])));
    gl.bindVertexArray(v.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }

  async carregar(qual, base = 'img/') {
    if (!this.fotos[qual]) {
      const nomes = ['lamp', 'fill', 'tv', 'front', 'vidro', 'fundo', 'luz-tv', 'luz-front'];
      const ims = await Promise.all(nomes.map(async (n) => { const i = new Image(); i.src = `${base}${qual}-${n}.webp`; await i.decode(); return i; }));
      const { gl } = this, t = {};
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      nomes.forEach((n, i) => { t[n] = this.#textura(); const cinza = i > 3; gl.texImage2D(gl.TEXTURE_2D, 0, cinza ? gl.R8 : gl.RGB8, cinza ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, ims[i]); if (!cinza) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } });
      this.fotos[qual] = t;
    }
    this.escolher(qual); this.medir(this.w, this.h, this.dpr);
  }

  /** Tamanho da janela: refaz o enquadramento e as texturas que dependem dele. */
  medir(w, h, dpr) {
    if (!this.m) return Object.assign(this, { w, h, dpr }); this.enquadrar(w, h, dpr);
    const { gl, m, vidro } = this, W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    const tw = Math.round(Math.min(1280, Math.max(420, vidro.w * dpr * 1.2)) / 2) * 2, th = Math.round(tw * TUBO.h / TUBO.w / 2) * 2;
    this.linhas = Math.min(235, Math.max(70, vidro.h * dpr / 3.2));
    if (this.tela?.[0].w !== tw) { this.tela?.forEach((f) => this.#solta(f)); this.tela = [this.#alvo(tw, th), this.#alvo(tw, th)]; this.brilho?.forEach((f) => this.#solta(f)); this.brilho = [this.#alvo(tw >> 2, th >> 2), this.#alvo(tw >> 2, th >> 2)]; }
    const q = Math.min(1, 420 / Math.max(w, h)), aw = Math.max(8, Math.round(w * q)), ah = Math.max(8, Math.round(h * q));
    if (this.fora?.[0].w !== aw || this.fora?.[0].h !== ah) { this.fora?.forEach((f) => this.#solta(f)); this.fora = [this.#alvo(aw, ah), this.#alvo(aw, ah)]; }
    const [pw, ph] = m.pedaco; if (this.luzes?.[0].w !== pw || this.luzes?.[0].h !== ph) { this.luzes?.forEach((f) => this.#solta(f)); this.luzes = [this.#alvo(pw, ph, this.meio), this.#alvo(pw, ph, this.meio)]; }
  }

  /**
   * @param {object} e
   *   tv, fora: listas de { letras, x, y, giro, sx, sy, tam, cor:[r,g,b], brilho, aceso, op, fundo:[x,y] }  (x, y no campo da TV ou em pixels da janela)
   *   luz: { lamp, fill, tv, fora }; osd: canvas; visor: canvas; dt, tempo, chuvisco, vivo, olhar:[x,y], zoom:{x,y,k}, tremor:[x,y]
   */
  desenhar(e) {
    const { gl, m, prog } = this; if (!m) return;
    const f = this.foto, T = this.tela, [de, para] = this.par ? [T[0], T[1]] : [T[1], T[0]]; this.par = !this.par;
    // 1. a imagem da TV, por cima do resto da anterior
    gl.disable(gl.BLEND); this.#para(para); this.#usar(prog.resto); this.#tex('uDe', de.t, 0); const g = (s) => (e.dt ? Math.exp(-e.dt / s) : 0); gl.uniform3f(prog.resto.u.uGuarda, g(0.050), g(0.042), g(0.060)); this.#cheio(-1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.#letras(prog.chapada, e.tv, TUBO.w, TUBO.h, -1, false, 1);
    if (e.osd) this.#colar(e.osd, para);
    // 2. o halo dela
    gl.disable(gl.BLEND); this.#borra(para, this.brilho, [[1, 1], [2.2, 2.2]]);
    // 3. as palavras de fora, chapadas e pequenas, só para o halo
    this.#para(this.fora[0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const temNuvem = !!this.nuvem && e.nuvem?.n > 0, temFora = e.fora.length > 0 || temNuvem;
    if (temFora) { gl.enable(gl.BLEND); if (temNuvem) this.#nuvem(e, -1); this.#letras(prog.chapada, e.fora, this.w, this.h, -1, false, 1); gl.disable(gl.BLEND); this.#borra(this.fora[0], this.fora, [[1.2, 1.2], [3, 3]]); }
    // 4. quanto de luz cada pedaço joga na sala
    this.#pesar(e);
    for (const [k, qual, grade, pesos] of [[0, 'luz-tv', m.gradeTV, this.pesos.tv], [1, 'luz-front', m.grade, this.pesos.frente]]) {
      this.#para(this.luzes[k]); this.#usar(prog.luz); this.#tex('uAtlas', this.fotos[this.qual][qual], 0); gl.uniform3fv(prog.luz.u['uPesos[0]'], pesos); gl.uniform2f(prog.luz.u.uGrade, ...grade); gl.uniform2f(prog.luz.u.uMeio, 0.5 / m.pedaco[0], 0.5 / m.pedaco[1]); this.#cheio(-1);
    }
    // 5. a sala
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); const p = prog.sala, u = p.u, t = this.fotos[this.qual], z = e.zoom ?? { x: 0, y: 0, k: 1 }, tr = e.tremor ?? [0, 0]; this.#usar(p);
    [['uLamp', t.lamp], ['uFill', t.fill], ['uTv', t.tv], ['uFrente', t.front], ['uLuzTv', this.luzes[0].t], ['uLuzFrente', this.luzes[1].t], ['uFundo', t.fundo], ['uMasc', t.vidro], ['uTela', para.t], ['uBrilho', this.brilho[0].t], ['uFora', this.fora[0].t], ['uVisor', this.visor]].forEach(([n, x], i) => this.#tex(n, x, i));
    if (e.visor) this.#mostrador(e.visor);
    const vw = this.w / z.k, vh = this.h / z.k, vx = z.x * (1 - 1 / z.k), vy = z.y * (1 - 1 / z.k); // aproxima em volta de (z.x, z.y)
    gl.uniform4f(u.uVista, (vx + tr[0] - f.x) / f.w, (vy + tr[1] - f.y) / f.h, vw / f.w, vh / f.h); gl.uniform4f(u.uEscala, ...m.escala); gl.uniform4f(u.uRetTela, ...m.tela); gl.uniform4f(u.uRetVisor, ...m.visor);
    gl.uniform2f(u.uPeso, e.luz.lamp, e.luz.fill); gl.uniform2f(u.uOlhar, (e.olhar?.[0] ?? 0) / f.w, (e.olhar?.[1] ?? 0) / f.h); gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform2f(u.uTubo, ...RECUO);
    gl.uniform1f(u.uGraos, this.graos); gl.uniform1f(u.uFundo0, m.fundo0); gl.uniform1f(u.uTempo, e.tempo % 100); gl.uniform1f(u.uChuvisco, e.chuvisco); gl.uniform1f(u.uLinhas, this.linhas); gl.uniform1f(u.uCurva, CURVA); gl.uniform1f(u.uLado, this.qual === 'l' ? 0.42 : 0); gl.uniform1f(u.uVivo, e.vivo); this.#cheio(1);
    // 6. as palavras que saíram
    if (temFora) { gl.enable(gl.BLEND); if (temNuvem) this.#nuvem(e, 1, z, tr); this.#letras(prog.acrilico, e.fora, this.w, this.h, 1, true, 1, z, tr); gl.disable(gl.BLEND); }
  }

  // ---------------------------------------------------------------- por dentro
  #letras(prog, palavras, w, h, vira, relevo, brilho, z = { x: 0, y: 0, k: 1 }, tr = [0, 0]) {
    const { gl, dados: d } = this; let n = 0; const por = (p, l, parte) => {
      if (n >= LETRAS) return; const o = n++ * POR_LETRA, c = Math.cos(p.giro), s = Math.sin(p.giro), a = p.tam * p.sx * z.k, b = p.tam * p.sy * z.k, k = l.l;
      d[o] = a * c; d[o + 1] = a * s; d[o + 2] = -b * s; d[o + 3] = b * c; d[o + 4] = (p.x - z.x) * z.k + z.x - tr[0]; d[o + 5] = (p.y - z.y) * z.k + z.y - tr[1]; d[o + 6] = p.fundo?.[0] ?? 0; d[o + 7] = p.fundo?.[1] ?? 0;
      d[o + 8] = l.x; d[o + 9] = l.y; d[o + 10] = k.w / CORPO; d[o + 11] = k.h / CORPO; d[o + 12] = k.cx; d[o + 13] = k.cy; d[o + 14] = k.w; d[o + 15] = k.h;
      d[o + 16] = p.cor[0]; d[o + 17] = p.cor[1]; d[o + 18] = p.cor[2]; d[o + 19] = p.brilho * brilho; d[o + 20] = parte; d[o + 21] = p.aceso?.(l) ?? 0; d[o + 22] = p.op ?? 1; d[o + 23] = p.tam;
    };
    for (const p of palavras) { if (relevo) { for (const l of p.letras) por(p, l, 0); for (const l of p.letras) por(p, l, 1); } else for (const l of p.letras) por(p, l, 2); }
    if (!n) return;
    this.#usar(prog); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * POR_LETRA);
    this.#tex('uLetras', this.atlas, 0); gl.uniform2f(prog.u.uTam, w, h); gl.uniform1f(prog.u.uVira, vira); gl.uniform2f(prog.u.uAlcance, CELULA * COLUNAS, BORDA / CORPO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }

  /** Espalha a luz de cada palavra pelos pedaços vizinhos, e deixa mudar devagar, como lâmpada. */
  #pesar(e) {
    const alvo = { tv: new Float32Array(72), frente: new Float32Array(72) }, { m, foto: f } = this;
    const soma = (dest, [nx, ny], u, v, cor, k) => {
      const a = Math.min(nx - 1, Math.max(0, u * nx - 0.5)), b = Math.min(ny - 1, Math.max(0, v * ny - 0.5)), i = Math.min(nx - 2, Math.floor(a)), j = Math.min(ny - 2, Math.floor(b)), p = a - i, q = b - j;
      for (const [x, y, w] of [[i, j, (1 - p) * (1 - q)], [i + 1, j, p * (1 - q)], [i, j + 1, (1 - p) * q], [i + 1, j + 1, p * q]]) for (let c = 0; c < 3; c++) dest[(y * nx + x) * 3 + c] += cor[c] * w * k;
    };
    const [gx, gy] = m.gradeTV, [hx, hy] = m.grade;
    for (const p of e.tv) { const area = p.larg * p.alt * p.tam * p.tam * p.sx * p.sy, k = area / (TUBO.w * TUBO.h) * gx * gy * 0.42 * p.brilho * (p.op ?? 1) * e.luz.tv / 3; for (const s of [-0.33, 0, 0.33]) soma(alvo.tv, m.gradeTV, (p.x + s * p.larg * p.tam * Math.cos(p.giro)) / TUBO.w, (p.y + s * p.larg * p.tam * Math.sin(p.giro)) / TUBO.h, p.cor, k); }
    if (e.chuvisco > 0) for (let i = 0; i < gx * gy * 3; i++) alvo.tv[i] += e.chuvisco * 0.16 * (0.7 + 0.6 * Math.random()) * e.luz.tv;
    for (const p of e.fora) { const area = p.larg * p.alt * p.tam * p.tam * p.sx * p.sy, k = area / (f.w * f.h) * hx * hy * 0.42 * p.brilho * (p.op ?? 1) * e.luz.fora / 3; for (const s of [-0.33, 0, 0.33]) soma(alvo.frente, m.grade, (p.x + s * p.larg * p.tam * Math.cos(p.giro) - f.x) / f.w, (p.y + s * p.larg * p.tam * Math.sin(p.giro) - f.y) / f.h, p.cor, k); }
    if (e.nuvem?.n > 0) { const b = this.ret(m.tv), q = Math.min(1, e.nuvem.n / 7000), cs = e.nuvem.cores; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + e.tempo * 0.13, r = 1.7; soma(alvo.frente, m.grade, (b.x + b.w / 2 + Math.cos(a) * r * b.w / 2 - f.x) / f.w, (b.y + b.h / 2 + Math.sin(a) * 0.62 * r * b.w / 2 - f.y) / f.h, cs[i % 7], 0.020 * q * e.luz.fora); } }
    if (e.onda) for (const o of e.onda) { for (let j = 0; j < hy; j++) for (let i = 0; i < hx; i++) { const x = f.x + (i + 0.5) / hx * f.w, y = f.y + (j + 0.5) / hy * f.h, r = Math.hypot(x - o.x, y - o.y) / Math.hypot(this.w, this.h), w = Math.exp(-(((r - o.raio) / 0.16) ** 2)) * o.forca; for (let c = 0; c < 3; c++) alvo.frente[(j * hx + i) * 3 + c] += o.cor[c] * w; } for (let i = 0; i < gx * gy; i++) for (let c = 0; c < 3; c++) alvo.tv[i * 3 + c] += o.cor[c] * o.forca * Math.max(0, 1 - o.raio * 2.4); }
    const k = 1 - Math.exp(-e.dt / 0.11);
    for (const n of ['tv', 'frente']) for (let i = 0; i < 72; i++) this.pesos[n][i] += (alvo[n][i] - this.pesos[n][i]) * (e.dt ? k : 1);
  }

  #borra(de, [a, b], voltas) {
    const { gl, prog } = this; let fonte = de;
    for (const [px, py] of voltas) { for (const [alvo, dx, dy] of [[b, px / a.w, 0], [a, 0, py / a.h]]) { this.#para(alvo); this.#usar(prog.borrar); this.#tex('uDe', fonte.t, 0); gl.uniform2f(prog.borrar.u.uPasso, dx, dy); this.#cheio(-1); fonte = alvo; } }
  }

  /** Texto da TV antiga: um canvas 2D por cima da imagem, só quando ele existe. */
  #colar(canvas, alvo) {
    const { gl } = this; this.osd ??= this.#textura(); this.progColar ??= this.#programa(S.cheio, `#version 300 es\nprecision highp float; uniform sampler2D uDe; in vec2 vUv; out vec4 cor; void main() { cor = texture(uDe, vUv); }`);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.osd); if (canvas.novo) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); canvas.novo = false; }
    this.#para(alvo); this.#usar(this.progColar); this.#tex('uDe', this.osd, 0); this.#cheio(-1);
  }

  #mostrador(canvas) {
    if (!canvas.novo) return; const { gl } = this; gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, this.visor);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); canvas.novo = false;
  }

  #cheio(vira) { const { gl } = this; gl.uniform1f(this.atual.u.uVira, vira); gl.bindVertexArray(this.vazio); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  #usar(p) { this.gl.useProgram(p.p); this.atual = p; }
  #tex(nome, t, i) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.atual.u[nome], i); }
  #para(a) { const { gl } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, a.w, a.h); }

  #textura() {
    const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  #alvo(w, h, meio = false) {
    const { gl } = this, t = this.#textura(), f = gl.createFramebuffer();
    if (meio) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h };
  }

  #solta(a) { this.gl.deleteTexture(a.t); this.gl.deleteFramebuffer(a.f); }

  #programa(v, f) {
    const { gl } = this, p = gl.createProgram();
    for (const [tipo, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
}
