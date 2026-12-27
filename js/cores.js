// Cores em OKLCH: mesma claridade em qualquer tom, para nenhuma palavra brilhar mais que a outra.
function linear(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** Tom (0 a 360) -> cor em luz linear, com o máximo de cor que a tela mostra naquela claridade. */
export function tom(h, L = 0.72, C = 0.25) {
  let c = linear(L, C, h);
  for (let k = 0; k < 24 && Math.min(...c) < 0; k++) c = linear(L, C *= 0.94, h);
  const m = Math.max(...c); return m > 1 ? c.map((v) => v / m) : c;
}

export const css = (c) => `rgb(${c.map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))).join(' ')})`;

export const longe = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
