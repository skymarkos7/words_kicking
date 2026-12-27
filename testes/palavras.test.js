import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { anos, novas, notes, yearData } from '../js/palavras.js';
import { medidas } from '../js/medidas.js';

const raiz = new URL('../', import.meta.url), ler = (f) => readFileSync(new URL(f, raiz), 'utf8');

test('os anos somam: 8, 16, 26 e 61 palavras', () => {
  assert.deepEqual(anos().map((a) => [a.ano, a.total]), [[2015, 8], [2022, 16], [2023, 26], [2024, 61]]);
});

test('palavra repetida só conta na primeira vez', () => {
  const l = anos().flatMap((a) => a.novas.map((p) => p.toLowerCase())); assert.equal(new Set(l).size, l.length);
  assert.deepEqual(novas([' Dog', 'dog', '', 'Cat'], new Set(['cat'])), ['Dog']);
});

test('nenhuma palavra das listas se perde', () => {
  const l = new Set(anos().flatMap((a) => a.novas.map((p) => p.toLowerCase())));
  for (const p of Object.values(yearData).flat()) assert.ok(l.has(p.toLowerCase()), p);
});

test('um ano novo entra sozinho, no lugar certo', () => {
  const l = anos({ ...yearData, 2026: ['Window', 'Dog', 'Sky'] }); assert.deepEqual(l.at(-1), { ano: 2026, novas: ['Window', 'Sky'], total: 63 });
});

test('cada ano tem a sua frase', () => { for (const a of anos()) assert.ok(notes[a.ano]?.length > 10, a.ano); });

test('tudo o que a página pede existe, e sem endereço que só funcione na raiz do site', () => {
  const html = ler('index.html'), css = ler('estilo.css'), pede = [...html.matchAll(/(?:src|href)="([^"#]+)"/g), ...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));
  assert.ok(pede.length > 6); for (const u of pede) { assert.ok(!u.startsWith('/'), u); assert.ok(existsSync(new URL(u, raiz)), u); }
  for (const f of readdirSync(new URL('js/', raiz))) for (const [, u] of ler('js/' + f).matchAll(/from '(\.[^']+)'/g)) assert.ok(existsSync(new URL('js/' + u, raiz)), f + ' -> ' + u);
});

test('as fotos da sala estão completas nos dois formatos', () => {
  for (const q of ['l', 'p']) { assert.ok(medidas[q], q); for (const n of ['lamp', 'fill', 'tv', 'front', 'vidro', 'fundo', 'luz-tv', 'luz-front', 'parada']) assert.ok(existsSync(new URL(`img/${q}-${n}.webp`, raiz)), `${q}-${n}`); }
});
