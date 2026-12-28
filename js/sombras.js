// Os programas da placa de vídeo (GLSL). Convenção: (0, 0) é o canto de cima à esquerda, em tudo.

/** Retângulo que cobre tudo. uVira = -1 quando o destino é uma textura. */
export const cheio = `#version 300 es
uniform float uVira; out vec2 vUv;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUv = p; gl_Position = vec4(p.x * 2. - 1., (1. - p.y * 2.) * uVira, 0., 1.); }`;

const comum = `#version 300 es
precision highp float;
float acaso(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 revela(vec3 x) { x = max(x, 0.); vec3 y = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); return mix(y * 12.92, 1.055 * pow(y, vec3(1. / 2.4)) - .055, step(.0031308, y)); }
`;

/** Soma dos pedaços de luz: cada pedaço da tela (ou da frente da sala) com a cor das palavras que estão nele. */
export const luz = `${comum}
uniform sampler2D uAtlas; uniform vec3 uPesos[24]; uniform vec2 uGrade, uMeio; in vec2 vUv; out vec4 cor;
void main() {
  vec3 s = vec3(0.); vec2 p = clamp(vUv, uMeio, 1. - uMeio); int n = int(uGrade.x * uGrade.y), c = int(uGrade.x);
  for (int i = 0; i < 24; i++) { if (i >= n) break; s += uPesos[i] * texture(uAtlas, (vec2(i % c, i / c) + p) / uGrade).r; }
  cor = vec4(s, 1.);
}`;

export const borrar = `${comum}
uniform sampler2D uDe; uniform vec2 uPasso; in vec2 vUv; out vec4 cor;
void main() {
  cor = texture(uDe, vUv) * .19648;
  cor += (texture(uDe, vUv + uPasso * 1.41176) + texture(uDe, vUv - uPasso * 1.41176)) * .29691;
  cor += (texture(uDe, vUv + uPasso * 3.29412) + texture(uDe, vUv - uPasso * 3.29412)) * .09447;
  cor += (texture(uDe, vUv + uPasso * 5.17647) + texture(uDe, vUv - uPasso * 5.17647)) * .01038;
}`;

/** O fósforo do tubo guarda um resto da imagem anterior. */
export const resto = `${comum}
uniform sampler2D uDe; uniform vec3 uGuarda; in vec2 vUv; out vec4 cor;
void main() { cor = vec4(max(texture(uDe, vUv).rgb * uGuarda - .004, 0.), 1.); }`;

/** Uma letra por instância. */
export const letraV = `#version 300 es
layout(location = 0) in vec4 aGiro;    // matriz 2x2 da palavra: em corpos -> pixels
layout(location = 1) in vec4 aLugar;   // centro da palavra (xy), deslocamento do fundo em corpos (zw)
layout(location = 2) in vec4 aCaixa;   // retângulo da letra, em corpos
layout(location = 3) in vec4 aAtlas;   // o mesmo retângulo dentro da textura
layout(location = 4) in vec4 aCor;     // cor linear e brilho
layout(location = 5) in vec4 aJeito;   // parte (0 lado, 1 frente, 2 chapada), aceso (quanto da palavra já foi digitado), opacidade, tamanho do corpo em pixels
uniform vec2 uTam; uniform float uVira; out vec2 vP; flat out vec4 vAtlas, vCor, vJeito; flat out vec2 vFundo; flat out vec4 vCaixa;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), a = aCaixa.xy, b = aCaixa.xy + aCaixa.zw;
  if (aJeito.x < .5) { a -= max(aLugar.zw, 0.); b -= min(aLugar.zw, 0.); }   // cresce para caber a lateral
  vP = mix(a, b, q); vec2 p = mat2(aGiro.xy, aGiro.zw) * vP + aLugar.xy;
  vAtlas = aAtlas; vCor = aCor; vJeito = aJeito; vFundo = aLugar.zw; vCaixa = aCaixa;
  gl_Position = vec4(p.x / uTam.x * 2. - 1., (1. - p.y / uTam.y * 2.) * uVira, 0., 1.);
}`;

