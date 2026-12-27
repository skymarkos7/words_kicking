"""A sala: parede, móvel, TV de tubo, aparelho de DVD, pilha de caixas, abajur, planta, paninho de crochê e antena com Bombril."""
import bpy, math, random
import numpy as np
from base import *
F = -2.2; T0, W, H = .62, 5.4, 4.2; TOPO = T0 + H                 # frente da TV, base, largura, altura
BOCA = dict(cx=-.32, cz=2.83, w=4.08, h=3.06)                    # abertura da tela
VIDRO = dict(cx=-.32, cz=2.83, w=3.78, h=2.84, r=.40, y=F + .36, b=.20)
VISOR = dict(cx=1.02, cz=.29, w=1.42, h=.235)                    # mostrador do aparelho de DVD
CAIXAS = [('2024', 61, '#33518f', '#f3ead6'), ('2023', 26, '#1f7f73', '#f3ead6'), ('2022', 16, '#e0a526', '#2a1c08'), ('2015', 8, '#c9392c', '#f7ecd8')]
rnd = random.Random(7)

def parede():
    m = No('parede'); c = m.n('ShaderNodeTexCoord'); m.p(Base_Color=(.60, .565, .515, 1), Roughness=.86)
    a = m.n('ShaderNodeTexNoise', Scale=5.5, Detail=8, Roughness=.62); b = m.n('ShaderNodeTexNoise', Scale=.35, Detail=5, Roughness=.6)
    m.l(c, 'Object', a, 'Vector'); m.l(c, 'Object', b, 'Vector')
    r = m.rampa([(.3, (.555, .522, .475)), (.7, (.63, .595, .545))]); m.l(b, 0, r, 'Fac'); m.l(r, 'Color', m.bsdf, 'Base Color')
    bp = m.n('ShaderNodeBump', Strength=.34, Distance=.03); m.l(a, 0, bp, 'Height'); m.l(bp, 'Normal', m.bsdf, 'Normal')
    malha('parede', [(-24, 2.6, -8), (20, 2.6, -8), (20, 2.6, 18), (-24, 2.6, 18)], [(0, 1, 2, 3)], m.mat, liso=False)

def movel():
    tampo = madeira('tampo', '#8a5a34', '#3d2212', 'x', .3, .35); ripa = madeira('ripa', '#7b4e2c', '#36200f', 'z', .42, .1, ilhas=True)
    caixa('tampo', -1, -4.15, -.36, 34, 6.7, .36, tampo, r=.05, chanfro=.09, seg=6)
    vs, fs = [], []; n = 10; passo = .205; x = -18
    while x < 16:
        k0 = len(vs)
        for z in (-.36, -7):
            for i in range(n + 1): a = math.pi * i / n; vs.append((x - .088 * math.cos(a), -3.78 - .075 * math.sin(a) ** .8, z))
        for i in range(n): fs.append((k0 + i, k0 + i + 1, k0 + n + 2 + i, k0 + n + 1 + i))
        x += passo
    normais(malha('ripas', vs, fs, ripa))
    malha('fundo ripas', [(-20, -3.76, -7), (18, -3.76, -7), (18, -3.76, -.3), (-20, -3.76, -.3)], [(0, 1, 2, 3)], plastico('sombra', '#120a06', .8, mancha=0), liso=False)

