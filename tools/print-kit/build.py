# ANUBIS print kit: hang tag, order card, sticker, box/bag print.
# Vector PDF in CMYK, text turned into outlines, 3 mm bleed, trim and bleed boxes set.
# Run: python build.py <folder with commissioner ttf> <anubis-eye.svg> <output folder> <folder with qr-tag.txt, qr-card.txt>
import re, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.qu2cuPen import Qu2CuPen
from fontTools.pens.recordingPen import RecordingPen
from reportlab.pdfgen import canvas

FONTS, EYE, OUT, QR = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4])
OUT.mkdir(parents=True, exist_ok=True)
MM = 72 / 25.4
BLEED = 3
RICH = (.60, .50, .50, 1)   # large black areas
BLACK = (0, 0, 0, 1)        # text and lines on paper
PAPER = (0, 0, 0, 0)
GREY = (0, 0, 0, .55)

fonts = {}
for w in (200, 400):
    fonts[w] = []
    for s in ("latin", "cyrillic"):
        f = TTFont(FONTS / f"{s}-{w}.ttf")
        fonts[w].append((f.getBestCmap(), f.getGlyphSet(), f["hmtx"], f["head"].unitsPerEm))

def glyphs(text, w):
    for ch in text:
        for cmap, gs, hmtx, upm in fonts[w]:
            if ord(ch) in cmap:
                n = cmap[ord(ch)]
                yield gs, n, hmtx[n][0] / upm, upm
                break
        else:
            raise SystemExit(f"no glyph for {ch!r}")

