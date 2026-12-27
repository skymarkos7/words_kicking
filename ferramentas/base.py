"""Ferramentas de modelagem: contornos que viram casca, torno, fios e materiais. Unidade: 1 = 10 cm. Câmera olha para +Y."""
import bpy, math, random
import numpy as np

def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def malha(nome, verts, faces, mat=None, liso=True, angulo=None):
    me = bpy.data.meshes.new(nome); me.from_pydata([tuple(map(float, v)) for v in verts], [], faces); me.update()
    ob = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(ob)
    if mat: me.materials.append(mat)
    if liso:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        if angulo is not None: me.set_sharp_from_angle(angle=math.radians(angulo))
    return ob

def contorno(w, h, r, cx=0, cz=0, nc=20, nl=16, p=2.35):
    """Retângulo de canto macio (quase elipse de potência p). Sempre o mesmo número de pontos, para um contorno ligar no outro."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4); pts = []
    cantos = [(w/2 - r, h/2 - r, 0), (-w/2 + r, h/2 - r, 1), (-w/2 + r, -h/2 + r, 2), (w/2 - r, -h/2 + r, 3)]
    for k, (x, z, q) in enumerate(cantos):
        for i in range(nc + 1):
            a = math.pi / 2 * i / nc; c, s = abs(math.cos(a)) ** (2 / p), abs(math.sin(a)) ** (2 / p)
            dx, dz = [(c, s), (-s, c), (-c, -s), (s, -c)][q]; pts.append((x + r * dx, z + r * dz))
        x0, z0 = pts[-1]; xn, zn, qn = cantos[(k + 1) % 4]; x1, z1 = [(xn + r, zn), (xn, zn + r), (xn - r, zn), (xn, zn - r)][qn]
        for i in range(1, nl): t = i / nl; pts.append((x0 + (x1 - x0) * t, z0 + (z1 - z0) * t))
    return np.array(pts) + np.array([cx, cz])

def casca(nome, aneis, mat, tampa_ini=False, tampa_fim=False, angulo=35):
    """aneis: lista de (contorno Nx2 em x,z ; y)"""
    n = len(aneis[0][0]); vs, fs = [], []
    for c, y in aneis: vs += [(x, yy, z) for (x, z), yy in zip(c, np.broadcast_to(y, n))]
    for k in range(len(aneis) - 1):
        for i in range(n): j = (i + 1) % n; fs.append((k*n + i, k*n + j, (k+1)*n + j, (k+1)*n + i))
    if tampa_ini: fs.append(tuple(range(n))[::-1])
    if tampa_fim: fs.append(tuple((len(aneis) - 1) * n + i for i in range(n)))
    ob = malha(nome, vs, fs, mat, angulo=angulo); normais(ob); return ob

def normais(ob):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()

def caixa(nome, x, y, z, w, d, h, mat, r=.03, chanfro=.02, seg=3):
    """Caixa centrada em x, frente em y, base em z; cantos arredondados vistos de frente e quina chanfrada."""
    an = [(chanfro * (1 - math.sin(t)), chanfro * (1 - math.cos(t))) for t in (math.pi/2 * i / seg for i in range(seg + 1))]
    aneis = [(contorno(w - 2*e, h - 2*e, max(r - e, .002), x, z + h/2, 6, 2), y + p) for e, p in an]
    aneis += [(contorno(w - 2*e, h - 2*e, max(r - e, .002), x, z + h/2, 6, 2), y + d - p) for e, p in an[::-1]]
    return casca(nome, aneis, mat, True, True, 50)

def torno(nome, perfil, mat, n=96, eixo='z', pos=(0, 0, 0), onda=None, angulo=40, fechar=(False, False)):
    """perfil: lista de (raio, altura). onda(a, i): multiplica o raio."""
    vs, fs = [], []
    for i, (r, h) in enumerate(perfil):
        for k in range(n):
            a = 2 * math.pi * k / n; q = r * (onda(a, i) if onda else 1); u, v = q * math.cos(a), q * math.sin(a)
            vs.append((pos[0] + u, pos[1] + v, pos[2] + h) if eixo == 'z' else (pos[0] + u, pos[1] - h, pos[2] + v))
    m = len(perfil)
    for i in range(m - 1):
        for k in range(n): j = (k + 1) % n; fs.append((i*n + k, i*n + j, (i+1)*n + j, (i+1)*n + k))
    if fechar[0]: fs.append(tuple(range(n))[::-1])
    if fechar[1]: fs.append(tuple((m - 1) * n + k for k in range(n)))
    ob = malha(nome, vs, fs, mat, angulo=angulo); normais(ob); return ob

def fios(nome, linhas, raio, mat, ciclico=False, res=2):
    """linhas: lista de arrays Nx3 (ou (array, raios))."""
    cu = bpy.data.curves.new(nome, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = raio; cu.bevel_resolution = res; cu.use_fill_caps = True
    for l in linhas:
        raios = None
        if isinstance(l, tuple): l, raios = l
        l = np.asarray(l, float); s = cu.splines.new('POLY'); s.points.add(len(l) - 1)
        s.points.foreach_set('co', np.c_[l, np.ones(len(l))].ravel()); s.use_cyclic_u = ciclico; s.use_smooth = True
        if raios is not None: s.points.foreach_set('radius', list(raios))
    ob = bpy.data.objects.new(nome, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat); return ob

def texto(t, fonte, tam, pos, mat, fundo=.004, chanfro=0, alinha='CENTER', giro=(math.pi/2, 0, 0), espaco=1):
    cu = bpy.data.curves.new('t ' + t, 'FONT'); cu.body = t; cu.font = fonte; cu.size = tam; cu.extrude = fundo; cu.bevel_depth = chanfro; cu.align_x = alinha; cu.align_y = 'CENTER'; cu.space_character = espaco
    ob = bpy.data.objects.new('t ' + t, cu); ob.location = pos; ob.rotation_euler = giro; bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat); return ob

# ------------------------------------------------------------------ materiais
class No:
    """Atalho para montar materiais: m = No('nome'); m.bsdf; m.n('ShaderNodeTexNoise', Scale=3); m.liga(a, 'Fac', b, 'Factor')"""
    def __init__(s, nome):
        s.mat = bpy.data.materials.new(nome)
        try: s.mat.use_nodes = True
        except Exception: pass
        s.t = s.mat.node_tree; s.bsdf = next(n for n in s.t.nodes if n.type == 'BSDF_PRINCIPLED'); s.sai = next(n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL')
    def n(s, tipo, **k):
        no = s.t.nodes.new(tipo)
        for a, v in k.items():
            if a in no.inputs: no.inputs[a].default_value = v
            elif a.replace('_', ' ') in no.inputs: no.inputs[a.replace('_', ' ')].default_value = v
            else: setattr(no, a, v)
        return no
    def l(s, a, sa, b, sb): s.t.links.new(a.outputs[sa], b.inputs[sb]); return b
    def p(s, **k):
        for a, v in k.items(): s.bsdf.inputs[a.replace('_', ' ')].default_value = v
        return s
    def rampa(s, pares, interp='LINEAR'):
        r = s.t.nodes.new('ShaderNodeValToRGB'); cr = r.color_ramp; cr.interpolation = interp
        while len(cr.elements) > 1: cr.elements.remove(cr.elements[-1])
        cr.elements[0].position, cr.elements[0].color = pares[0][0], (*pares[0][1], 1)
        for q, c in pares[1:]: e = cr.elements.new(q); e.color = (*c, 1)
        return r

def lin(hexa):
    c = [int(hexa[i:i+2], 16) / 255 for i in (1, 3, 5)]; return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def plastico(nome, cor, rug=.4, grao=.0, mancha=.06, coat=0., metal=0., escala=60):
    m = No(nome); m.p(Base_Color=(*lin(cor), 1), Roughness=rug, Metallic=metal, Coat_Weight=coat, Coat_Roughness=.08)
    if mancha:
        c = m.n('ShaderNodeTexCoord'); a = m.n('ShaderNodeTexNoise', Scale=1.7, Detail=6, Roughness=.6); m.l(c, 'Object', a, 'Vector')
        r = m.n('ShaderNodeMapRange'); r.inputs['To Min'].default_value = rug - mancha; r.inputs['To Max'].default_value = rug + mancha; m.l(a, 0, r, 'Value'); m.l(r, 'Result', m.bsdf, 'Roughness')
    if grao:
        c = m.n('ShaderNodeTexCoord'); a = m.n('ShaderNodeTexNoise', Scale=escala, Detail=3); m.l(c, 'Object', a, 'Vector')
        b = m.n('ShaderNodeBump', Strength=grao, Distance=.01); m.l(a, 0, b, 'Height'); m.l(b, 'Normal', m.bsdf, 'Normal')
    return m.mat

def madeira(nome, claro, escuro, eixo='x', rug=.36, coat=.25, ilhas=False):
    """Veio comprido no eixo dado, com poro fino. ilhas: cada pedaço solto da malha ganha um veio próprio."""
    m = No(nome); c = m.n('ShaderNodeTexCoord'); base = (c, 'Object')
    if ilhas:
        g = m.n('ShaderNodeNewGeometry'); v = m.n('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); k = m.n('ShaderNodeCombineXYZ')
        for e, f in (('X', 37), ('Y', 91), ('Z', 53)):
            q = m.n('ShaderNodeMath', operation='MULTIPLY'); q.inputs[1].default_value = f; m.l(g, 'Random Per Island', q, 0); m.l(q, 0, k, e)
        v = m.n('ShaderNodeVectorMath', operation='ADD'); m.l(c, 'Object', v, 0); m.l(k, 0, v, 1); base = (v, 0)
    esc = {'x': (.22, 2.6, 2.6), 'z': (2.6, 2.6, .22)}[eixo]; fino = {'x': (1.1, 42, 42), 'z': (42, 42, 1.1)}[eixo]
    a = m.n('ShaderNodeMapping'); a.inputs['Scale'].default_value = esc; m.l(*base, a, 'Vector')
    n1 = m.n('ShaderNodeTexNoise', Scale=1.6, Detail=9, Roughness=.62, Distortion=1.1); m.l(a, 0, n1, 'Vector')
    r = m.rampa([(.28, lin(escuro)), (.5, tuple((x + y) / 2 for x, y in zip(lin(claro), lin(escuro)))), (.72, lin(claro))]); m.l(n1, 0, r, 'Fac')
    b = m.n('ShaderNodeMapping'); b.inputs['Scale'].default_value = fino; m.l(*base, b, 'Vector')
    n2 = m.n('ShaderNodeTexNoise', Scale=1.0, Detail=4, Roughness=.7); m.l(b, 0, n2, 'Vector')
    r2 = m.rampa([(.36, (.34, .3, .28)), (.52, (1, 1, 1))]); m.l(n2, 0, r2, 'Fac')
    mx = m.n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mx.inputs[0].default_value = .8; m.l(r, 'Color', mx, 6); m.l(r2, 'Color', mx, 7); m.l(mx, 2, m.bsdf, 'Base Color')
    bp = m.n('ShaderNodeBump', Strength=.12, Distance=.01); m.l(n2, 0, bp, 'Height'); m.l(bp, 'Normal', m.bsdf, 'Normal')
    m.p(Roughness=rug, Coat_Weight=coat, Coat_Roughness=.16); return m.mat