def tv(fonte):
    creme = plastico('creme', '#e3d6b8', .36, grao=.10, mancha=.07, escala=34); preto = plastico('preto', '#15120f', .34, grao=.05, mancha=.05, escala=40)
    cromo = plastico('cromo', '#d9d9d6', .12, metal=1, mancha=.04); escuro = plastico('painel', '#1d1712', .3, grao=.04, mancha=.05); borracha = plastico('borracha', '#0c0b0a', .6)
    R = .26; cz = T0 + H / 2; q = lambda e, r=.62: contorno(W - 2*e, H - 2*e, max(r - e * .6, .1), 0, cz)
    boca = lambda e, r=.46: contorno(BOCA['w'] - 2*e, BOCA['h'] - 2*e, r - e * .5, BOCA['cx'], BOCA['cz'])
    an = [(q(.34), 1.7), (q(.16), .4), (q(.05), -.55), (q(.05), -.62), (q(0), -.68), (q(0), F + R + .3)]
    an += [(q(R * (1 - math.cos(a))), F + R - R * math.sin(a)) for a in np.linspace(0, math.pi/2, 12)]
    ext, inn = q(R), boca(-.0); larg = np.clip(np.linalg.norm(ext - inn, axis=1) / 1.1, 0, 1) ** 2; an += [(ext + (inn - ext) * t, F - .022 * math.sin(math.pi * t) * larg) for t in (.1, .25, .4, .5, .6, .75, .9)]
    r2 = .085; an += [(boca(r2 * math.sin(a)), F + r2 * (1 - math.cos(a))) for a in np.linspace(0, math.pi/2, 7)]
    casca('gabinete', an, creme, angulo=60)
    v = contorno(VIDRO['w'], VIDRO['h'], VIDRO['r'], VIDRO['cx'], VIDRO['cz']); b0 = boca(r2)
    casca('moldura', [(b0 + (v - b0) * t, F + r2 - .004 + (VIDRO['y'] - F - r2 + .02) * (t ** 1.25)) for t in np.linspace(0, 1.04, 9)], preto, angulo=60)
    # o vidro: anéis que vão do contorno ao centro, abaulando para fora
    def tubo(nome, dy, mat):
        c = np.array([VIDRO['cx'], VIDRO['cz']]); n = len(v); K = 26; vs, fs = [], []
        for k in range(K):
            s = 1 - k / K; p = c + (v - c) * s
            for x, z in p: X, Z = (x - c[0]) / (VIDRO['w'] / 2), (z - c[1]) / (VIDRO['h'] / 2); vs.append((x, VIDRO['y'] - VIDRO['b'] * (1 - .55 * X * X) * (1 - .55 * Z * Z) + VIDRO['b'] * .32 + dy, z))
        vs.append((c[0], VIDRO['y'] - VIDRO['b'] * .68 + dy, c[1]))
        for k in range(K - 1):
            for i in range(n): j = (i + 1) % n; fs.append((k*n + i, k*n + j, (k+1)*n + j, (k+1)*n + i))
        for i in range(n): fs.append(((K-1)*n + i, (K-1)*n + (i+1) % n, K*n))
        ob = malha(nome, vs, fs, mat); normais(ob)
        if ob.data.polygons[0].normal.y > 0: ob.data.flip_normals()
        uv = ob.data.uv_layers.new(name='uv')
        for l in ob.data.loops: p = vs[l.vertex_index]; uv.data[l.index].uv = ((p[0] - c[0]) / VIDRO['w'] + .5, (p[2] - c[1]) / VIDRO['h'] + .5)
        return ob
    vidro = No('vidro'); vidro.p(Base_Color=(.010, .012, .013, 1), Roughness=.035, Specular_IOR_Level=.55)
    tubo('vidro', 0, vidro.mat); fosforo = tubo('fosforo', -.006, luz_pintada('fosforo'))
    # painel da direita
    px = 2.125; pc = lambda e: contorno(.66 - 2*e, 3.02 - 2*e, .13 - e * .5, px, BOCA['cz'], 8, 6)
    casca('aro painel', [(pc(-.026), F + .02), (pc(-.023), F - .052), (pc(-.008), F - .064), (pc(.006), F - .054), (pc(.012), F - .02)], cromo, angulo=60)
    casca('painel', [(pc(.004), F - .030), (pc(.02), F - .034)], escuro, tampa_fim=True)
    def botao(z, r, dentes):
        torno('botao', [(r * 1.0, -.02), (r, .05), (r * .97, .075), (r * .9, .085), (r * .86, .16), (r * .80, .185), (r * .1, .187), (0.001, .187)], cromo, 160, 'y', (px, F - .034, z), lambda a, i: 1 + (.022 * (1 if math.sin(a * dentes) > 0 else -1) if 3 <= i <= 4 else 0), 30)
        caixa('traço', px, F - .231, z + r * .30, .026, .02, r * .42, plastico('traço', '#c93a2b', .4, mancha=0), r=.01, chanfro=.005)
    botao(3.86, .225, 26); botao(3.24, .165, 20); numeros = plastico('numeros', '#d8cfb8', .6, mancha=0)
    for k, t in enumerate(('2', '4', '5', '7', '9', '11', '13')): a = math.radians(212 - k * 40.6); texto(t, fonte, .062, (px + .278 * math.cos(a), F - .036, 3.86 + .278 * math.sin(a)), numeros, .001)
    caixa('fundo grade', px, F - .037, 1.44, .5, .02, 1.44, plastico('vão', '#050404', .8, mancha=0), r=.05, chanfro=.004)
    ripa = plastico('ripa da grade', '#b7a98c', .34, metal=.8, grao=.03, mancha=.05)
    for k in range(15): caixa('grade', px, F - .070, 1.475 + k * .0955, .5, .05, .050, ripa, r=.02, chanfro=.016)
    # marca, botõezinhos, luzinha, pés
    texto('WORDS KICKING', fonte, .165, (BOCA['cx'], F - .004, .955), plastico('marca', '#3a2a1c', .25, mancha=0, coat=.5), .012, .003, espaco=1.16)
    for k in range(3): torno('botão', [(.052, -.02), (.052, .02), (.044, .032), (.001, .034)], cromo, 40, 'y', (1.90 + k * .165, F - .01, .955))
    torno('led', [(.024, 0), (.02, .014), (.001, .02)], plastico('led', '#7a1109', .2, mancha=0), 24, 'y', (2.42, F - .015, .955))
    for x in (-2.0, 2.0): caixa('pé', x, F + .25, .5, .5, 1.2, .16, borracha, r=.03)
    return fosforo