class Side:
    """One side of an item. Coordinates in mm from the top left of the trimmed piece."""
    def __init__(self, c, w, h, bg):
        self.c, self.w, self.h = c, w, h
        c.setPageSize(((w + 2 * BLEED) * MM, (h + 2 * BLEED) * MM))
        c.setTrimBox((BLEED * MM, BLEED * MM, (w + BLEED) * MM, (h + BLEED) * MM))
        c.setBleedBox((0, 0, (w + 2 * BLEED) * MM, (h + 2 * BLEED) * MM))
        if bg != PAPER:
            c.setFillColorCMYK(*bg)
            c.rect(0, 0, (w + 2 * BLEED) * MM, (h + 2 * BLEED) * MM, stroke=0, fill=1)

    def X(self, x): return (x + BLEED) * MM
    def Y(self, y): return (self.h - y + BLEED) * MM

    def width(self, t, size, w=400, track=0):
        return sum(a * size for *_, a, _ in glyphs(t, w)) + track * size * (len(t) - 1)

    def text(self, t, x, y, size, color, w=400, track=0, align="left"):
        """size in mm (em); y is the baseline; track in em."""
        x -= {"left": 0, "center": .5, "right": 1}[align] * self.width(t, size, w, track)
        self.c.setFillColorCMYK(*color)
        for gs, n, adv, upm in glyphs(t, w):
            rec = RecordingPen()
            gs[n].draw(DecomposingPen(gs, Qu2CuPen(rec, .5, all_cubic=True)))
            k = size / upm
            p = self.c.beginPath()
            for op, a in rec.value:
                q = [v for px, py in a for v in (self.X(x + px * k), self.Y(y - py * k))]
                if op == "moveTo": p.moveTo(*q)
                elif op == "lineTo": p.lineTo(*q)
                elif op == "curveTo": p.curveTo(*q)
                elif op == "closePath": p.close()
            self.c.drawPath(p, stroke=0, fill=1, fillMode=1)
            x += (adv + track) * size

    def eye(self, cx, cy, width, color):
        svg = EYE.read_text(encoding="utf8")
        vx, vy, vw, vh = map(float, re.search(r'viewBox="([^"]+)"', svg)[1].split())
        k = width / vw
        self.c.setFillColorCMYK(*color)
        p = self.c.beginPath()
        for op, nums in re.findall(r"([MLCZ])([^MLCZ]*)", re.search(r' d="([^"]+)"', svg)[1]):
            v = [float(n) for n in re.findall(r"-?[\d.]+", nums)]
            q = [f for i in range(0, len(v), 2) for f in (self.X(cx + (v[i] - vx - vw / 2) * k), self.Y(cy + (v[i + 1] - vy - vh / 2) * k))]
            step = {"M": 2, "L": 2, "C": 6, "Z": 0}[op]
            if op == "Z": p.close(); continue
            for i in range(0, len(q), step):
                {"M": p.moveTo, "L": p.lineTo, "C": p.curveTo}[op](*q[i:i + step])
        self.c.drawPath(p, stroke=0, fill=1, fillMode=0)

    def line(self, x1, y1, x2, y2, color, pt=.4):
        self.c.setStrokeColorCMYK(*color); self.c.setLineWidth(pt)
        self.c.line(self.X(x1), self.Y(y1), self.X(x2), self.Y(y2))

    def circle(self, cx, cy, r, color, pt=.4):
        self.c.setStrokeColorCMYK(*color); self.c.setLineWidth(pt)
        self.c.circle(self.X(cx), self.Y(cy), r * MM, stroke=1, fill=0)

    def qr(self, name, x, y, size, color):
        rows = (QR / f"qr-{name}.txt").read_text().split()
        m = size / len(rows)
        self.c.setFillColorCMYK(*color)
        p = self.c.beginPath()
        for j, row in enumerate(rows):
            for i, bit in enumerate(row):
                if bit == "1":
                    p.rect(self.X(x + i * m), self.Y(y + (j + 1) * m), m * MM, m * MM)
        self.c.drawPath(p, stroke=0, fill=1)

    def spiral(self, x, y, w, h, color, pt=.3, turns=8):
        """Golden rectangle cut into squares with the quarter arcs: the drawing from the site."""
        self.c.setStrokeColorCMYK(*color); self.c.setLineWidth(pt); self.c.setLineCap(0)
        # squares are taken from: top, right, bottom, left
        for i in range(turns):
            side = i % 4
            if side == 0:
                s = w; cx, cy, a = x, y + s, 0;  self.arc(cx, cy, s, a); y += s; h -= s; self.line(x, y, x + w, y, color, pt)
            elif side == 1:
                s = h; w -= s; cx, cy, a = x + w, y, 270; self.arc(cx, cy, s, a); self.line(x + w, y, x + w, y + h, color, pt)
            elif side == 2:
                s = w; h -= s; cx, cy, a = x + s, y + h, 180; self.arc(cx, cy, s, a); self.line(x, y + h, x + w, y + h, color, pt)
            else:
                s = h; cx, cy, a = x + s, y + s, 90; self.arc(cx, cy, s, a); x += s; w -= s; self.line(x, y, x, y + h, color, pt)

    def arc(self, cx, cy, r, start):
        self.c.arc(self.X(cx - r), self.Y(cy + r), self.X(cx + r), self.Y(cy - r), start, 90)

class DecomposingPen(DecomposingRecordingPen):
    """Flattens accents (é, ё) into plain outlines and passes them on."""
    def __init__(self, gs, out):
        super().__init__(gs); self.out = out
        for op in ("moveTo", "lineTo", "curveTo", "qCurveTo"):
            setattr(self, op, lambda *a, op=op: getattr(out, op)(*a))
        self.closePath = out.closePath; self.endPath = out.endPath

def doc(name, title):
    c = canvas.Canvas(str(OUT / name), pageCompression=1)
    c.setTitle(title); c.setAuthor("ANUBIS")
    return c

