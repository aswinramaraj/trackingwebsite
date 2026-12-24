"""The FleetIndia logo as polygons, read from public/brand/fleetindia.svg."""
import math
import re


def _arc(p0, r, large, sweep, p1, n=28):
    """Points on a circular SVG arc."""
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = (x1 - x0) / 2, (y1 - y0) / 2
    half = math.hypot(dx, dy)
    r = max(r, half)
    h = math.sqrt(r * r - half * half) / half * (1 if large != sweep else -1)
    cx, cy = (x0 + x1) / 2 - dy * h, (y0 + y1) / 2 + dx * h
    a0, a1 = math.atan2(y0 - cy, x0 - cx), math.atan2(y1 - cy, x1 - cx)
    if sweep and a1 < a0:
        a1 += math.tau
    if not sweep and a1 > a0:
        a1 -= math.tau
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / n), cy + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(1, n + 1)]


def _paths(d):
    out, cur, cmd, p = [], [], None, (0, 0)
    tok = re.findall(r"[MLHVCAZ]|-?\d*\.?\d+", d)
    i = 0
    take = lambda k: [float(t) for t in tok[i:i + k]]  # noqa: E731
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            i += 1
            if cmd == "Z":
                out.append(cur)
                cur = []
            continue
        if cmd in "ML":
            p = tuple(take(2)); i += 2; cur.append(p)
            cmd = "L"
        elif cmd == "H":
            p = (take(1)[0], p[1]); i += 1; cur.append(p)
        elif cmd == "V":
            p = (p[0], take(1)[0]); i += 1; cur.append(p)
        elif cmd == "C":
            a, b, c, e, x, y = take(6); i += 6
            for k in range(1, 15):
                t = k / 14; q = 1 - t
                cur.append((q**3 * p[0] + 3 * q * q * t * a + 3 * q * t * t * c + t**3 * x, q**3 * p[1] + 3 * q * q * t * b + 3 * q * t * t * e + t**3 * y))
            p = (x, y)
        elif cmd == "A":
            r, _, _, large, sweep, x, y = take(7); i += 7
            cur += _arc(p, r, int(large), int(sweep), (x, y))
            p = (x, y)
    return out


def logo(svg):
    """[(colour, [(x, y)])] with y up, in a 525 x 100 box."""
    s, out = open(svg).read(), []
    for g in re.finditer(r'<g fill="(#\w+)">(.*?)</g>', s):
        for d in re.findall(r' d="([^"]+)"', g[2]):
            out += [(g[1], [(-4 + x * 0.1, 104 - y * 0.1) for x, y in poly]) for poly in _paths(d)]
    w = re.search(r'translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)" d="([^"]+)"', s)
    tx, ty, k = map(float, w.groups()[:3])
    return out + [("word", [(tx + x * k, 100 - ty - y * k) for x, y in poly]) for poly in _paths(w[4])]