def aparelho():
    corpo = plastico('dvd', '#8d8f92', .3, metal=.85, grao=.03, mancha=.05); pret = plastico('dvd preto', '#0a0b0c', .08, mancha=.02); cromo = bpy.data.materials['cromo']
    caixa('dvd', 0, F + .12, .07, 4.5, 3.3, .43, corpo, r=.05, chanfro=.03, seg=4)
    caixa('visor', VISOR['cx'], F + .108, VISOR['cz'] - .14, 1.62, .06, .28, pret, r=.05, chanfro=.012)
    caixa('gaveta', -.86, F + .10, .215, 1.55, .06, .15, corpo, r=.02, chanfro=.012); caixa('fresta', -.86, F + .117, .20, 1.59, .03, .18, pret, r=.025, chanfro=.003)
    torno('liga', [(.082, -.02), (.082, .015), (.07, .03), (.001, .032)], cromo, 48, 'y', (-1.98, F + .11, .285))
    for k in range(2): torno('b', [(.045, -.02), (.045, .012), (.036, .02), (.001, .022)], cromo, 32, 'y', (1.99 + k * .125, F + .11, .285))
    for x in (-1.9, 1.9): caixa('pé dvd', x, F + .4, 0, .4, .4, .08, bpy.data.materials['borracha'], r=.02)

def caixas(fonte, mao):
    z = .0; x = 3.93; luvas = []
    for k, (ano, n, cor, tinta) in enumerate(CAIXAS):
        h = max(.0168 * n, .15); g = [1.2, -2.6, 2.2, -1.4][k]; dx = [0, .03, -.05, .02][k]
        ob = caixa('caixa ' + ano, 0, 0, 0, 1.92, 1.36, h, plastico('luva ' + ano, cor, .28, mancha=.05, coat=.35), r=.02, chanfro=.018); tam = min(h * .74, .46)
        t = texto(ano, fonte, tam, (-.86, -.004, h / 2 - tam * .02), plastico('tinta ' + ano, tinta, .4, mancha=0), .002, alinha='LEFT'); t.parent = ob
        if n > 10: u = texto(f'{n} words', fonte, min(tam * .42, .15), (.86, -.004, h / 2), bpy.data.materials['tinta ' + ano], .002, alinha='RIGHT'); u.parent = ob
        else: u = texto(f'{n} words', fonte, .075, (.86, -.004, h / 2), bpy.data.materials['tinta ' + ano], .002, alinha='RIGHT'); u.parent = ob
        ob.location = (x + dx, F - .35, z); ob.rotation_euler = (0, 0, math.radians(g)); luvas.append((ano, x + dx, z, h)); z += h + .006
    ob = caixa('caixa sua', 0, 0, 0, 1.92, 1.36, .15, plastico('luva sua', '#ece7da', .35, mancha=.05, coat=.2), r=.02, chanfro=.018); ob.location = (x - .02, F - .33, z); ob.rotation_euler = (0, 0, math.radians(3.4))
    t = texto('you', mao, .15, (-.80, -.004, .083), plastico('caneta', '#1c2f86', .5, mancha=0), .001, alinha='LEFT'); t.parent = ob; luvas.append(('you', x - .02, z, .15)); return luvas

