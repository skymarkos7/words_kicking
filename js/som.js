// O som da sala. Começa desligado. Cada cor é uma nota: a sala vira uma caixinha de música.
const ESCALA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];              // pentatônica: qualquer combinação soa bem

export class Som {
  ligado = false; ultima = 0;

  ligar(sim) {
    this.ligado = sim;
    if (sim && !this.ctx) {
      const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return;
      const c = this.ctx = new A(), eco = c.createConvolver(), n = c.sampleRate * 1.8, b = c.createBuffer(2, n, c.sampleRate);
      for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
      eco.buffer = b; this.saida = c.createGain(); this.saida.gain.value = 0.55; const limite = c.createDynamicsCompressor(), molhado = c.createGain(); molhado.gain.value = 0.22;
      this.saida.connect(limite); this.saida.connect(eco); eco.connect(molhado); molhado.connect(limite); limite.connect(c.destination);
    }
    if (sim) this.ctx?.resume(); else { this.ctx?.suspend(); window.speechSynthesis?.cancel(); }
  }

  /** O celular cala o som depois de uma ligação ou da tela apagada: religa no próximo toque. */
  acordar() { if (this.ligado && this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }

  #toque(freq, dura, forca, { tipo = 'sine', cai = 1, lado = 0, quando = 0 } = {}) {
    const c = this.ctx, t = c.currentTime + quando, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner?.() ?? c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(freq, t); if (cai !== 1) o.frequency.exponentialRampToValueAtTime(freq * cai, t + dura * 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forca, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dura); if (p.pan) p.pan.value = lado;
    o.connect(g); g.connect(p); p.connect(this.saida); o.start(t); o.stop(t + dura + 0.02);
  }

  /** Uma palavra bateu na parede: a nota da cor que ela ganhou. */
  nota(h, forca, lado) {
    if (!this.ligado || !this.ctx) return; const t = this.ctx.currentTime; if (t - this.ultima < 0.045) return; this.ultima = t;
    const f = 196 * 2 ** (ESCALA[Math.floor(h / 360 * ESCALA.length) % ESCALA.length] / 12), v = 0.05 + 0.09 * Math.min(1, forca);
    this.#toque(f, 0.9, v, { lado }); this.#toque(f * 4, 0.16, v * 0.28, { lado });
  }

  chute(lado) { if (!this.ligado || !this.ctx) return; this.#toque(150, 0.22, 0.5, { cai: 0.35, lado }); this.#toque(900, 0.05, 0.10, { tipo: 'triangle', cai: 0.5, lado }); }
  pulo(k) { if (!this.ligado || !this.ctx) return; this.#toque(260 + (k % 12) * 34, 0.12, 0.14, { cai: 1.9 }); }
  canto() { if (!this.ligado || !this.ctx) return; [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.#toque(392 * 2 ** (n / 12), 1.6, 0.13, { quando: i * 0.055 })); this.#toque(98, 1.2, 0.35, { cai: 0.6 }); }

  falar(texto) {
    const s = window.speechSynthesis; if (!this.ligado || !s) return; s.cancel(); const f = new SpeechSynthesisUtterance(texto); f.lang = 'en-US'; f.rate = 0.95; const v = s.getVoices().find((x) => x.lang.startsWith('en-US')); if (v) f.voice = v; s.speak(f);
  }
}
