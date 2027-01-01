"""Title cards and home sprites, composed only from the mod's own art. Usage: build_covers.py MOD_ROOT

Every card is a 320x180 scene on one pixel grid: sky, hills and ground in the item's colours,
then an effect, then the item (or, for reworked champions, the champion's own cast).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

if len(sys.argv) < 2:
    sys.exit('usage: build_covers.py MOD_ROOT')
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', '')
MOD = os.path.join(sys.argv[1], 'Assets', 'Textures', 'VFX', '')
W, H, ZOOM = 320, 180, 3
FLOOR = 158
CX, CY = 226, 84
CATALOG = {i['id']: i for i in json.load(open(WEB + 'data/catalog.json', encoding='utf-8'))['items']}
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def noise(rng, n, step):
    g = rng.random(int(n / step) + 3)
    x = np.arange(n) / step
    i = x.astype(int)
    f = x - i
    f = f * f * (3 - 2 * f)
    return g[i] * (1 - f) + g[i + 1] * f


def scene(color, seed, shape):
    """Same recipe as home.js: banded dithered sky, light pool, two ridges, lit ground edge."""
    c = rgb(color)
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:H, 0:W]
    d = BAYER[y % 4, x % 4]
    top, bottom, light = c * .10 + 8, c * .44 + 6, np.minimum(255, c * .85 + 60)
    band = np.repeat(np.array([noise(rng, W, 26) for _ in range(H // 5 + 1)]), 5, 0)[:H] - .5
    step = np.clip(np.round(y / FLOOR * 8 + band * .9 + d * .8), 0, 8)[..., None] / 8
    im = top + (bottom - top) * step
    glow = (1 - np.hypot(x - CX, y - CY) / 112) * 4.6 + d * .9
    lit = np.clip(np.floor(glow), 0, 3)[..., None] + 1
    im = np.where((glow > .5)[..., None], bottom + (light - bottom) * lit * .14, im)
    for _ in range(90):
        im[rng.integers(0, 100), rng.integers(0, W)] = light
    saw = lambda s: np.abs((np.arange(W) / s + rng.random() * 2) % 2 - 1)
    ridge = {'round': lambda k: noise(rng, W, 34 * k) * .7 + noise(rng, W, 13 * k) * .3,
             'jagged': lambda k: saw(19 * k) * .55 + noise(rng, W, 7 * k) * .45,
             'dune': lambda k: noise(rng, W, 60 * k) * .75 + saw(46 * k) * .25}[shape]
    for base, amp, k, tone in ((FLOOR, 64, 1, .29), (FLOOR, 34, .8, .19)):
        line = base - amp * ridge(k)
        im = np.where((y >= line)[..., None], c * tone + 6, im)
    edge = FLOOR + np.round(noise(rng, W, 7) * 2)
    im = np.where((y >= edge)[..., None], c * .11 + 5, im)
    rim = (y >= edge) & (y < edge + 1 + (rng.random(W) > .6))
    im = np.where(rim[..., None], np.minimum(255, c * .85 + 10), im)
    return Image.fromarray(im.clip(0, 255).astype(np.uint8)).convert('RGBA')


def trim(im, cut=24):
    box = im.getchannel('A').point(lambda v: 255 if v > cut else 0).getbbox()
    return im.crop(box) if box else im


def native(im):
    """Undo a 2x export so that every sprite scales from its real pixels."""
    if im.width % 2 or im.height % 2:
        return im
    a = np.array(im)
    same = (a[::2, ::2] == a[1::2, 1::2]).all() and (a[::2, ::2] == a[::2, 1::2]).all()
    return im.resize((im.width // 2, im.height // 2), 0) if same else im


def frame(name, cols=1, rows=1, i=0, tint=None, flip=False, height=None):
    im = Image.open(MOD + name + '.png').convert('RGBA')
    w, h = im.width // cols, im.height // rows
    im = trim(im.crop((i % cols * w, i // cols * h, i % cols * w + w, i // cols * h + h)))
    if tint is not None:
        a = np.array(im).astype(float)
        l = a[..., :3].mean(2, keepdims=True) / 255
        t = rgb(tint)
        a[..., :3] = np.minimum(255, t * (.35 + .8 * l) + 60 * l ** 3)
        im = Image.fromarray(a.astype(np.uint8))
    if flip:
        im = im.transpose(0)
    if height:
        k = height / im.height
        im = im.resize((max(1, round(im.width * k)), height), Image.BOX if k < 1 else 0)
        a = np.array(im)                       # keep hard pixel edges after a reduction
        a[..., 3] = np.round(a[..., 3] / 51.) * 51
        im = Image.fromarray(a)
    return im


def put(card, im, x, y, bottom=False, dim=1.):
    if dim < 1:
        a = np.array(im).astype(float)
        a[..., :3] *= dim
        im = Image.fromarray(a.astype(np.uint8))
    layer = Image.new('RGBA', (W + 800, H + 800))
    layer.paste(im, (400 + x - im.width // 2, 400 + (y - im.height if bottom else y - im.height // 2)))
    card.alpha_composite(layer.crop((400, 400, 400 + W, 400 + H)))


def outline(im, color=(12, 10, 20, 255)):
    p = Image.new('RGBA', (im.width + 4, im.height + 4))
    p.paste(im, (2, 2))
    a = np.array(p.getchannel('A')) > 90
    o = a.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        o |= np.roll(np.roll(a, dy, 0), dx, 1)
    q = np.zeros((*o.shape, 4), np.uint8)
    q[o] = color
    q = Image.fromarray(q)
    q.alpha_composite(p)
    return q


def item(iid, target=110):
    im = native(trim(Image.open(WEB + CATALOG[iid]['sprite'].removeprefix('./')).convert('RGBA'), 60))
    k = max(1, min(round(target / im.height), round(128 / im.width)))
    return outline(im.resize((im.width * k, im.height * k), 0))


def reel(name, rows, picks, scale=1, flip=False):
    """All frames of one move, cropped to one shared box so that nothing jitters."""
    im = Image.open(MOD + name + '.png').convert('RGBA')
    h = im.height // rows
    fs = [im.crop((0, i * h, im.width, i * h + h)) for i in picks]
    if scale == 2:
        fs = [f.resize((f.width // 2, f.height // 2), 0).resize((f.width // 2 * 2, f.height // 2 * 2), 0) for f in fs]
    boxes = [f.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox() for f in fs]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    fs = [f.crop(box) for f in fs]
    return [f.transpose(0) for f in fs] if flip else fs


def rider():
    """Vayne at full speed: eight frames built from the mod's motorcycle, armour and crossbow sprites."""
    im = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art', 'vayne_rider.png')).convert('RGBA')
    h = im.height // 8
    return [im.crop((0, i * h, im.width, i * h + h)).resize((im.width * 2, h * 2), 0) for i in range(8)]