def abajur():
    x, y = 4.35, .75; pano = No('cúpula'); pano.p(Base_Color=(.78, .68, .52, 1), Roughness=.9)
    tr = pano.n('ShaderNodeBsdfTranslucent'); tr.inputs['Color'].default_value = (.80, .62, .42, 1); mx = pano.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .52
    pano.l(pano.bsdf, 0, mx, 1); pano.l(tr, 0, mx, 2); pano.l(mx, 0, pano.sai, 'Surface')
    latao = plastico('latão', '#b98a3e', .22, metal=1); onda = lambda a, i: 1 + .012 * math.cos(a * 58)
    torno('cúpula', [(1.12 - .50 * t - .05 * math.sin(math.pi * t), 2.35 + 1.5 * t) for t in np.linspace(0, 1, 10)], pano.mat, 464, pos=(x, y, 0), onda=onda, angulo=180)
    for r, h in ((1.135, 2.35), (.635, 3.85)): fios('aro', [np.array([(x + r * math.cos(a), y + r * math.sin(a), h) for a in np.linspace(0, 2*math.pi, 120, endpoint=False)])], .022, latao, True)
    ceram = plastico('cerâmica', '#1f6f78', .10, mancha=.03, coat=.6); perfil = [(.44, 0), (.46, .06), (.40, .12), (.34, .16), (.50, .42), (.66, .78), (.68, 1.05), (.58, 1.36), (.34, 1.62), (.17, 1.76), (.13, 1.86), (.16, 1.92)]
    torno('base', perfil, ceram, 96, pos=(x, y, 0), fechar=(True, False)); torno('haste', [(.06, 1.9), (.06, 2.5), (.11, 2.52), (.11, 2.8), (.001, 2.82)], latao, 32, pos=(x, y, 0))
    b = No('lâmpada'); b.p(Base_Color=(0, 0, 0, 1)); e = b.n('ShaderNodeEmission', Strength=62.); e.inputs['Color'].default_value = (1, .64, .33, 1); b.l(e, 0, b.sai, 'Surface')
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.21, location=(x, y, 3.0), segments=32, ring_count=20); o = bpy.context.object; o.name = 'lâmpada'; o.data.materials.append(b.mat); o.visible_camera = False
    return o

def planta():
    x, y = 6.75, .5; m = No('folha'); c = m.n('ShaderNodeUVMap', uv_map='uv'); s = m.n('ShaderNodeSeparateXYZ'); m.l(c, 0, s, 0)
    n = m.n('ShaderNodeTexNoise', Scale=1., Detail=5, Roughness=.7); mp = m.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.2, 26, 1); m.l(c, 0, mp, 0); m.l(mp, 0, n, 'Vector')
    r = m.rampa([(.40, lin('#17351f')), (.55, lin('#2f5b33')), (.66, lin('#8aa873'))]); m.l(n, 0, r, 'Fac')
    d = m.n('ShaderNodeMath', operation='SUBTRACT'); d.inputs[1].default_value = .5; m.l(s, 'X', d, 0); a = m.n('ShaderNodeMath', operation='ABSOLUTE'); m.l(d, 0, a, 0)
    k = m.n('ShaderNodeMath', operation='GREATER_THAN'); k.inputs[1].default_value = .41; m.l(a, 0, k, 0); mx = m.n('ShaderNodeMix', data_type='RGBA'); mx.inputs[7].default_value = (*lin('#c9b95a'), 1); m.l(k, 0, mx, 0); m.l(r, 'Color', mx, 6); m.l(mx, 2, m.bsdf, 'Base Color'); m.p(Roughness=.34)
    for i in range(13):
        a = rnd.uniform(0, 6.28); r0 = rnd.uniform(.05, .42); alt = rnd.uniform(2.6, 4.3) * (1 - r0 * .5); larg = rnd.uniform(.17, .25); inc = rnd.uniform(.02, .16); vira = rnd.uniform(-.9, .9); vs, fs, uvs = [], [], []; N = 26
        for j in range(N + 1):
            t = j / N; w = larg * (min(1, .55 + 1.9 * t) if t < .3 else 1) * (1 - max(0, (t - .55) / .45) ** 2.2); g = a + math.pi/2 + vira * t; cx_, cy_ = r0 * math.cos(a) + inc * alt * t * t * math.cos(a), r0 * math.sin(a) + inc * alt * t * t * math.sin(a)
            for q in range(5): u = q / 4 - .5; con = -.10 * larg * 4 * (.25 - u * u); vs.append((x + cx_ + 2 * w * u * math.cos(g) - con * math.sin(g), y + cy_ + 2 * w * u * math.sin(g) + con * math.cos(g), 1.0 + alt * t)); uvs.append((q / 4, t * alt / 4))
        for j in range(N):
            for q in range(4): fs.append((j*5 + q, j*5 + q + 1, j*5 + q + 6, j*5 + q + 5))
        ob = malha('folha', vs, fs, m.mat); uv = ob.data.uv_layers.new(name='uv')
        for l in ob.data.loops: uv.data[l.index].uv = uvs[l.vertex_index]
    barro = plastico('barro', '#b4603a', .75, grao=.2, mancha=.05, escala=9); torno('vaso', [(.58, 0), (.60, .05), (.78, .95), (.86, .96), (.88, 1.2), (.80, 1.22), (.76, 1.05), (.001, 1.04)], barro, 80, pos=(x, y, 0), fechar=(True, False))

