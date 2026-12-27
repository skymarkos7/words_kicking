"""python render.py --cam l|p --luz lamp,fill,tv,front,mask,tv:3,front:7 --w 960 --spp 48 --saida pasta
Cada luz sai separada, em luz linear (npy float16), e o navegador soma."""
import sys, os, time, json, argparse, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import cena
from cena import *

# enquadramentos, medidos no plano da frente da TV
CAMS = {'l': dict(cx=-1.5, x0=-9.6, x1=6.46, z0=-.95, z1=6.35), 'p': dict(cx=0, x0=-4.5, x1=4.5, z0=-3.6, z1=9.4)}
D, OLHO, FRENTE = 27.8, 3.1, 3.5                       # distância da câmera à frente da TV, altura do olho, quanto as palavras de fora ficam à frente
GRADE = {'tv': (5, 4), 'l': (7, 3), 'p': (4, 6)}

def camera(q, w):
    c = CAMS[q]; L, A = c['x1'] - c['x0'], c['z1'] - c['z0']; sc = bpy.context.scene; d = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', d); sc.collection.objects.link(o); sc.camera = o
    o.location = (c['cx'], F - D, OLHO); o.rotation_euler = (math.pi/2, 0, 0); d.sensor_width = 36; d.sensor_fit = 'HORIZONTAL' if L >= A else 'VERTICAL'; d.sensor_height = 36; maior = max(L, A)
    d.lens = 36 * D / maior; d.shift_x = ((c['x0'] + c['x1']) / 2 - c['cx']) / maior; d.shift_y = ((c['z0'] + c['z1']) / 2 - OLHO) / maior; d.clip_end = 200
    sc.render.resolution_x = w; sc.render.resolution_y = round(w * A / L); sc.render.resolution_percentage = 100

def projeta(q, x, y, z):
    """Ponto da sala -> (0..1, 0..1) na foto, de cima para baixo."""
    c = CAMS[q]; k = D / (y - (F - D)); X, Z = c['cx'] + (x - c['cx']) * k, OLHO + (z - OLHO) * k; return ((X - c['x0']) / (c['x1'] - c['x0']), (c['z1'] - Z) / (c['z1'] - c['z0']))

def plano_da_frente(q):
    c = CAMS[q]; k = (D - FRENTE) / D; y = F - FRENTE; x0, x1 = [c['cx'] + (v - c['cx']) * k for v in (c['x0'], c['x1'])]; z0, z1 = [OLHO + (v - OLHO) * k for v in (c['z0'], c['z1'])]
    o = malha('frente', [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 3, 2, 1)], luz_pintada('frente'), liso=False); uv = o.data.uv_layers.new(name='uv'); t = [(0, 0), (1, 0), (1, 1), (0, 1)]
    for l in o.data.loops: uv.data[l.index].uv = t[l.vertex_index]
    if o.data.polygons[0].normal.y < 0: o.data.flip_normals()
    o.visible_camera = False; o.visible_shadow = False; return o