def ink(name, rows, cell, size, angle=0):
    """One painted ink shape in black with a thin gold edge, on the cover's pixel grid."""
    im = Image.open(MOD + name + '.png').convert('RGBA')
    w, h = im.width // 2, im.height // rows
    a = im.crop((0, cell * h, w, cell * h + h)).getchannel('A').rotate(angle, Image.BICUBIC)
    body = np.array(a.resize((size, round(size * h / w)), Image.BOX)) > 102
    edge = body.copy()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        edge |= np.roll(np.roll(body, dy, 0), dx, 1)
    out = np.zeros((*body.shape, 4), np.uint8)
    out[edge] = (255, 186, 84, 255)
    out[body] = (20, 14, 16, 255)
    return Image.fromarray(out)


def bagua(turn=0):
    """Yi's Ink Bagua seen from the front: the brush ring, the yin-yang and the eight trigrams."""
    out = Image.new('RGBA', (170, 170))
    disc = Image.new('RGBA', out.size)
    ImageDraw.Draw(disc).ellipse((41, 41, 129, 129), fill=(250, 226, 184, 255))
    out.alpha_composite(disc)
    seal = ink('vfx_yi_ink_marks', 3, 2, 170, turn)
    out.alpha_composite(seal, ((170 - seal.width) // 2, (170 - seal.height) // 2))
    return out


def blade():
    im = trim(Image.open(os.path.join(sys.argv[1], 'Assets', 'Textures', 'Items', 'yi_project_blade.png')).convert('RGBA'), 60)
    return outline(im.resize((im.width * 2, im.height * 2), 0))


def yi(back, front):
    put(back, bagua(), 226, 82)
    put(front, blade(), 226, 86)


# Asol's cover follows what the game draws: pixel-art head, but a smooth shader beam and storm gate.
# So its effect layers are painted at the full ZOOM size instead of on the 320x180 grid.
def paint(layers):
    """Stack (rgb, alpha) arrays, bottom first, into one RGBA picture."""
    out = Image.new('RGBA', (W * ZOOM, H * ZOOM))
    for color, alpha in layers:
        a = np.empty((*alpha.shape, 4), np.uint8)
        a[..., :3] = color
        a[..., 3] = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        out.alpha_composite(Image.fromarray(a))
    return out


def asol_gate(turn=0):
    """The storm gate: the mod's spiral cloud, tinted and squashed, with a dark throat."""
    y, x = np.mgrid[0:H * ZOOM, 0:W * ZOOM].astype(float)
    cx, cy, rx, ry = 254 * ZOOM, 86 * ZOOM, 62 * ZOOM, 82 * ZOOM
    cloud = Image.open(MOD + 'vfx_asol_cloud.png').convert('L').rotate(turn, Image.BICUBIC).resize((int(rx * 2), int(ry * 2)), Image.BICUBIC)
    full = Image.new('L', (W * ZOOM, H * ZOOM))
    full.paste(cloud, (int(cx - rx), int(cy - ry)))
    c = np.array(full).astype(float) / 255
    r = np.hypot((x - cx) / rx, (y - cy) / ry)
    edge = np.clip((1 - r) * 4, 0, 1)
    arms = np.clip(c * 1.35, 0, 1) ** .7
    return paint([((8, 12, 40), np.clip((.75 - r) * 2.5, 0, .95)),
                  ((40, 96, 226), np.clip(arms * 1.5, 0, 1) * edge),
                  ((110, 196, 255), np.clip(arms * 2 - .8, 0, 1) * edge),
                  ((228, 250, 255), np.clip(arms * 4 - 3.2, 0, 1) * edge)])


def asol_beam(i=0, frames=8):
    """A white-hot laser wrapped in thin, winding lightning, from the mouth down to the left edge."""
    y, x = np.mgrid[0:H * ZOOM, 0:W * ZOOM].astype(float)
    mx, my = 197 * ZOOM, 93 * ZOOM
    t = np.clip((mx - x) / mx, 0, 1)                       # 0 at the mouth, 1 at the left edge
    axis = my + (128 * ZOOM - my) * t
    d = np.abs(y - axis)
    past = np.hypot(np.maximum(x - mx, 0), y - my)          # rounds the beam off inside the mouth
    d = np.where(x > mx, past, d)
    grow = .45 + .55 * np.clip(t * 2.5, 0, 1)
    layers = [((24, 70, 200), np.exp(-(d / (27 * ZOOM * grow)) ** 2) * .8),
              ((70, 160, 255), np.exp(-(d / (12 * ZOOM * grow)) ** 2))]
    cols = np.arange(W * ZOOM)
    tc = np.clip((mx - cols) / mx, 0, 1)
    base = my + (128 * ZOOM - my) * tc
    rng = np.random.default_rng(31 + i)                    # lightning jumps to a new shape every frame

    def crackle(amp, step):
        """Uneven kinks with rounded corners: random points, eased between."""
        xs = np.cumsum(rng.uniform(.35, 1.65, int(W / step * 2) + 4) * step * ZOOM) - step * ZOOM
        ys = rng.uniform(-amp, amp, len(xs)) * ZOOM
        at = np.clip(np.searchsorted(xs, cols) - 1, 0, len(xs) - 2)
        u = np.clip((cols - xs[at]) / (xs[at + 1] - xs[at]), 0, 1)
        u = u * .5 + u * u * (3 - 2 * u) * .5
        return ys[at] * (1 - u) + ys[at + 1] * u

    def strand(line, thick, start, end):
        dist = np.abs(y - line[None, :]) / np.sqrt(1 + np.gradient(line) ** 2)[None, :]
        dist = np.where((x > end) | (x < start), 1e6, dist)
        w = thick * ZOOM
        return [((60, 150, 255), np.exp(-(dist / (w * 3.4)) ** 2) * .65), ((206, 246, 255), np.clip(w - dist + .5, 0, 1))]

    open_up = np.clip(tc * 3.5, 0, 1)
    for amp, thick in ((17, 1.45), (13, 1.2), (21, .9)):
        line = base + (crackle(amp, 26) + crackle(amp * .34, 8) + crackle(1.2, 3)) * open_up
        layers += strand(line, thick, -1, mx)
        for _ in range(2):                                 # short forks splitting off the strand
            x0 = int(rng.uniform(.12, .72) * mx)
            reach = int(rng.uniform(24, 46) * ZOOM)
            away = np.clip((x0 - cols) / reach, 0, 1) * rng.choice((-1, 1)) * rng.uniform(14, 26) * ZOOM
            layers += strand(line + away + crackle(3, 6) * np.clip((x0 - cols) / reach * 3, 0, 1), thick * .5, x0 - reach, x0)
    core = d / (ZOOM * grow)
    layers += [((150, 225, 255), np.exp(-(core / 7.5) ** 4)), ((255, 255, 255), np.exp(-(core / 4.4) ** 4))]
    ball = np.hypot(x - mx, y - my) / ZOOM
    layers += [((120, 205, 255), np.exp(-(ball / 9) ** 2) * .9), ((255, 255, 255), np.exp(-(ball / 4) ** 2))]
    return paint(layers)


def asol_hero(i=0):
    """The head, on its own pixels, with the breath pouring out of its mouth."""
    heads = [Image.open(f'{MOD}vfx_asol_head_f{n}.png').convert('RGBA').transpose(0) for n in range(8)]
    boxes = [h.getbbox() for h in heads]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    head = heads[i].crop(box)
    a = np.array(head.resize((head.width * ZOOM, head.height * ZOOM), 0)).astype(float)
    a[..., 3] *= np.clip((a.shape[0] - np.arange(a.shape[0])) / (18 * ZOOM), 0, 1)[:, None]   # neck fades into the gate
    out = Image.new('RGBA', (W * ZOOM, H * ZOOM))
    out.alpha_composite(Image.fromarray(a.astype(np.uint8)), (184 * ZOOM, 36 * ZOOM))
    out.alpha_composite(asol_beam(i))
    return out


def asol_layers():
    path = WEB + 'assets/covers/asol_stormdragon_crown'
    gates = [asol_gate(k * 15) for k in range(24)]
    casts = [asol_hero(k) for k in range(8)]
    for name, stills, loop in (('fx', gates, 2400), ('hero', casts, 720)):
        stills[0].save(f'{path}-{name}.webp', quality=92, method=6)
        # The moving layers are the heaviest files on the devlog, so they ship smaller than the still.
        small = [s.resize((720, 405), Image.LANCZOS) for s in stills]
        small[0].save(f'{path}-{name}-move.webp', save_all=True, append_images=small[1:], duration=loop // len(stills),
                       loop=0, quality=78, method=6)
    flat = Image.open(path + '-bg.webp').convert('RGBA').resize((W * ZOOM, H * ZOOM), 0)
    flat.alpha_composite(gates[0])
    flat.alpha_composite(casts[6])
    flat.save(path + '-flat.webp', quality=94, method=6)


def feeding():
    """Jinx: the minigun feeding Kuro, eight frames of the giant pet taking the bite."""
    gun = outline(Image.open(MOD + 'vfx_jinx_gun.png').convert('RGBA'))
    gun = gun.resize((gun.width * 2, gun.height * 2), 0)
    spark = outline(Image.open(MOD + 'vfx_jinx_star.png').convert('RGBA'))
    bolts = []
    for i in range(8):
        im = Image.new('RGBA', (W, H))
        d = ImageDraw.Draw(im)
        for k in range(3):
            x = 176 + (k * 22 + i * 66 // 8) % 66
            d.ellipse((x - 1, 113, x + 17, 120), fill='#8a1a68')
            d.ellipse((x + 1, 114, x + 17, 119), fill='#ff5fa8')
            d.line((x + 7, 116, x + 15, 116), fill='#fff2fb', width=2)
        put(im, gun, 140, 117)
        for k, (sx, sy) in enumerate(((184, 70), (204, 40), (303, 34))):
            put(im, spark, sx, sy + (1 if (i // 2 + k) % 2 else 0))
        bolts.append(im)
    kuro = reel('vfx_jinx_kuro_giant', 8, (3, 4, 5, 6, 7, 0, 1, 2), flip=True)    # the still card is the open mouth
    return [([outline(f) for f in kuro], 262, FLOOR + 4, True), (bolts, W // 2, H // 2, False)]


# id: layer -> (milliseconds for one loop, [(frames, x, y, stands on y)])
MOVES = {
    'darius_wolf_axe': {'hero': (1680, lambda: [(reel('vfx_darius_head', 8, (0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 3, 1), flip=True), 226, 80, False)])},
    'yorick_maiden': {'hero': (1100, lambda: [(reel('vfx_yorick_maiden', 40, range(8), 2), 184, 84, False)])},
    'thresh_death_sentence': {
        'fx': (420, lambda: [(reel('vfx_thresh_pillar', 3, (1, 2, 0)), 146, FLOOR + 2, True),
                             (reel('vfx_thresh_pillar', 3, (0, 1, 2)), 300, FLOOR + 2, True)]),
        'hero': (1300, lambda: [(reel('vfx_thresh_bull', 4, range(4)), 228, 84, False)])},
    'azir_sand_soldiers': {'hero': (900, lambda: [(reel('vfx_azir_soldier', 24, range(6)), 168, FLOOR + 2, True),
                                                  (reel('vfx_azir_soldier', 24, range(6), flip=True), 284, FLOOR + 2, True)])},
    'yi_project_blade': {'fx': (6480, lambda: [([bagua(-i * 10) for i in range(36)], 226, 82, False)])},
    'vayne_project_crossbow': {'hero': (560, lambda: [(rider(), 208, FLOOR + 3, True)])},
    'jinx_pow_pow_kuro': {'hero': (960, feeding)},
}


def yorick(back, front):
    put(back, frame('vfx_yorick_tree', 1, 8, 4), 296, FLOOR + 3, True)
    put(back, native(frame('vfx_yorick_gate', 1, 8, 4)), 236, FLOOR + 2, True)
    m = native(frame('vfx_yorick_maiden', 1, 40, 2))
    put(front, m.resize((m.width * 2, m.height * 2), 0), 184, 84)


def thresh(back, front):
    put(back, frame('vfx_thresh_pillar', 1, 3, 1), 146, FLOOR + 2, True)
    put(back, frame('vfx_thresh_pillar', 1, 3, 0), 300, FLOOR + 2, True)
    put(front, frame('vfx_thresh_bull', 1, 4, 2), 228, 84)


def azir(back, front):
    put(back, frame('vfx_azir_disc_wing_l'), 160, 62)
    put(back, frame('vfx_azir_disc_wing_r'), 292, 62)
    put(back, frame('vfx_azir_disc_outer'), 226, 70)
    put(back, frame('vfx_azir_disc_inner'), 226, 70)
    put(front, frame('vfx_azir_soldier', 1, 24, 0), 168, FLOOR + 2, True)
    put(front, frame('vfx_azir_soldier', 1, 24, 0, flip=True), 284, FLOOR + 2, True)


def darius(back, front):
    put(back, frame('vfx_darius_blade_tall', 1, 6, 1), 292, FLOOR + 4, True)
    head = frame('vfx_darius_head', 1, 8, 6, flip=True)
    put(front, head, 226, 80)


def vayne(back, front):
    # The seal that closes round a target: a rhombus of four bevelled bars, with brackets at its corners.
    d = ImageDraw.Draw(back)
    x, y, r = 238, 76, 58
    for size, color, width in ((r, '#3a0e80', 9), (r, '#8b3df0', 5), (r - 1, '#e182ff', 1)):
        for sx, sy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
            d.line((x + sx * 9, y + sy * (size - 9), x + sx * (size - 9), y + sy * 9), fill=color, width=width)
    for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        tip = (x + sx * (r + 9), y + sy * (r + 9))
        for side in (1, -1):
            d.line((*tip, tip[0] - sx * 7 + sy * 7 * side, tip[1] - sy * 7 + sx * 7 * side), fill='#bff4ff', width=2)
    put(front, rider()[0], 208, FLOOR + 3, True)


def jinx(back, front):
    # The star the big bite bursts into.
    d = ImageDraw.Draw(back)
    for r, color in ((86, '#5a1560'), (74, '#b0247e'), (58, '#ff4f9e'), (40, '#ffb0d8')):
        pts = [(258 + np.sin(k * np.pi / 5) * (r if k % 2 == 0 else r * .46),
                90 - np.cos(k * np.pi / 5) * (r if k % 2 == 0 else r * .46)) for k in range(10)]
        d.polygon(pts, fill=color)
    for reel_frames, x, y, stands in feeding():
        put(front, reel_frames[0], x, y, stands)


def fx(name, cols=1, rows=1, i=0, tint=None, height=150, x=CX, y=CY, dim=.85, flip=False):
    return lambda card: put(card, frame(name, cols, rows, i, tint, flip, height), x, y, dim=dim)


# id: (colour, hills, effect behind the item or a full cast)
CARDS = {
    'asol_stormdragon_crown': ('#4f7cf0', 'round', lambda card: None),  # painted by asol_layers()
    'yorick_maiden': ('#c06ab0', 'round', yorick),
    'thresh_death_sentence': ('#e0602a', 'jagged', thresh),
    'azir_sand_soldiers': ('#3fae9c', 'dune', azir),
    'darius_wolf_axe': ('#c8324e', 'jagged', darius),
    'vayne_project_crossbow': ('#8a63e8', 'jagged', vayne),
    'jinx_pow_pow_kuro': ('#e85fa0', 'round', jinx),
    'annie_tibbers': ('#e0502a', 'jagged', fx('vfx_thresh_pillar', 1, 3, 1, height=150, y=86)),
    'hexbolt_companion': ('#4fb0e0', 'round', fx('vfx_forge_rune_circle', tint='#4fb0e0', height=144, dim=.6)),
    'reality_fracture': ('#a45ae0', 'jagged', fx('vfx_prowler_collapse_ring', 2, 2, 0)),
    'zzrot_portal': ('#8d4be0', 'jagged', fx('vfx_blackhole_disk', 4, 4, 1, height=120)),
    'rapid_firecannon': ('#e09a4a', 'dune', fx('vfx_jhin_muzzle_shock', 2, 2, 1, height=120, x=250)),
    'kraken_slayer': ('#3fa8a4', 'round', fx('vfx_yasuo_slash', 2, 2, 3, tint='#4fd0d0', height=156)),
    'terminus': ('#d8b868', 'dune', fx('vfx_forge_rune_circle', tint='#f0cc70', height=144, dim=.7)),
    'reapers_toll': ('#4fc4ae', 'jagged', fx('vfx_forge_smear_circ', tint='#4fc4ae')),
    'detonation_orb': ('#d65ad0', 'jagged', fx('vfx_prowler_mark', 2, 2, 3, height=156, dim=.8)),
    'everfrost': ('#6ab8ee', 'jagged', fx('vfx_yasuo_slash', 2, 2, 3, tint='#a8e4ff', height=156)),
    'ludens_echo': ('#6a8cf0', 'round', fx('vfx_forge_smear_circ', tint='#6a8cf0', flip=True)),
    'malignance': ('#e0446a', 'jagged', fx('vfx_jhin_lotus', 3, 2, 3, height=150, dim=.7)),
    'rylais_crystal_scepter': ('#6ac0e8', 'round', fx('vfx_forge_rune_circle', tint='#6ac0e8', height=144, dim=.6)),
    'lost_chapter': ('#4fb8c4', 'round', fx('vfx_forge_rune_circle', tint='#4fb8c4', height=144, dim=.6)),
    'amplifying_tome': ('#e08a4a', 'dune', fx('vfx_forge_rune_circle', tint='#e08a4a', height=144, dim=.6)),
    'yi_project_blade': ('#e8892c', 'jagged', yi),
    'sundered_sky': ('#5ab4ec', 'round', fx('vfx_sundered_lance', 2, 2, 0, height=100)),
    'infinity_edge': ('#d8a848', 'dune', fx('vfx_ie_crit_wave', 4, 1, 2, height=156, x=238)),
    'ultra_hydra': ('#ee6a30', 'jagged', fx('vfx_aatrox_slam_fissure', 2, 2, 1, height=140, y=90)),
    'blade_of_the_ruined_king': ('#46b8a6', 'jagged', fx('vfx_forge_smear_circ', tint='#46b8a6')),
    'ravenous_hydra': ('#d84a50', 'jagged', fx('vfx_aatrox_slash', 2, 2, 1, height=156, x=240)),
    'titanic_hydra': ('#c89058', 'dune', fx('vfx_forge_smear_circ', tint='#c89058')),
    'divine_sunderer': ('#5aa8e8', 'round', fx('darkin_halo_sheet', 4, 4, 0, height=150)),
    'aatrox_darkin_blade': ('#d83a48', 'jagged', lambda c: (put(c, frame('darkin_wing_ult', 2, 2, 0, height=104), 280, 78, dim=.85), put(c, frame('darkin_wing_ult', 2, 2, 0, flip=True, height=104), 172, 78, dim=.85))),
    'jhin_whisper': ('#d86a78', 'round', fx('vfx_jhin_lotus_v2', 2, 2, 2, height=132, y=92)),
    'yasuo_steel_tempest': ('#5a94e0', 'round', fx('vfx_yasuo_tornado_v2', 2, 2, 0, height=150)),
    'black_hole_gauntlet': ('#a050e0', 'jagged', fx('vfx_black_hole', 6, 7, 3, height=140)),
    'sunfire_aegis': ('#f0a040', 'dune', fx('darkin_halo_sheet', 4, 4, 0, height=156)),
    'hollow_radiance': ('#b05ae0', 'jagged', fx('vfx_prowler_collapse_ring', 2, 2, 0, height=156)),
    'void_immolation': ('#d048e8', 'jagged', fx('vfx_prowler_collapse_ring', 2, 2, 1, height=156)),
    'unending_despair': ('#3ab4a4', 'jagged', fx('vfx_forge_rune_circle', tint='#3ab4a4', height=144, dim=.6)),
    'frozen_heart': ('#6cc0f0', 'jagged', fx('vfx_frozen_heart_snow', 4, 3, 4, height=156)),
    'heartsteel': ('#d85060', 'round', fx('vfx_forge_pulse_ring', tint='#e86a70', height=156)),
    'galeforce': ('#46c4a8', 'round', fx('vfx_galeforce_dash_wake', 2, 2, 0, height=156, x=240)),
    'prowlers_claw': ('#c45ae0', 'jagged', fx('vfx_prowler_x_rend', 2, 2, 0, height=156)),
}


def save(im, path):
    im.save(path, lossless=True, method=6)


def cards():
    out = WEB + 'assets/covers/'
    os.makedirs(out, exist_ok=True)
    for iid, (color, hills, art) in CARDS.items():
        back, behind, front = scene(color, sum(map(ord, iid)), hills), Image.new('RGBA', (W, H)), Image.new('RGBA', (W, H))
        if art.__code__.co_argcount == 2:
            art(behind, front)
        else:
            art(behind)
            put(front, item(iid), CX, CY)
        flat = back.copy()
        flat.alpha_composite(behind)
        flat.alpha_composite(front)
        for layer, im in (('bg', back), ('fx', behind), ('hero', front), ('flat', flat)):
            # Layers are enlarged by the browser on the pixel grid; the flat card is shrunk in tiles.
            save(im.resize((W * ZOOM, H * ZOOM), 0) if layer == 'flat' else im, f'{out}{iid}-{layer}.webp')


def moves():
    for iid, layers in MOVES.items():
        for layer in ('fx', 'hero'):
            path = f'{WEB}assets/covers/{iid}-{layer}'
            if layer not in layers:
                Image.open(path + '.webp').save(path + '-move.webp', lossless=True, method=6)
                continue
            loop, cast = layers[layer]
            cast = cast()
            count = len(cast[0][0])
            frames = []
            for i in range(count):
                card = Image.new('RGBA', (W, H))
                for reel_frames, x, y, stands in cast:
                    put(card, reel_frames[i], x, y, stands)
                frames.append(card)
            frames[0].save(path + '-move.webp', save_all=True, append_images=frames[1:], duration=round(loop / count),
                           loop=0, lossless=True, method=6)


def share():
    """The picture a chat app shows for a link to the site: the three champions side by side."""
    w, h = 320, 168
    out = Image.new('RGBA', (w, h))
    for i, (iid, dx) in enumerate((('yorick_maiden', 156), ('darius_wolf_axe', 146), ('azir_sand_soldiers', 172))):
        card = Image.open(f'{WEB}assets/covers/{iid}-flat.webp').convert('RGBA').resize((W, H), 0)
        x = [0, 107, 214][i]
        out.paste(card.crop((dx, 6, dx + 106, 6 + h)), (x, 0))
        if i:
            out.paste((12, 10, 20, 255), (x - 2, 0, x, h))
    out.convert('RGB').resize((w * 4, h * 4), 0).save(WEB + 'assets/brand/share.png', optimize=True)


def home():
    out = WEB + 'assets/home/'
    os.makedirs(out, exist_ok=True)

    def strip(name, src, rows, pick, half=False):
        im = Image.open(MOD + src + '.png').convert('RGBA')
        h = im.height // rows
        fs = [im.crop((0, i * h, im.width, i * h + h)) for i in pick]
        if half:
            fs = [f.resize((f.width // 2, f.height // 2), 0) for f in fs]
        w, h = fs[0].size
        o = Image.new('RGBA', (w * len(fs), h))
        for i, f in enumerate(fs):
            o.paste(f, (i * w, 0))
        save(o, out + name + '.webp')

    strip('maiden', 'vfx_yorick_maiden', 40, range(8), True)
    strip('tree', 'vfx_yorick_tree', 8, [4])
    strip('gate', 'vfx_yorick_gate', 8, [4], True)
    strip('bull', 'vfx_thresh_bull', 4, range(4))
    strip('pillar', 'vfx_thresh_pillar', 3, range(3))
    strip('soldier', 'vfx_azir_soldier', 24, range(6))
    d = Image.new('RGBA', (300, 140))
    for name, x, y in (('wing_l', 82, 62), ('wing_r', 218, 62), ('outer', 150, 70), ('inner', 150, 70)):
        f = frame('vfx_azir_disc_' + name)
        d.alpha_composite(f, (x - f.width // 2, y - f.height // 2))
    save(d, out + 'disc.webp')


cards()
moves()
share()
home()
asol_layers()