def crochê():
    """Paninho redondo deitado na TV; só a parte que cai pela frente aparece. Desenhado aberto, em volta do centro, e dobrado na quina."""
    R, g = .26, .022; v0 = 1.66; yc = F + R + v0; linha = No('linha'); linha.p(Base_Color=(.80, .77, .70, 1), Roughness=.85, Sheen_Weight=.3); fio = []
    def dobra(ro, th, solta=0.):
        x, v = ro * np.sin(th), ro * np.cos(th); s = v - v0; a = np.clip(s / (R + g), 0, math.pi/2); q = np.maximum(s - (R + g) * math.pi/2, 0)
        y = np.where(s < 0, yc - v, F + R - (R + g) * np.sin(a)) - np.where(q > 0, .045 * np.minimum(q * 6, 1) + .035 * q * (1 + np.sin(th * 17)), 0); z = np.where(s < 0, TOPO + g, TOPO - R + (R + g) * np.cos(a) - q); return np.c_[x, y - solta, z]
    lim = 1.02
    def anel(ro, amp=0, f=0, n=900, solta=0.): th = np.linspace(-lim, lim, n); fio.append(dobra(ro + amp * np.sin(th * f), th, solta))
    def corrente(ro):  # trancinha: dois fios que se cruzam
        anel(ro, .011, 95); anel(ro, -.011, 95, solta=.008)
    def barras(r0, r1, passo):
        for th in np.arange(-lim, lim, passo): t = np.linspace(0, 1, 5); fio.append(dobra(r0 + (r1 - r0) * t, np.full(5, th)))
    corrente(1.50); barras(1.50, 1.68, .034); corrente(1.68)
    D = .172; js = np.arange(-6, 7)
    for th in np.arange(-lim, lim, D / 2):
        t = np.linspace(0, 1, 16); fio.append(dobra(1.68 + .17 * np.sin(math.pi * t) ** .8, th + t * D / 2)); fio.append(dobra(1.85 + .02 * np.sin(math.pi * t), th + D/4 + t * D / 2))
    corrente(1.87)
    for j in js:
        c = j * D
        for k in range(-4, 5): t = np.linspace(0, 1, 6); fio.append(dobra(1.88 + (.30 - .012 * abs(k)) * t, c + k * .0175 * t ** .9))
        t = np.linspace(-1, 1, 30); fio.append(dobra(2.185 - .045 * t * t, c + t * .0745)); fio.append(dobra(2.205 - .045 * t * t, c + t * .078, .006))
        t = np.linspace(0, 1, 12); fio.append(dobra(1.88 + .12 * np.sin(math.pi * t), c + D/2 - .028 + .056 * t)); fio.append(dobra(2.0 + .10 * np.sin(math.pi * t), c + D/2 - .034 + .068 * t))
        t = np.linspace(0, 1, 40); fio.append(dobra(2.15 + .185 * np.sqrt(np.clip(1 - (2*t - 1) ** 2, 0, 1)), c - D/2 + D * t)); fio.append(dobra(2.165 + .19 * np.sqrt(np.clip(1 - (2*t - 1) ** 2, 0, 1)), c - D/2 + D * t, .007))
        for q in (.10, .23, .365, .5, .635, .77, .90):  # biquinhos
            ro = 2.165 + .19 * math.sqrt(1 - (2*q - 1) ** 2); th = c - D/2 + D * q; a = np.linspace(0, 2 * math.pi, 14); inc = (2*q - 1) * 1.1
            fio.append(dobra(ro + .036 + .036 * np.cos(a), th + (.024 * np.sin(a) + .03 * inc) / 2.3))
    return fios('crochê', fio, .0125, linha.mat, res=2)

