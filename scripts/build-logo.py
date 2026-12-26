"""Draws the En Vaahan logo files. Needs fontTools:  python3 scripts/build-logo.py

The pin is redrawn as curves from assets-src/brand/pin-original.png, on a transparent background.
The letters are DM Sans outlines (SIL Open Font License), so the SVG needs no font.
Also writes the flat art that wraps the 3D pin (assets-src/blender/build_logo.py): colour, and height for the relief.
"""
import os
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONTS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(SITE, "../tracker-app/web/public/fonts")
HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox='
BOX = "60 72 1396 1816"  # the pin, in the units it was traced in

EDGE = "M760 1882L330 1287C205 1115 68 965 68 735C68 372 378 80 757 80C1138 80 1448 375 1448 750C1448 962 1330 1112 1200 1277Z"
TAIL = "C880 1520 800 1640 750 1720 750 1870L760 1900H40"
# every stripe covers all that lies below its upper edge; later ones are painted over earlier ones
BANDS = [
    ("cream", "M-60 0H1600V1900H-60Z", (1300, 300, 560, 440), [(0, "#fffdd0"), (.5, "#fdfb84"), (1, "#fdfd20")]),
    ("yellow", "M-60 60H600C440 150 415 240 418 310C425 400 500 442 600 440C740 437 850 383 980 383C1180 383 1424 530 1450 790L1600 900V1900H-60Z", (300, 300, 1400, 640), [(0, "#fbe000"), (.22, "#fbd000"), (.6, "#fdf200"), (1, "#fde500")]),
    ("amber", "M-60 -60H520L350 200C275 285 262 360 265 410C280 540 390 612 530 610C680 605 850 527 1000 527C1200 527 1390 690 1400 880C1403 960 1375 1040 1320 1120L1400 1200V1900H-60Z", (180, 380, 1380, 940), [(0, "#f27a00"), (.3, "#ff9c00"), (.68, "#fdd000"), (1, "#fba400")]),
    ("orange", "M-60 60H260L150 400C128 510 140 600 200 670C260 745 350 775 440 775C620 770 760 680 930 680C1130 680 1285 850 1285 1040C1285 1100 1280 1130 1262 1200L1340 1300V1900H-60Z", (90, 860, 1290, 1080), [(0, "#a83800"), (.2, "#8f2c00"), (.5, "#cb5c00"), (.78, "#ff9200"), (1, "#f47600")]),
    ("brown", "M-60 960H480C600 920 740 820 890 820C1060 820 1170 970 1170 1130C1170 1240 1140 1310 1085 1425L1160 1500V1900H-60Z", (800, 830, 880, 1800), [(0, "#5a1a00"), (.22, "#823400"), (.5, "#c96400"), (.78, "#fa9600"), (1, "#ffbe00")]),
    ("cream", "M-60 480L72 780C120 890 240 967 400 967C560 965 640 902 800 902C950 902 1057 1010 1057 1130C1057 1290 960 1400 " + TAIL[1:] + "V1900H-60Z", (300, 1130, 1040, 1000), [(0, "#fbfb00"), (.55, "#fdfd4c"), (1, "#fdfc8e")]),
    ("amber", "M-60 830L170 1060C240 1130 320 1157 400 1157C550 1155 650 1073 790 1073C920 1073 1003 1160 1003 1250C1003 1290 995 1325 975 1370L960 1400" + TAIL + "V1900H-60Z", (220, 1200, 980, 1200), [(0, "#f08010"), (.45, "#fba600"), (1, "#fdd000")]),
    ("brown", "M40 1000L310 1270C350 1298 400 1304 440 1304C570 1300 640 1226 760 1226C850 1226 905 1290 905 1370C900 1460 850 1530 800 1620C765 1690 745 1740 750 1870L760 1900H-60Z", (400, 1290, 860, 1600), [(0, "#661800"), (.45, "#a84600"), (1, "#ff9800")]),
]
SHADE = ('<radialGradient id="s" gradientUnits="userSpaceOnUse" cx="700" cy="560" r="900"><stop offset=".62" stop-color="#7a2a00" stop-opacity="0"/><stop offset="1" stop-color="#7a2a00" stop-opacity=".18"/></radialGradient>')


