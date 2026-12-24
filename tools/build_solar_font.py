"""Draws "Solar Slab", the pixel slab face used on azir.html, and writes it as a TrueType file. No dependencies."""
import struct
import sys

G = {
 'A': "...##...|...##...|..####..|..####..|.##..##.|.##..##.|.######.|##....##|##....##|##....##",
 'B': "######..|##...##.|##...##.|##...##.|######..|##...##.|##....##|##....##|##....##|#######.",
 'C': "..#####.|.##...##|##....##|##......|##......|##......|##......|##....##|.##...##|..#####.",
 'D': "######..|##...##.|##....##|##....##|##....##|##....##|##....##|##....##|##...##.|######..",
 'E': "########|##....##|##......|##..#...|######..|##..#...|##......|##......|##....##|########",
 'F': "########|##....##|##......|##..#...|######..|##..#...|##......|##......|##......|####....",
 'G': "..#####.|.##...##|##....##|##......|##......|##..####|##....##|##....##|.##...##|..######",
 'H': "##....##|##....##|##....##|##....##|########|##....##|##....##|##....##|##....##|##....##",
 'I': "######|..##..|..##..|..##..|..##..|..##..|..##..|..##..|..##..|######",
 'J': "...#####|.....##.|.....##.|.....##.|.....##.|.....##.|##...##.|##...##.|##...##.|.#####..",
 'K': "##...###|##...##.|##..##..|##.##...|####....|####....|##.##...|##..##..|##...##.|##...###",
 'L': "####....|##......|##......|##......|##......|##......|##......|##....##|##....##|########",
 'M': "##......##|###....###|####..####|##.####.##|##..##..##|##..##..##|##......##|##......##|##......##|##......##",
 'N': "##....##|###...##|####..##|##.#..##|##.##.##|##.##.##|##..#.##|##..####|##...###|##....##",
 # The O is the sun: a ring with a dot, as the old scribes wrote it.
 'O': "...####...|.##....##.|.#......#.|##......##|##..##..##|##..##..##|##......##|.#......#.|.##....##.|...####...",
 'P': "#######.|##....##|##....##|##....##|##....##|#######.|##......|##......|##......|####....",
 'Q': "..####..|.##..##.|##....##|##....##|##....##|##....##|##.##.##|##..####|.##..##.|..####.#",
 'R': "#######.|##....##|##....##|##....##|##...##.|######..|##.##...|##..##..|##...##.|##...###",
 'S': ".######.|##....##|##....##|##......|.#####..|..#####.|......##|##....##|##....##|.######.",
 'T': "##########|##..##..##|....##....|....##....|....##....|....##....|....##....|....##....|....##....|..######..",
 'U': "##....##|##....##|##....##|##....##|##....##|##....##|##....##|##....##|.##..##.|..####..",
 'V': "##....##|##....##|##....##|##....##|.##..##.|.##..##.|.##..##.|..####..|...##...|...##...",
 'W': "##......##|##......##|##......##|##......##|##..##..##|##..##..##|##.####.##|####..####|###....###|##......##",
 'X': "##....##|##....##|.##..##.|..####..|...##...|...##...|..####..|.##..##.|##....##|##....##",
 'Y': "##....##|##....##|.##..##.|.##..##.|..####..|...##...|...##...|...##...|...##...|.######.",
 'Z': "########|##....##|......##|.....##.|....##..|...##...|..##....|.##.....|##....##|########",
 "'": "##|##|.#|#.|..|..|..|..|..|..",
 '.': "..|..|..|..|..|..|..|..|##|##",
 ',': "..|..|..|..|..|..|..|##|##|.#",
 '-': "......|......|......|......|######|######|......|......|......|......",
}
UNIT, SPACE = 64, 5
UPM = 16 * UNIT
BASE = 0


def glyph(rows):
    """One clockwise rectangle per run of pixels, runs merged downwards."""
    rows = rows.split('|')
    assert len(rows) == 10 and len({len(r) for r in rows}) == 1, rows
    live, rects = {}, []
    for y, row in enumerate(rows + ['.' * len(rows[0])]):
        runs, x = set(), 0
        while x < len(row):
            if row[x] == '#':
                end = x
                while end < len(row) and row[end] == '#':
                    end += 1
                runs.add((x, end))
                x = end
            x += 1
        for run in [r for r in live if r not in runs]:
            rects.append((run[0], run[1], live.pop(run), y))
        for run in runs:
            live.setdefault(run, y)
    points, ends = [], []
    for x0, x1, y0, y1 in rects:
        top, low = (10 - y0) * UNIT, (10 - y1) * UNIT
        points += [(x0 * UNIT, low), (x0 * UNIT, top), (x1 * UNIT, top), (x1 * UNIT, low)]
        ends.append(len(points) - 1)
    xs, ys = [p[0] for p in points], [p[1] for p in points]
    box = (min(xs), min(ys), max(xs), max(ys))
    data = struct.pack('>hhhhh', len(ends), *box) + struct.pack(f'>{len(ends)}H', *ends) + struct.pack('>H', 0)
    data += b'\x01' * len(points)
    for axis in (xs, ys):
        data += b''.join(struct.pack('>h', b - a) for a, b in zip([0] + axis, axis))
    return data + b'\0' * (-len(data) % 4), (len(rows[0]) + 1) * UNIT, box, len(points), len(ends)