def antena():
    cromo = bpy.data.materials['cromo']; b = (.35, -.9, TOPO); torno('base antena', [(.40, 0), (.42, .05), (.36, .20), (.22, .32), (.08, .37), (.001, .375)], plastico('base antena', '#1a1613', .25), 64, pos=b)
    la = plastico('lã', '#b9babb', .32, metal=1, mancha=0)
    for lado, ang, comp in ((-1, 62, 2.35), (1, 52, 1.95)):
        a = math.radians(ang); d = np.array([lado * math.sin(a), -.05, math.cos(a)]); d /= np.linalg.norm(d); o = np.array(b) + [lado * .1, 0, .26]
        for k, (i, f, r) in enumerate(((0, .42, .034), (.40, .74, .025), (.72, 1.0, .017))): fios('vareta', [np.array([o + d * comp * i, o + d * comp * f])], r, cromo, res=5)
        p = o + d * comp * .93; fs = []
        for i in range(330):
            c = np.array([rnd.gauss(0, 1) for _ in range(3)]); c /= np.linalg.norm(c); u = np.cross(c, [rnd.gauss(0, 1) for _ in range(3)]); u /= np.linalg.norm(u); w = np.cross(c, u); r = .19 * rnd.uniform(.35, 1.06) ** .6; t = np.linspace(0, rnd.uniform(1.2, 4.5), 22); f = rnd.uniform(3, 9); am = rnd.uniform(.05, .26)
            q = (np.outer(np.cos(t), u) + np.outer(np.sin(t), w) + np.outer(am * np.sin(t * f + i), c)) * r; q = q * np.array([1.0, 1.0, .92]) + d * (q @ d)[:, None] * .5; fs.append(p + q)
        fios('bombril', fs, .0042, la, res=0)

def controle():
    m = plastico('controle', '#17181a', .38, mancha=.05); ob = caixa('controle', 0, 0, 0, .52, 1.9, .16, m, r=.05, chanfro=.04, seg=4); bs = plastico('teclinha', '#8f9296', .55, mancha=0); vm = plastico('vermelha', '#b8281c', .5, mancha=0)
    for i in range(6):
        for j in range(3): t = torno('tecla', [(.05, 0), (.048, .03), (.001, .036)], vm if (i, j) == (0, 0) else bs, 20, pos=(-.14 + j * .14, 1.62 - i * .21, .155)); t.parent = ob
    ob.location = (-3.75, -3.35, 0); ob.rotation_euler = (0, 0, math.radians(-62)); return ob

def luz_pintada(nome):
    """Emissor com a força dada por uma imagem pequena; só para a frente (não aparece para a câmera)."""
    im = bpy.data.images.new('peso ' + nome, 64, 48, float_buffer=True, is_data=True); m = No(nome); t = m.n('ShaderNodeTexImage', image=im, extension='EXTEND'); u = m.n('ShaderNodeUVMap', uv_map='uv'); m.l(u, 0, t, 0)
    e = m.n('ShaderNodeEmission', Strength=1.); m.l(t, 'Color', e, 'Color'); g = m.n('ShaderNodeNewGeometry'); mx = m.n('ShaderNodeMixShader'); tr = m.n('ShaderNodeBsdfTransparent'); m.l(g, 'Backfacing', mx, 0); m.l(e, 0, mx, 1); m.l(tr, 0, mx, 2); m.l(mx, 0, m.sai, 'Surface'); return m.mat

