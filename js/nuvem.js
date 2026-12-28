// A nuvem: quando as palavras são milhares, elas saem da TV e giram em volta dela. Cada uma está mesmo ali, desenhada uma vez
// numa folha grande e colada pela placa de vídeo no lugar da vez. Aqui ficam a folha e a conta do lugar; a cola está em cena.js.

export const CORPO = 15, LINHA = 19, FAIXA = 8;                  // tamanho da letra na folha, altura de cada linha, linhas pintadas por vez
export const JANELA = 1500, POR_SEGUNDO = 1300;                  // quantas palavras estão no ar ao mesmo tempo enquanto saem, e quantas saem por segundo
export const GIRO = { deita: 0.30, longe: 4.1 };                 // o quanto a roda está deitada, e a distância do olho (em meias TVs)

/** Quatro números de sorte por palavra, sempre os mesmos: a nuvem de 2025 continua dentro da de hoje. */
export function sorte(n) {
  let s = 7; const acaso = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return Float32Array.from({ length: n * 4 }, acaso);
}

/** Onde cada palavra fica na folha: [x, y, largura, altura] em pontos. */
export function arrumar(lista, largura, ctx) {
  const caixas = new Float32Array(lista.length * 4); let x = 0, y = 0; ctx.font = `italic 900 ${CORPO}px Archivo`;
  lista.forEach((p, i) => { const w = Math.ceil(ctx.measureText(p).width) + 6; if (x + w > largura) { x = 0; y += LINHA; } caixas.set([x, y, w, LINHA], i * 4); x += w; });
  return { caixas, altura: y + LINHA };
}

/** O mesmo caminho que a placa de vídeo calcula (sombras.js), para quem não tem uma. Devolve o lugar em meias TVs a partir do centro dela. */
export function lugar(s, i, tempo, faixa) {
  const alta = i >= faixa, r = alta ? 1.2 + 2.0 * s[i * 4] : 1.28 + 1.6 * s[i * 4], a = s[i * 4 + 1] * 6.28318 + tempo * 0.20 / r, g = s[i * 4 + 2] * 2 - 1;
  const y = alta ? g * 1.6 : g * Math.abs(g) * 0.66, x = Math.cos(a) * r, z = Math.sin(a) * r, c = Math.cos(GIRO.deita), d = Math.sin(GIRO.deita), Z = z * c - y * d, k = GIRO.longe / (GIRO.longe - Z);
  return { x: x * k, y: (y * c + z * d) * k, k, atras: Z < 0 };
}
