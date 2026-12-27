"""Transforma as fotos do Blender (luz linear) nos arquivos que a página usa.

    python juntar.py pasta-das-fotos pasta-dos-pedaços-de-luz ../img ../js/medidas.js [qualidade]

Cada foto vai como raiz quadrada da luz (guarda melhor o escuro) e a página desfaz a conta. Os pedaços de luz viram um mosaico
só: quanto daquela luz vem de cada pedaço da tela. A soma dos pedaços dá sempre 1."""
import sys, os, json
import numpy as np
from PIL import Image

fotos, pedacos, img, saida = sys.argv[1:5]; Q = int(sys.argv[5]) if len(sys.argv) > 5 else 84
rng = np.random.default_rng(1); medidas = {}; total = 0

def grava(a, nome, **k):
    global total
    Image.fromarray(a).save(f'{img}/{nome}.webp', method=6, **k); n = os.path.getsize(f'{img}/{nome}.webp'); total += n; print(f'  {nome:12} {a.shape[1]}x{a.shape[0]}  {n/1024:.0f} KB')

def reduz(a, w, h): return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.BOX))

for q in 'lp':
    if not os.path.exists(f'{fotos}/{q}.json'): continue
    m = json.load(open(f'{fotos}/{q}.json')); print(q); escala = []
    mk = np.load(f'{fotos}/{q}-mask.npy').astype(np.float32)[..., 0]; mk = np.clip((mk - .35) / .6, 0, 1); escuro = lambda a: np.where(mk[..., None] > .02, np.minimum(a, a * (1 - mk[..., None]) + .012), a)   # o vidro não mostra o reflexo da janela
    for nome in ('lamp', 'fill', 'tv', 'front'):
        a = np.nan_to_num(np.load(f'{fotos}/{q}-{nome}.npy').astype(np.float32)); a = np.clip(a, 0, 4); a = a if nome == 'tv' else escuro(a); e = float(max(np.percentile(a, 99.98), .05)); escala.append(round(e, 5))
        v = np.sqrt(np.clip(a / e, 0, 1)) * 255; grava(np.clip(v + rng.random(v.shape), 0, 255).astype(np.uint8) if nome == 'fill' else (v + .5).astype(np.uint8), f'{q}-{nome}', quality=Q)
    # a sala parada, para quem não tem placa de vídeo: abajur, rua e um pouco da luz da TV, com a mesma curva de cor da página
    luz = lambda n: escuro(np.clip(np.nan_to_num(np.load(f'{fotos}/{q}-{n}.npy').astype(np.float32)), 0, 4)); s_ = luz('lamp') * .62 + luz('fill') * .95 + luz('tv') * np.array([.30, .16, .34], np.float32) + luz('front') * .10
    w = 1600 if q == 'l' else 900; s_ = np.dstack([reduz(s_[..., c], w, round(w * s_.shape[0] / s_.shape[1])) for c in range(3)]); y_ = np.clip(s_ * (2.51 * s_ + .03) / (s_ * (2.43 * s_ + .59) + .14), 0, 1)
    y_ = np.where(y_ > .0031308, 1.055 * np.maximum(y_, 1e-6) ** (1 / 2.4) - .055, y_ * 12.92); grava(np.clip(y_ * 255 + rng.random(y_.shape), 0, 255).astype(np.uint8), f'{q}-parada', quality=78)
    H, W = a.shape[:2]; bom = lambda n: np.where(n > n.max() * .2)[0]; xs, ys = bom((mk > .5).sum(0)), bom((mk > .5).sum(1)); y0, y1, x0, x1 = ys[0], ys[-1] + 1, xs[0], xs[-1] + 1   # sem os reflexos nos botões
    grava((np.clip(mk[y0:y1, x0:x1], 0, 1) * 255 + .5).astype(np.uint8), f'{q}-vidro', quality=80)
    m['tela'] = [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H]
    d = np.load(f'{fotos}/{q}-depth.npy').astype(np.float32)[..., 0]; w = 1200 if q == 'l' else 720; grava((np.clip(reduz(d, w, round(w * H / W)), 0, 1) * 255 + .5).astype(np.uint8), f'{q}-fundo', quality=88)
    c = d[(y0 + y1) // 2 - 4:(y0 + y1) // 2 + 4, (x0 + x1) // 2 - 4:(x0 + x1) // 2 + 4].mean(); m['fundo0'] = round(float(c), 4)
    for nome, (nx, ny) in (('tv', m['gradeTV']), ('front', m['grade'])):
        n = [np.nan_to_num(np.load(f'{pedacos}/{q}-{nome}{i}.npy').astype(np.float32)) @ np.array([.3, .5, .2], np.float32) for i in range(nx * ny)]; s = sum(n); r = [(k + s.mean() * .002) / (s + s.mean() * .002 * len(n)) for k in n]
        grava((np.vstack([np.hstack(r[j * nx:(j + 1) * nx]) for j in range(ny)]) * 255 + .5).clip(0, 255).astype(np.uint8), f'{q}-luz-{nome}', quality=90)
        m['pedaco'] = [n[0].shape[1], n[0].shape[0]]
    # retângulos: de (x0, y0, x1, y1) para (x, y, largura, altura)
    ret = lambda v: [round(float(t), 5) for t in (v[0], v[1], v[2] - v[0], v[3] - v[1])]
    medidas[q] = dict(proporcao=round(W / H, 5), escala=escala, tela=[round(float(t), 6) for t in m['tela']], fundo0=m['fundo0'], grade=m['grade'], gradeTV=m['gradeTV'], pedaco=m['pedaco'], tv=ret(m['tv']), visor=ret(m['visor']), lampada=ret(m['lampada']), movel=round(m['movel'], 5), caixas={k: ret(v) for k, v in m['caixas'].items()})
open(saida, 'w').write('// Feito por ferramentas/juntar.py. Onde cada coisa está nas fotos da sala, de 0 a 1, a partir do canto de cima à esquerda.\nexport const medidas = ' + json.dumps(medidas, indent=1, ensure_ascii=False) + ';\n')
print(f'total {total/1024:.0f} KB')