def build(path):
    chars = sorted(G)
    made = [glyph(G['I'])] + [(b'', SPACE * UNIT, (0, 0, 0, 0), 0, 0)] + [glyph(G[c]) for c in chars]
    codes = {32: 1}
    for i, c in enumerate(chars):
        codes[ord(c)] = i + 2
        if c.isalpha():
            codes[ord(c.lower())] = i + 2
    codes[0x2019] = codes[ord("'")]
    order = sorted(codes)
    loca, glyf = [0], b''
    for g in made:
        glyf += g[0]
        loca.append(len(glyf))
    n = len(made)
    segs = [(c, c, codes[c] - c) for c in order] + [(0xffff, 0xffff, 1)]
    k = len(segs)
    log = k.bit_length() - 1
    sub = struct.pack('>HHHH', k * 2, 2 ** (log + 1), log, k * 2 - 2 ** (log + 1))
    sub += b''.join(struct.pack('>H', s[1]) for s in segs) + b'\0\0' + b''.join(struct.pack('>H', s[0]) for s in segs)
    sub += b''.join(struct.pack('>H', s[2] & 0xffff) for s in segs) + b'\0\0' * k
    cmap = struct.pack('>HHHHI', 0, 1, 3, 1, 12) + struct.pack('>HHH', 4, len(sub) + 6, 0) + sub
    names = {1: 'Solar Slab', 2: 'Regular', 3: 'Solar Slab 1', 4: 'Solar Slab', 5: 'Version 1.0', 6: 'SolarSlab'}
    text, rec = b'', b''
    for key, value in names.items():
        raw = value.encode('utf-16-be')
        rec += struct.pack('>HHHHHH', 3, 1, 0x409, key, len(raw), len(text))
        text += raw
    up, down = 11 * UNIT, 2 * UNIT
    wide = max(g[1] for g in made)
    tables = {
        b'OS/2': struct.pack('>HhHHH11h10s4I4sHHHhhhHHIIhhHHH', 4, 9 * UNIT, 400, 5, 0, 512, 512, 0, 128, 512, 512, 0, 384, 64, 320, 0,
                             b'\0' * 10, 1, 0, 0, 0, b'LOTR', 0x40, 32, 0x2019, up, -down, 0, up, down, 1, 0, 10 * UNIT, 10 * UNIT, 0, 32, 1),
        b'cmap': cmap,
        b'glyf': glyf,
        b'head': struct.pack('>IIIIHHqqhhhhHHhhh', 0x10000, 0x10000, 0, 0x5f0f3cf5, 3, UPM, 0, 0, 0, 0, 10 * UNIT, 10 * UNIT, 0, 8, 2, 1, 0),
        b'hhea': struct.pack('>IhhhHhhhhhhhhhhhH', 0x10000, up, -down, 0, wide, 0, 0, wide, 1, 0, 0, 0, 0, 0, 0, 0, n),
        b'hmtx': b''.join(struct.pack('>Hh', g[1], g[2][0]) for g in made),
        b'loca': struct.pack(f'>{n + 1}I', *loca),
        b'maxp': struct.pack('>IHHHHHHHHHHHHHH', 0x10000, n, max(g[3] for g in made), max(g[4] for g in made), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
        b'name': struct.pack('>HHH', 0, len(names), 6 + len(rec)) + rec + text,
        b'post': struct.pack('>IIhhIIIII', 0x30000, 0, -UNIT, UNIT, 0, 0, 0, 0, 0),
    }
    total = lambda b: sum(struct.unpack(f'>{len(b) // 4}I', b)) & 0xffffffff
    pad = lambda b: b + b'\0' * (-len(b) % 4)
    m = len(tables)
    log = m.bit_length() - 1
    head = struct.pack('>IHHHH', 0x10000, m, 16 * 2 ** log, log, m * 16 - 16 * 2 ** log)
    at, body = 12 + 16 * m, b''
    for tag, raw in tables.items():
        head += struct.pack('>4sIII', tag, total(pad(raw)), at + len(body), len(raw))
        body += pad(raw)
    font = bytearray(head + body)
    where = font.index(b'head') + 8
    spot = struct.unpack('>I', font[where:where + 4])[0] + 8
    font[spot:spot + 4] = struct.pack('>I', (0xB1B0AFBA - total(bytes(font))) & 0xffffffff)
    with open(path, 'wb') as out:
        out.write(font)
    print(path, len(font), 'bytes', n, 'glyphs')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'public/assets/fonts/solar-slab.ttf')