const distancia = `
uniform sampler2D uLetras; uniform vec2 uAlcance;            // tamanho da textura; quantos corpos cabem em meia escala
in vec2 vP; flat in vec4 vAtlas, vCor, vJeito, vCaixa; flat in vec2 vFundo; out vec4 cor;
float dist(vec2 p) {                                          // em corpos, positiva dentro da letra
  vec2 t = (p - vCaixa.xy) / vCaixa.zw; vec2 f = clamp(t, 0., 1.); vec2 m = vec2(.5) / vAtlas.zw;
  float d = (texture(uLetras, (vAtlas.xy + clamp(f, m, 1. - m) * vAtlas.zw) / uAlcance.x).r - .50196) * 2. * uAlcance.y;
  return d - length((t - f) * vCaixa.zw);
}`;

/** Letra chapada: a da TV, e a que serve para o halo das letras de fora. */
export const chapadaF = `${comum}${distancia}
void main() {
  float d = dist(vP), px = fwidth(vP.x) + fwidth(vP.y), a = clamp(d / px * 1.4 + .5, 0., 1.) * vJeito.z;
  vec3 c = vCor.rgb * vCor.a; c = mix(c, vec3(max(c.r, max(c.g, c.b))) * 1.05, vJeito.y * .82);
  cor = vec4(sqrt(min(c * .5, 1.)) * a, a);                   // raiz da luz: o escuro não perde detalhe em 8 bits
}`;

/** Letra de acrílico acesa por dentro: frente com chanfro, lateral que some para o fundo. */
export const acrilicoF = `${comum}${distancia}
const float QUINA = .040;
float recuo(float t) { float k = clamp(1. - t / .22, 0., 1.); return QUINA * (1. - sqrt(1. - k * k)); }
void main() {
  float px = (fwidth(vP.x) + fwidth(vP.y)) * .7, a = 0., t = 1.; vec3 c; vec2 q = vP;
  if (vJeito.x < .5) {                                        // caminha para dentro da tela até encostar na letra
    const int N = 14; bool achou = false;
    for (int i = 0; i <= N; i++) { float s = float(i) / float(N), d = dist(vP + vFundo * s) - recuo(s); a = max(a, clamp(d / px + .5, 0., 1.)); if (!achou && d > 0.) { t = s; achou = true; } }
    if (a <= 0.) discard;
    q = vP + vFundo * t; vec2 e = vec2(.012, 0.); vec2 n = -vec2(dist(q + e) - dist(q - e), dist(q + e.yx) - dist(q - e.yx)); n /= max(length(n), 1e-4);
    float claro = .5 + .5 * dot(n, normalize(vec2(-.45, -.9)));
    c = vCor.rgb * mix(.62, .10, smoothstep(0., 1., t)) * (.55 + .75 * claro) + vCor.rgb * vCor.rgb * .35 * (1. - t);
  } else {
    float d = dist(vP); a = clamp(d / px + .5, 0., 1.); if (a <= 0.) discard;
    vec2 e = vec2(.012, 0.), n = -vec2(dist(vP + e) - dist(vP - e), dist(vP + e.yx) - dist(vP - e.yx)); n /= max(length(n), 1e-4);
    float quina = 1. - smoothstep(0., QUINA, d), lado = dot(n, normalize(vec2(-.5, -.86))), nucleo = smoothstep(.0, .12, d);
    c = vCor.rgb * (1.05 + .55 * nucleo) + vec3(max(vCor.r, max(vCor.g, vCor.b))) * .16 * nucleo;
    c *= mix(1., .62 + .5 * (.5 + .5 * lado), quina); c += vec3(1., .98, .95) * pow(max(lado, 0.), 5.) * quina * .75;
    c += vec3(1.) * .10 * smoothstep(.12, -.32, vP.y + vP.x * .06) * nucleo;   // o brilho da sala na face
  }
  c = mix(c, vec3(1.7), vJeito.y * .8) * vCor.a; a *= vJeito.z;
  cor = vec4(revela(c) * a, a);
}`;