def art(clip, shade):
    defs = "".join(f'<linearGradient id="g{i}" gradientUnits="userSpaceOnUse" x1="{a}" y1="{b}" x2="{c}" y2="{d}">' + "".join(f'<stop offset="{o}" stop-color="{k}"/>' for o, k in stops) + "</linearGradient>"
                   for i, (_, _, (a, b, c, d), stops) in enumerate(BANDS))
    body = "".join(f'<path fill="url(#g{i})" d="{d}"/>' for i, (_, d, _, _) in enumerate(BANDS)) + ('<path fill="url(#s)" d="M0 0H1520V1920H0Z"/>' if shade else "")
    return f'<defs>{defs}{SHADE if shade else ""}' + (f'<clipPath id="c"><path d="{EDGE}"/></clipPath></defs><g clip-path="url(#c)">{body}</g>' if clip else f"</defs>{body}")


def text(words):
    pen, x = SVGPathPen(None, ntos=lambda v: str(round(v))), 0
    for s, name, track in words:
        font = TTFont(os.path.join(FONTS, name))
        glyphs, cmap, k = font.getGlyphSet(), font.getBestCmap(), 1000 / font["head"].unitsPerEm
        for ch in s:
            glyphs[cmap[ord(ch)]].draw(TransformPen(pen, (k, 0, 0, -k, x, 700)))
            x += font["hmtx"][cmap[ord(ch)]][0] * k + track
    return pen.getCommands(), x


word, wide = text([("En ", "DMSans_400Regular.ttf", -18), ("Vaahan", "DMSans_700Bold.ttf", -28)])
K = 0.066
LEFT = 92  # where the name starts beside a pin 100 high
W = round(LEFT + 4 + wide * K)
PIN = f'<g transform="translate(0 0) scale({100 / 1816:.5f}) translate(-60 -72)">{art(True, True)}</g>'
name = lambda fill, x: f'<path fill="{fill}" transform="translate({x} 27) scale({K})" d="{word}"/>'  # noqa: E731
files = {
    "public/brand/envaahan.svg": f'{HEAD}"0 0 {W} 100">{PIN}{name("#fff", LEFT)}</svg>',
    "public/brand/envaahan-name.svg": f'{HEAD}"0 0 {W - LEFT} 100">{name("#fff", 0)}</svg>',
    "public/brand/envaahan-mark.svg": f'{HEAD}"{BOX}">{art(True, True)}</svg>',
    "src/app/icon.svg": f'{HEAD}"-300 -80 2120 2120"><rect x="-300" y="-80" width="2120" height="2120" rx="440" fill="#0f0f10"/>{art(True, True)}</svg>',
    "assets-src/brand/envaahan-dark.svg": f'{HEAD}"0 0 {W} 100">{PIN}{name("#17181a", LEFT)}</svg>',
    "assets-src/brand/pin-colour.svg": f'{HEAD}"{BOX}">{art(False, False)}</svg>',
    "assets-src/brand/pin-height.svg": f'{HEAD}"{BOX}"><defs><filter id="b"><feGaussianBlur stdDeviation="9"/></filter></defs><g filter="url(#b)">'
        + "".join(f'<path fill="{f"#{v:02x}{v:02x}{v:02x}"}" d="{d}"/>' for (_, d, _, _), v in zip(BANDS, (215, 185, 155, 125, 60, 185, 145, 95))) + "</g></svg>",
}
for path, svg in files.items():
    with open(os.path.join(SITE, path), "w") as fh:
        fh.write(svg + "\n")
print("logo width", W)