def peso(nome, grade=None, i=None, forca=1.):
    im = bpy.data.images['peso ' + nome]; W_, H_ = im.size; u, v = np.meshgrid((np.arange(W_) + .5) / W_, (np.arange(H_) + .5) / H_)
    if i is None: a = np.ones((H_, W_))
    else:  # tenda em volta de um nó da grade; as vizinhas somam 1, então dá para deslizar a luz de um nó ao outro
        nx, ny = grade; a, b = i % nx, i // nx; pu, pv = np.clip(u * nx - .5, 0, nx - 1), np.clip(v * ny - .5, 0, ny - 1); a = np.clip(1 - abs(pu - a), 0, 1) * np.clip(1 - abs(pv - b), 0, 1)
    im.pixels.foreach_set(np.dstack([a * forca] * 3 + [np.ones_like(a)]).astype(np.float32).ravel()); im.update(); im.update_tag()

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('--cam', default='l'); ap.add_argument('--luz', default='lamp,fill,tv'); ap.add_argument('--w', type=int, default=960); ap.add_argument('--spp', type=int, default=48); ap.add_argument('--saida', default='.'); ap.add_argument('--corte', default=''); ap.add_argument('--pular', action='store_true'); a = ap.parse_args()
    t0 = time.time(); os.makedirs(a.saida, exist_ok=True); aqui = os.path.dirname(os.path.abspath(__file__)); o = montar(aqui + '/fontes'); frente = plano_da_frente(a.cam); rua = poste({'l': (-6.1, 2.6, 3.0), 'p': (-.6, 2.6, 7.4)}[a.cam]); camera(a.cam, a.w); sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = a.spp; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'; c.use_adaptive_sampling = True; c.adaptive_threshold = .012
    c.max_bounces = 7; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 4; c.transparent_max_bounces = 8; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.blur_glossy = .5
    if a.corte: r = sc.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, y0, y1 = map(float, a.corte.split(',')); r.border_min_y, r.border_max_y = 1 - y1, 1 - y0
    w = bpy.data.worlds.new('w'); sc.world = w; w.color = (0, 0, 0); sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.name for v in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Standard'
    try: w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
    except Exception: pass
    im = sc.render.image_settings; im.file_format = 'OPEN_EXR'; im.color_mode = 'RGB'; im.color_depth = '32'; sc.render.use_persistent_data = True; sc.render.film_transparent = False
    luzes = {'lamp': [o['lampada']], 'fill': [o['janela'], rua], 'tv': [o['fosforo']], 'front': [frente]}; print('montou', round(time.time() - t0, 1), 's'); vidro = bpy.data.objects['vidro']; mat_vidro = vidro.data.materials[0]
    m = No('branco'); e = m.n('ShaderNodeEmission', Strength=1.); m.l(e, 0, m.sai, 'Surface')
    fundo = No('distancia'); cd = fundo.n('ShaderNodeCameraData'); mr = fundo.n('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = D - 4; mr.inputs['From Max'].default_value = D + 5; fundo.l(cd, 'View Z Depth', mr, 'Value'); ef = fundo.n('ShaderNodeEmission', Strength=1.); fundo.l(mr, 'Result', ef, 'Color'); fundo.l(ef, 0, fundo.sai, 'Surface')
    for luz in a.luz.split(','):
        if os.path.exists(f"{a.saida}/{a.cam}-{luz.replace(':', '')}.npy") and a.pular: continue
        t = time.time(); tipo, _, i = luz.partition(':')
        for k, obs in luzes.items():
            for ob in obs: ob.hide_render = k != tipo
        vidro.data.materials[0] = m.mat if tipo == 'mask' else mat_vidro
        if tipo == 'tv': peso('fosforo', GRADE['tv'], int(i) if i else None, 5.5)
        if tipo == 'front': peso('frente', GRADE[a.cam], int(i) if i else None, 1.0)
        seco = tipo in ('mask', 'depth'); bpy.context.view_layer.material_override = fundo.mat if tipo == 'depth' else None; c.use_denoising = not seco; c.max_bounces = 0 if seco else 7; c.samples = 32 if seco else a.spp
        nome = f"{a.saida}/{a.cam}-{luz.replace(':', '')}"; sc.render.filepath = nome + '.exr'; bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(nome + '.exr'); W_, H_ = img.size; px = np.empty(W_ * H_ * 4, np.float32); img.pixels.foreach_get(px); bpy.data.images.remove(img); os.remove(nome + '.exr'); np.save(nome + '.npy', px.reshape(H_, W_, 4)[::-1, :, :3].astype(np.float16)); print(luz, round(time.time() - t, 1), 's', flush=True)
    q = a.cam; v = VIDRO; tela = [*projeta(q, v['cx'] - v['w']/2, v['y'] - .1, v['cz'] + v['h']/2), *projeta(q, v['cx'] + v['w']/2, v['y'] - .1, v['cz'] - v['h']/2)]; vv = VISOR; yv = F + .108
    json.dump({'proporcao': (CAMS[q]['x1'] - CAMS[q]['x0']) / (CAMS[q]['z1'] - CAMS[q]['z0']), 'grade': GRADE[q], 'gradeTV': GRADE['tv'], 'tela': tela, 'tv': [*projeta(q, -W/2, F, TOPO), *projeta(q, W/2, F, T0)], 'visor': [*projeta(q, vv['cx'] - vv['w']/2, yv, vv['cz'] + vv['h']/2), *projeta(q, vv['cx'] + vv['w']/2, yv, vv['cz'] - vv['h']/2)], 'caixas': {n: [*projeta(q, x - .96, F - .35, z + h), *projeta(q, x + .96, F - .35, z)] for n, x, z, h in o['luvas']}, 'lampada': [*projeta(q, 4.35 - 1.1, .75, 3.85), *projeta(q, 4.35 + 1.1, .75, 2.35)], 'movel': projeta(q, 0, -4.1, 0)[1]}, open(f'{a.saida}/{q}.json', 'w'), indent=1)
    print('total', round(time.time() - t0, 1), 's')