# ---------------------------------------------------------------- hang tag 50 x 90
W, H = 50, 90
c = doc("01-birka-50x90.pdf", "ANUBIS: hang tag 50 x 90 mm")
s = Side(c, W, H, RICH)
s.circle(W / 2, 8, 1.5, PAPER, .3)   # drill mark, disappears with a 4 mm hole
s.eye(W / 2, 41, 25, PAPER)
s.text("ANUBIS", W / 2, 80, 6.2, PAPER, 200, .1, "center")
c.showPage()
s = Side(c, W, H, PAPER)
s.circle(W / 2, 8, 1.5, BLACK, .3)
y = 21
for label in ("Модель", "Размер", "Состав", "Цена"):
    s.text(label, 5, y, 2.7, GREY)
    s.line(19, y + .6, 45, y + .6, BLACK, .3)
    y += 8.5
s.qr("tag", 5, 66, 19, BLACK)
s.text("Not made", 45, 77.4, 3, BLACK, 400, 0, "right")
s.text("for everyone", 45, 81.2, 3, BLACK, 400, 0, "right")
s.text("sibuna.net", 45, 85, 3, BLACK, 400, 0, "right")
c.showPage(); c.save()

# ---------------------------------------------------------------- order card 105 x 148 (A6)
W, H = 105, 148
c = doc("02-kartochka-A6.pdf", "ANUBIS: order card A6")
s = Side(c, W, H, RICH)
LINE = (0, 0, 0, .35)
gw = 67; gh = gw * 1.618034; gx = (W - gw) / 2; gy = 14
s.spiral(gx, gy, gw, gh, LINE, .5)
c.setStrokeColorCMYK(*LINE); c.setLineWidth(.5)
c.rect(s.X(gx), s.Y(gy + gh), gw * MM, gh * MM, stroke=1, fill=0)
s.eye(gx + gw * .44, gy + gw * .56, 34, PAPER)
size = gw / s.width("Смысл виден не сразу", 1, 200, -.03)
s.text("Смысл виден не сразу", gx - .06 * size, 134, size, PAPER, 200, -.03)
c.showPage()
s = Side(c, W, H, PAPER)
s.text("Эта вещь теперь ваша", 12, 24, 7.4, BLACK, 200, -.03)
y = 36
for t in ("Рассмотрите её внимательно: знаки на ней", "расставлены не случайно.", "",
          "Если не подошёл размер или что-то не так,", "напишите нам в Instagram. Отвечаем лично."):
    s.text(t, 12, y, 3.7, BLACK)
    y += 5.6 if t else 3
s.line(12, 74, 93, 74, BLACK, .3)
s.text("Для кого", 12, 81, 2.9, GREY)
s.line(12, 94, 93, 94, BLACK, .3)
s.text("Собрали и проверили", 12, 101, 2.9, GREY)
s.line(12, 109, 93, 109, BLACK, .3)
s.qr("card", 12, 116, 20, BLACK)
s.text("@sibunadotnet", 93, 130.4, 3.7, BLACK, 400, 0, "right")
s.text("sibuna.net", 93, 135.6, 3.7, BLACK, 400, 0, "right")
c.showPage(); c.save()

# ---------------------------------------------------------------- round sticker 50
c = doc("03-nakleika-50.pdf", "ANUBIS: sticker, 50 mm circle")
s = Side(c, 50, 50, RICH)
s.eye(25, 25, 27, PAPER)
c.showPage()
s = Side(c, 50, 50, PAPER)   # page 2: cutting line only
s.circle(25, 25, 25, (0, 1, 0, 0), .5)
c.showPage(); c.save()

# ---------------------------------------------------------------- one-colour print for a box or bag 200 x 120
for name, bg, ink, note in (("04-paket-belym-po-chernomu.pdf", RICH, PAPER, "white on black"), ("05-paket-chernym-po-svetlomu.pdf", PAPER, BLACK, "black on light")):
    c = doc(name, f"ANUBIS: bag or box print 200 x 120 mm, {note}")
    s = Side(c, 200, 120, bg)
    s.eye(100, 42, 52, ink)
    size = 120 / s.width("ANUBIS", 1, 200, .06)
    s.text("ANUBIS", 100, 106, size, ink, 200, .06, "center")
    c.showPage(); c.save()
print("ok", *sorted(p.name for p in OUT.glob("*.pdf")))
