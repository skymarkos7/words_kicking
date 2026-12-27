import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Campo, contato } from '../js/fisica.js';

function semear(s) { const antes = Math.random; Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return () => { Math.random = antes; }; }
const cheio = (n, avisar) => { const c = new Campo({ w: 640, h: 480, ritmo: 80, avisar }); for (let i = 0; i < n; i++) c.por({ id: i, w: 40 + (i * 37) % 120, h: 28 }); return c; };
const dentro = (c, p) => { const s = Math.abs(Math.sin(p.giro)), k = Math.abs(Math.cos(p.giro)), ex = (p.w * k + p.h * s) / 2, ey = (p.w * s + p.h * k) / 2; return p.x > ex - 0.01 && p.x < c.w - ex + 0.01 && p.y > ey - 0.01 && p.y < c.h - ey + 0.01; };

test('ninguém sai da tela e ninguém para, nem com a TV cheia', () => {
  const volta = semear(3);
  for (const n of [1, 8, 26, 40]) {
    const c = cheio(n);
    for (let t = 0; t < 40; t += 1 / 60) { c.andar(1 / 60); for (const p of c.palavras) { assert.ok(dentro(c, p), `${n}: saiu`); assert.ok(Number.isFinite(p.x + p.y + p.vx + p.vy + p.giro)); } }
    const media = c.palavras.reduce((s, p) => s + Math.hypot(p.vx, p.vy), 0) / n;
    assert.ok(media > 60 && media < 110, `${n}: ritmo médio ${media}`);
  }
  volta();
});

test('com a TV cheia, as palavras quase não se sobrepõem', () => {
  const volta = semear(11), c = cheio(26); let pior = 0, soma = 0, n = 0;
  for (let t = 0; t < 30; t += 1 / 60) { c.andar(1 / 60); if (t > 3) for (let i = 0; i < 26; i++) for (let j = i + 1; j < 26; j++) { const k = contato(c.palavras[i], c.palavras[j]); if (k) { pior = Math.max(pior, k.fundo); soma += k.fundo; } n++; } }
  assert.ok(pior < 12, `sobreposição de ${pior}`); assert.ok(soma / n < 0.02, `média ${soma / n}`);
  volta();
});

test('quem vai para o canto acerta a quina exata, mesmo com gente no caminho', () => {
  const volta = semear(5); let cantos = 0, quases = 0, cacadas = 0, longe = 0;
  const c = cheio(16, (tipo, d) => { if (tipo === 'canto') { cantos++; const p = d.p; if (d.exato) longe = Math.max(longe, Math.abs(Math.abs(p.x - d.x) - p.w / 2), Math.abs(Math.abs(p.y - d.y) - p.h / 2)); } if (tipo === 'quase') quases++; if (tipo === 'cacada') cacadas++; });
  for (let t = 0; t < 120; t += 1 / 60) { c.andar(1 / 60); if (!c.cacada && Math.random() < 0.01) c.cacar({ erro: Math.random() < 0.4 ? 14 : 0 }); }
  assert.ok(cacadas > 15, `${cacadas}`); assert.ok(cantos + quases >= cacadas - 1, `${cantos} + ${quases} de ${cacadas}`); assert.ok(longe < 0.001, `errou a quina por ${longe}`);
  volta();
});

test('o canto natural, sem empurrão, também conta', () => {
  let n = 0; const c = new Campo({ w: 400, h: 300, ritmo: 100, avisar: (t) => { if (t === 'canto') n++; } });
  c.por({ id: 1, w: 50, h: 30, x: 200, y: 140, vx: -175, vy: -125, passo: 2.15 });
  for (let t = 0; t < 1.6; t += 1 / 60) c.andar(1 / 60);
  assert.equal(n, 1);
});

test('chute: sai para longe do dedo, muito mais rápido, e volta ao ritmo', () => {
  const volta = semear(9), c = new Campo({ w: 900, h: 600, ritmo: 80 }), p = c.por({ id: 1, w: 120, h: 40, x: 450, y: 300 });
  c.chutar(p, 420, 310); assert.ok(p.vx > 0 && p.vy < 0); const v = Math.hypot(p.vx, p.vy); assert.ok(v > 400);
  for (let t = 0; t < 4; t += 1 / 60) c.andar(1 / 60);
  assert.ok(Math.hypot(p.vx, p.vy) < 115); assert.ok(Math.abs(p.giro) < 0.1, `ficou torta: ${p.giro}`);
  volta();
});

test('os blocos da página seguram as palavras', () => {
  const volta = semear(21), c = new Campo({ w: 1200, h: 800, ritmo: 90 }); c.muros = [{ x: 60, y: 120, w: 380, h: 300 }];
  for (let i = 0; i < 35; i++) c.por({ id: i, w: 90 + (i * 41) % 160, h: 44 });
  let fora = 0, n = 0;
  for (let t = 0; t < 40; t += 1 / 60) { c.andar(1 / 60); if (t > 2) for (const p of c.palavras) { n++; if (p.x > 100 && p.x < 400 && p.y > 160 && p.y < 380) fora++; } }
  assert.ok(fora / n < 0.001, `${fora} de ${n} em cima do título`);
  volta();
});

test('mudar o tamanho da janela não deixa ninguém do lado de fora', () => {
  const volta = semear(2), c = cheio(20); c.medir(300, 500); for (const p of c.palavras) assert.ok(dentro(c, p)); c.andar(0.5); for (const p of c.palavras) assert.ok(dentro(c, p)); volta();
});