/** A nuvem de palavras em volta da TV: um retângulo por palavra, e o lugar dela sai de uma conta (a mesma de nuvem.js). */
export const nuvemV = `#version 300 es
layout(location = 0) in vec4 aSorte; layout(location = 1) in vec4 aFolha;
uniform vec2 uTam, uFolhaTam, uTreme, uGiro; uniform float uVira, uTempo, uN, uJanela, uFaixa, uCorpo, uLetra, uForca, uOpaca; uniform vec4 uTv; uniform vec3 uZoom, uCores[7];
out vec2 vUv, vLugar; flat out vec4 vCor; flat out float vAtras;
void main() {
  float i = float(gl_InstanceID), sai = clamp((uN - i) / uJanela, 0., 1.), e = 1. - pow(1. - sai, 3.), alta = step(uFaixa, i);
  float r = mix(1.28 + 1.6 * aSorte.x, 1.2 + 2. * aSorte.x, alta), a = aSorte.y * 6.28318 + uTempo * .20 / r - (1. - e) * 2.4, g = aSorte.z * 2. - 1.;
  float y = mix(g * abs(g) * .66, g * 1.6, alta) + .03 * sin(uTempo * .8 + aSorte.w * 40.), c = cos(uGiro.x), d = sin(uGiro.x);
  vec3 p = vec3(cos(a) * r, y, sin(a) * r); float z = p.z * c - p.y * d, k = uGiro.y / (uGiro.y - z);
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), centro = uTv.xy + vec2(p.x, p.y * c + p.z * d) * k * uTv.z * e;
  float tam = max(uLetra * pow(k, 1.5) * (.72 + .6 * aSorte.w), 2.) * mix(.2, 1., e), v = (aSorte.w - .5) * .34;
  vec2 m = (q - .5) * aFolha.zw / uCorpo * tam; vLugar = centro + mat2(cos(v), sin(v), -sin(v), cos(v)) * m;
  vUv = (aFolha.xy + q * aFolha.zw) / uFolhaTam; vAtras = step(z, 0.) * step(.6, e);
  vCor = vec4(uCores[int(fract(aSorte.w * 91.7) * 7.)] * mix(.6, 1.5, smoothstep(.62, 1.5, k)) * uForca, smoothstep(0., .12, sai) * mix(.7, 1., smoothstep(.55, 1.1, k)) * uOpaca * (1. - smoothstep(2., 2.9, k)));
  vec2 t = (vLugar - uZoom.xy) * uZoom.z + uZoom.xy - uTreme; gl_Position = vec4(t.x / uTam.x * 2. - 1., (1. - t.y / uTam.y * 2.) * uVira, 0., 1.);
}`;

export const nuvemF = `${comum}
uniform sampler2D uFolha; uniform vec4 uMuros[14]; uniform vec2 uPiso[14]; uniform int uQuantos; uniform vec4 uTv;
in vec2 vUv, vLugar; flat in vec4 vCor; flat in float vAtras; out vec4 cor;
float caixa(vec2 p, vec2 meio, float r) { vec2 q = abs(p) - meio + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  float a = smoothstep(.06, .62, texture(uFolha, vUv).r) * vCor.a; if (a < .008) discard;
  a *= mix(1., smoothstep(-3., 4., caixa(vLugar - uTv.xy, uTv.zw, uTv.z * .12)), vAtras);      // quem passa por trás da TV some
  for (int i = 0; i < 14; i++) { if (i >= uQuantos) break; vec2 h = uMuros[i].zw * .5; a *= mix(uPiso[i].x, 1., smoothstep(0., uPiso[i].y, caixa(vLugar - uMuros[i].xy - h, h, 6.))); }   // e o texto continua legível
  cor = vec4(revela(vCor.rgb) * a, a * .8);
}`;