def janela():
    """A luz fraca da rua, de trás da câmera: clareia a sala e aparece refletida no vidro."""
    m = No('janela'); e = m.n('ShaderNodeEmission', Strength=6.); e.inputs['Color'].default_value = (.46, .62, 1, 1); m.l(e, 0, m.sai, 'Surface'); vs, fs = [], []
    for i in range(2):
        for j in range(3): x, z = -21 + i * 5.6, 5 + j * 5.0; k = len(vs); vs += [(x, -30, z), (x + 5.0, -33, z), (x + 5.0, -33, z + 4.5), (x, -30, z + 4.5)]; fs.append((k, k+1, k+2, k+3))
    o = malha('janela', vs, fs, m.mat, liso=False); o.visible_camera = False; return o

def poste(alvo, larg=.155, alt=.30, forca=3700.):
    """O poste da rua: um facho que passa pela janela e desenha os vidros na parede, com a sombra solta de uma árvore."""
    from mathutils import Vector
    d = bpy.data.lights.new('poste', 'SPOT'); d.energy = forca; d.spot_size = math.radians(60); d.spot_blend = 0; d.shadow_soft_size = .12; d.color = (.50, .70, 1); o = bpy.data.objects.new('poste', d); bpy.context.scene.collection.objects.link(o)
    o.location = (-19, -24, 13); v = Vector(alvo) - o.location; o.rotation_euler = v.to_track_quat('-Z', 'Y').to_euler()
    try: d.use_nodes = True
    except Exception: pass
    t = d.node_tree; e = next(n for n in t.nodes if n.type == 'EMISSION')
    def n(tipo, *ent, **k):
        no = t.nodes.new(tipo)
        for a, b in k.items(): setattr(no, a, b)
        for i, x in enumerate(ent):
            if isinstance(x, tuple): t.links.new(x[0].outputs[x[1]], no.inputs[i])
            elif x is not None: no.inputs[i].default_value = x
        return (no, 0)
    m = lambda op, *a: n('ShaderNodeMath', *a, operation=op)
    c = t.nodes.new('ShaderNodeTexCoord'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(c.outputs['Normal'], s.inputs[0]); z = m('ABSOLUTE', (s, 2)); u, w = m('DIVIDE', (s, 0), z), m('DIVIDE', (s, 1), z)
    def vidros(x, meia, quantos, barra, macio=.0055):   # 1 dentro dos vidros, 0 nas madeiras, com a borda macia
        passo = 2 * meia / quantos; f = m('SUBTRACT', m('FRACT', m('DIVIDE', m('ADD', x, meia), passo)), .5); f = m('MULTIPLY', m('SUBTRACT', .5, m('ABSOLUTE', f)), passo); dentro = m('SUBTRACT', meia, m('ABSOLUTE', x))
        a = n('ShaderNodeMapRange', f, barra / 2 - macio, barra / 2 + macio, 0., 1.); b = n('ShaderNodeMapRange', dentro, 0., macio * 2, 0., 1.); return m('MULTIPLY', a, b)
    folha = t.nodes.new('ShaderNodeTexNoise'); folha.inputs['Scale'].default_value = 17; folha.inputs['Detail'].default_value = 3; k = t.nodes.new('ShaderNodeCombineXYZ'); t.links.new(u[0].outputs[0], k.inputs[0]); t.links.new(w[0].outputs[0], k.inputs[1]); t.links.new(k.outputs[0], folha.inputs['Vector'])
    som = n('ShaderNodeMapRange', (folha, 0), .40, .60, .30, 1.); tudo = m('MULTIPLY', m('MULTIPLY', vidros(u, larg, 2, .017), vidros(w, alt / 2, 3, .015)), som); t.links.new(tudo[0].outputs[0], e.inputs['Strength']); return o

def montar(dir_fontes):
    limpar(); f = bpy.data.fonts.load(dir_fontes + '/a-bi.ttf'); mao = bpy.data.fonts.load(dir_fontes + '/mao.ttf')
    parede(); movel(); fos = tv(f); aparelho(); luvas = caixas(f, mao); lamp = abajur(); planta(); crochê(); antena(); controle(); jan = janela()
    fos.visible_camera = False; fos.visible_shadow = False
    return dict(fosforo=fos, lampada=lamp, janela=jan, luvas=luvas)