/** A sala inteira: quatro fotos somadas, a imagem da TV atrás do vidro e o mostrador do aparelho. */
export const sala = `${comum}
uniform sampler2D uLamp, uFill, uTv, uFrente, uLuzTv, uLuzFrente, uFundo, uMasc, uTela, uBrilho, uFora, uVisor;
uniform vec4 uVista, uEscala, uRetTela, uRetVisor; uniform vec2 uPeso, uOlhar, uRes, uTubo; uniform float uGraos, uFundo0, uTempo, uChuvisco, uLinhas, uCurva, uLado, uVivo;
in vec2 vUv; out vec4 cor;
vec3 abre(sampler2D t, vec2 p, float e) { vec3 c = texture(t, p).rgb; return c * c * e; }
void main() {
  vec2 uv = uVista.xy + vUv * uVista.zw, p = uv;
  for (int i = 0; i < 3; i++) p = uv + uOlhar * (texture(uFundo, p).r - uFundo0);   // quem está atrás anda menos: a foto ganha profundidade
  vec3 s = abre(uLamp, p, uEscala.x) * uPeso.x * vec3(1., .97, .94) + abre(uFill, p, uEscala.y) * uPeso.y
         + abre(uTv, p, uEscala.z) * texture(uLuzTv, p).rgb + abre(uFrente, p, uEscala.w) * texture(uLuzFrente, p).rgb;
  vec2 g = (p - uRetTela.xy) / uRetTela.zw;
  if (all(greaterThan(g, vec2(-.02))) && all(lessThan(g, vec2(1.02)))) {
    vec2 c = g * 2. - 1.; float m = texture(uMasc, clamp(g, 0., 1.)).r;
    vec2 r = c * (1. + uCurva * c.yx * c.yx) / uTubo, t = r * .5 + .5, b = 1. - abs(r), w = fwidth(r) * 1.2;
    float dentro = clamp(b.x / w.x + .5, 0., 1.) * clamp(b.y / w.y + .5, 0., 1.);
    float bal = uChuvisco * (acaso(vec2(floor(t.y * 180.), floor(uTempo * 30.))) - .5) * .05; vec2 tt = vec2(t.x + bal, t.y);
    vec3 f = vec3(texture(uTela, tt + vec2(.0011, 0.)).r, texture(uTela, tt).g, texture(uTela, tt - vec2(.0011, 0.)).b);
    f *= f * 2.; vec3 halo = texture(uBrilho, clamp(t, 0., 1.)).rgb;
    float linha = .5 + .5 * cos(6.28318 * t.y * uLinhas), lum = max(f.r, max(f.g, f.b));
    vec3 e = f * 2.5 * mix(.66 + .5 * linha, 1., clamp(lum * .35, 0., .5));
    float graos = acaso(floor(t * vec2(300., 220.)) + floor(uTempo * 24.) * 17.3); e = mix(e, vec3(.75, .82, .95) * graos * graos * 1.1, uChuvisco * .85);
    e += vec3(.010, .013, .018) * (.8 + .2 * linha) * uVivo + vec3(.5, .6, .8) * pow(graos, 9.) * .016 * uVivo;
    e *= dentro; e += halo * halo * .55 + halo * .035;
    e *= 1. - .35 * dot(c * c, c * c) * .5;
    s = s * mix(1., .92, m) + e * m * uVivo;
  }
  vec2 v = (p - uRetVisor.xy) / uRetVisor.zw;
  if (all(greaterThan(v, vec2(-.25))) && all(lessThan(v, vec2(1.25)))) {
    float d = all(greaterThan(v, vec2(0.))) && all(lessThan(v, vec2(1.))) ? texture(uVisor, v).r : 0.; vec2 k = clamp(v, 0., 1.);
    s += vec3(.10, 1., .78) * (d * 1.5 + textureLod(uVisor, k, 3.5).r * .20 * (1. - smoothstep(0., .25, length(v - k)))) * uVivo;
  }
  vec3 fora = texture(uFora, vUv).rgb; s += fora * fora * 1.5;
  vec2 q = vUv - .5; s *= 1. - .42 * dot(q, q); s *= 1. - uLado * smoothstep(.5, .0, vUv.x);   // descanso para o texto
  vec3 y = revela(s); y += (acaso(gl_FragCoord.xy + fract(uTempo) * 91.7) - .5) * (.022 + .02 * (1. - y)) * uGraos;
  cor = vec4(y, 1.);
}`;
