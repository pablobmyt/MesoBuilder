import os
import math
from PIL import Image, ImageDraw

OUT_DIR = r"e:\Proyectos Programacion\MEso\MesoBuilder\data\sheets"
os.makedirs(OUT_DIR, exist_ok=True)

OUTLINE = (36, 22, 14, 255)  # #24160E

PALETTES = {
    "Aragon": {
        "top":      (220, 208, 186, 255),
        "top_hi":   (236, 226, 206, 255),
        "front":    (194, 178, 152, 255),
        "front_dk": (162, 146, 122, 255),
        "side":     (140, 124, 102, 255),
        "side_dk":  (110, 96, 78, 255),
        "mortar":   (92, 78, 62, 255),
        "plinth":   (126, 114, 98, 255),
        "trim":     (168, 92, 58, 255),    # ladrillo mudéjar terracota
        "accent":   (61, 138, 107, 255),   # cerámica verde mudéjar
        "arch_in":  (32, 22, 16, 255),
        "iron":     (68, 72, 80, 255),
        "wood":     (94, 61, 34, 255),
        "banner_bg":(242, 193, 46, 255),
        "banner_st":(200, 40, 36, 255),
        "roof":     (156, 77, 46, 255),
    },
    "Meso": {
        "top":      (226, 196, 132, 255),
        "top_hi":   (242, 214, 152, 255),
        "front":    (204, 168, 102, 255),
        "front_dk": (176, 138, 78, 255),
        "side":     (148, 112, 62, 255),
        "side_dk":  (118, 86, 46, 255),
        "mortar":   (104, 76, 40, 255),
        "plinth":   (138, 104, 58, 255),
        "trim":     (54, 108, 162, 255),   # esmalte azul tipo Ishtar
        "accent":   (218, 168, 52, 255),   # oro/ocre
        "arch_in":  (28, 18, 12, 255),
        "iron":     (88, 66, 44, 255),
        "wood":     (92, 56, 28, 255),
        "banner_bg":(54, 108, 162, 255),
        "banner_st":(218, 168, 52, 255),
        "roof":     (168, 128, 64, 255),
    }
}

def draw_ashlar(d, x0, y0, x1, y1, pal, face="front", brick_h=6, brick_w=10, seed=0):
    base = pal["front"] if face == "front" else pal["side"]
    dark = pal["front_dk"] if face == "front" else pal["side_dk"]
    hi = tuple(min(255, c + 16) for c in base[:3]) + (255,)
    d.rectangle([x0, y0, x1, y1], fill=base)
    row = 0
    y = y0
    while y <= y1:
        yh = min(y + brick_h - 1, y1)
        off = (brick_w // 2) if (row % 2 == 1) else 0
        x = x0 - off
        col = 0
        while x <= x1:
            bx0 = max(x0, x)
            bx1 = min(x1, x + brick_w - 1)
            if bx1 >= bx0:
                h = ((row * 37 + col * 19 + seed * 13 + (row ^ col) * 7) % 11)
                # Variación orgánica de tono entre sillares (como mampostería real)
                if h in (0, 1):
                    c = dark
                elif h == 2:
                    c = (max(0, base[0] - 12), max(0, base[1] - 11), max(0, base[2] - 9), 255)
                elif h == 3:
                    c = (min(255, base[0] + 9), min(255, base[1] + 8), min(255, base[2] + 5), 255)
                else:
                    c = base
                d.rectangle([bx0, y, bx1, yh], fill=c)
                # Bisel de luz superior/izquierda
                if yh > y and bx1 > bx0:
                    d.line([bx0, y, bx1 - 1, y], fill=hi)
                    d.point((bx0, y + 1), fill=hi)
                # Sombra sutil inferior y juntas de mortero
                if yh < y1:
                    d.line([bx0, yh, bx1, yh], fill=pal["mortar"])
                if bx1 < x1 and x + brick_w - 1 <= x1:
                    d.line([bx1, y, bx1, yh], fill=pal["mortar"])
                # Desgaste / musgo leve en la parte baja
                if (y1 - y) < 16 and h in (0, 4, 7):
                    d.rectangle([bx0 + 1, max(y, yh - 2), min(bx1 - 1, bx0 + 3), yh - 1], fill=(92, 108, 72, 255))
            x += brick_w
            col += 1
        y += brick_h
        row += 1

def draw_iso_quad(d, p0, p1, p2, p3, fill, outline=None):
    d.polygon([p0, p1, p2, p3], fill=fill, outline=outline)

def draw_iso_face_bricks(img, p0, p1, p2, p3, pal, dark=False, rows=5, cols=6):
    """Draw a clean bricked parallelogram face using scanlines."""
    d = ImageDraw.Draw(img)
    base = pal["side"] if dark else pal["front"]
    alt = pal["side_dk"] if dark else pal["front_dk"]
    d.polygon([p0, p1, p2, p3], fill=base)
    for r in range(rows):
        t0 = r / rows
        t1 = (r + 1) / rows
        off = 0.5 if (r % 2 == 1) else 0.0
        for c in range(cols + 1):
            u0 = max(0.0, (c - off) / cols)
            u1 = min(1.0, (c + 1 - off) / cols)
            if u1 <= u0:
                continue
            def lerp2(a, b, t):
                return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            top0 = lerp2(p0, p1, u0)
            top1 = lerp2(p0, p1, u1)
            bot0 = lerp2(p3, p2, u0)
            bot1 = lerp2(p3, p2, u1)
            q0 = lerp2(top0, bot0, t0)
            q1 = lerp2(top1, bot1, t0)
            q2 = lerp2(top1, bot1, t1)
            q3 = lerp2(top0, bot0, t1)
            col_fill = alt if ((r * 7 + c * 3) % 5 == 0) else base
            d.polygon([q0, q1, q2, q3], fill=col_fill)
            d.line([q3, q2], fill=pal["mortar"], width=1)
            d.line([q1, q2], fill=pal["mortar"], width=1)

def draw_merlons_h(d, x0, x1, y_top, h, w_m, gap, pal):
    x = x0
    while x < x1 - 1:
        mx1 = min(x1, x + w_m - 1)
        d.rectangle([x, y_top, mx1, y_top + h], fill=OUTLINE)
        d.rectangle([x + 1, y_top + 1, mx1 - 1, y_top + h - 1], fill=pal["front"])
        d.rectangle([x + 1, y_top + 1, mx1 - 1, y_top + 3], fill=pal["top_hi"])
        # Sombra lateral derecha de cada almena
        d.line([mx1 - 1, y_top + 2, mx1 - 1, y_top + h - 1], fill=pal["side"])
        d.line([x + 1, y_top + h - 1, mx1 - 1, y_top + h - 1], fill=pal["mortar"])
        x += w_m + gap

def draw_wall_h_ortho(pal):
    img = Image.new("RGBA", (64, 96), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Full horizontal seam: x=0..63, muralla alta con sillares nítidos
    d.rectangle([0, 14, 63, 94], fill=OUTLINE)
    # Adarve (walkway top) with sunlit coping stones
    d.rectangle([0, 15, 63, 25], fill=pal["top"])
    d.rectangle([0, 15, 63, 18], fill=pal["top_hi"])
    for cx in range(0, 64, 16):
        d.line([cx, 15, cx, 25], fill=pal["mortar"])
    # Decorative frieze band (cerámica mudéjar con sombra inferior)
    d.rectangle([0, 26, 63, 30], fill=pal["trim"])
    d.line([0, 30, 63, 30], fill=OUTLINE)
    for fx in range(2, 62, 8):
        d.rectangle([fx, 27, fx + 2, 29], fill=pal["accent"])
        d.point((fx + 4, 28), fill=pal["top_hi"])
    # Tall main ashlar front wall (60px tall = 10 courses)
    draw_ashlar(d, 0, 31, 63, 86, pal, "front", 6, 10, seed=1)
    # Occasional narrow arrow slit in center of curtain wall
    d.rectangle([30, 46, 33, 62], fill=OUTLINE)
    d.rectangle([31, 47, 32, 61], fill=pal["arch_in"])
    # Stone plinth with weathered vertical joints & ground AO
    d.rectangle([0, 87, 63, 93], fill=pal["plinth"])
    d.rectangle([0, 91, 63, 93], fill=pal["side_dk"])
    for px in range(4, 64, 12):
        d.line([px, 87, px, 93], fill=pal["mortar"])
    d.line([0, 86, 63, 86], fill=OUTLINE)
    # Front crenellations (merlons)
    draw_merlons_h(d, 2, 62, 4, 12, 10, 6, pal)
    return img

def draw_wall_v_ortho(pal):
    img = Image.new("RGBA", (48, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Full vertical seam: y=0..63
    d.rectangle([10, 0, 38, 63], fill=OUTLINE)
    # Top stone walkway running N-S
    d.rectangle([12, 0, 28, 63], fill=pal["top"])
    d.rectangle([12, 0, 16, 63], fill=pal["top_hi"])
    # Right shaded wall face
    draw_ashlar(d, 29, 0, 36, 63, pal, "side", 8, 8, seed=2)
    # Vertical crenellation blocks along both parapets
    for my in range(2, 62, 16):
        d.rectangle([10, my, 15, min(63, my + 9)], fill=OUTLINE)
        d.rectangle([11, my + 1, 14, min(62, my + 8)], fill=pal["top_hi"])
        d.rectangle([25, my, 31, min(63, my + 9)], fill=OUTLINE)
        d.rectangle([26, my + 1, 30, min(62, my + 8)], fill=pal["front"])
    # Trim line
    d.line([28, 0, 28, 63], fill=pal["trim"], width=2)
    return img

def draw_wall_iso(pal, direction="h"):
    """True 2:1 tall solid 3D isometric wall segment (direction 'h' = NW-SE, 'v' = NE-SW)."""
    img = Image.new("RGBA", (96, 88), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if direction == "h":
        top0, top1, top2, top3 = (12, 18), (72, 48), (84, 42), (24, 12)
        f0, f1, f2, f3 = top0, top1, (72, 86), (12, 56)
        r0, r1, r2, r3 = top1, top2, (84, 80), (72, 86)
        draw_iso_face_bricks(img, f0, f1, f2, f3, pal, dark=False, rows=6, cols=6)
        d.polygon([r0, r1, r2, r3], fill=pal["side"], outline=OUTLINE)
        d.polygon([top0, top1, top2, top3], fill=pal["top"], outline=OUTLINE)
        d.line([f0, f3, f2, f1], fill=OUTLINE, width=1)
        for i in range(4):
            t = (i + 0.1) / 4
            t2 = (i + 0.65) / 4
            mx0 = top0[0] + (top1[0] - top0[0]) * t
            my0 = top0[1] + (top1[1] - top0[1]) * t
            mx1 = top0[0] + (top1[0] - top0[0]) * t2
            my1 = top0[1] + (top1[1] - top0[1]) * t2
            d.polygon([(mx0, my0 - 8), (mx1, my1 - 8), (mx1, my1 + 1), (mx0, my0 + 1)], fill=pal["top_hi"], outline=OUTLINE)
    else:
        top0, top1, top2, top3 = (84, 18), (24, 48), (12, 42), (72, 12)
        f0, f1, f2, f3 = top1, top0, (84, 56), (24, 86)
        l0, l1, l2, l3 = top2, top1, (24, 86), (12, 80)
        draw_iso_face_bricks(img, f0, f1, f2, f3, pal, dark=True, rows=6, cols=6)
        d.polygon([l0, l1, l2, l3], fill=pal["front"], outline=OUTLINE)
        d.polygon([top0, top1, top2, top3], fill=pal["top"], outline=OUTLINE)
        d.line([f0, f3, f2, f1], fill=OUTLINE, width=1)
        for i in range(4):
            t = (i + 0.1) / 4
            t2 = (i + 0.65) / 4
            mx0 = top1[0] + (top0[0] - top1[0]) * t
            my0 = top1[1] + (top0[1] - top1[1]) * t
            mx1 = top1[0] + (top0[0] - top1[0]) * t2
            my1 = top1[1] + (top0[1] - top1[1]) * t2
            d.polygon([(mx0, my0 - 8), (mx1, my1 - 8), (mx1, my1 + 1), (mx0, my0 + 1)], fill=pal["front"], outline=OUTLINE)
    return img

def draw_banner(d, x, y, pal):
    d.rectangle([x, y, x + 2, y + 22], fill=OUTLINE)
    d.rectangle([x + 2, y + 1, x + 17, y + 11], fill=OUTLINE)
    d.rectangle([x + 3, y + 2, x + 16, y + 10], fill=pal["banner_bg"])
    d.rectangle([x + 3, y + 3, x + 16, y + 4], fill=pal["banner_st"])
    d.rectangle([x + 3, y + 7, x + 16, y + 8], fill=pal["banner_st"])

def draw_tower_ortho(pal):
    img = Image.new("RGBA", (96, 112), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Shadow
    d.ellipse([8, 96, 88, 110], fill=(24, 18, 12, 60))
    # Main body
    d.rectangle([14, 30, 82, 102], fill=OUTLINE)
    draw_ashlar(d, 16, 36, 80, 94, pal, "front", 7, 12, seed=3)
    # Side shaded strips
    draw_ashlar(d, 16, 36, 25, 94, pal, "side", 7, 8, seed=4)
    draw_ashlar(d, 71, 36, 80, 94, pal, "side", 7, 8, seed=5)
    # Plinth
    d.rectangle([14, 94, 82, 101], fill=pal["plinth"])
    d.line([14, 94, 82, 94], fill=OUTLINE)
    # Decorative trim band
    d.rectangle([15, 42, 81, 46], fill=pal["trim"])
    for fx in range(18, 78, 8):
        d.rectangle([fx, 43, fx + 3, 45], fill=pal["accent"])
    # Parapet overhang / machicolations
    d.rectangle([10, 26, 86, 37], fill=OUTLINE)
    d.rectangle([12, 28, 84, 35], fill=pal["top"])
    for mx in range(14, 82, 10):
        d.rectangle([mx, 36, mx + 4, 39], fill=pal["mortar"])
    # Merlons
    draw_merlons_h(d, 10, 86, 16, 11, 10, 5, pal)
    # Twin arrow slits
    for ax in (36, 56):
        d.rectangle([ax, 54, ax + 4, 72], fill=OUTLINE)
        d.rectangle([ax - 2, 60, ax + 6, 63], fill=OUTLINE)
        d.rectangle([ax + 1, 55, ax + 3, 71], fill=pal["arch_in"])
    # Small timber door at base
    d.pieslice([40, 79, 56, 95], 180, 360, fill=OUTLINE)
    d.rectangle([40, 87, 56, 101], fill=OUTLINE)
    d.pieslice([42, 81, 54, 93], 180, 360, fill=pal["wood"])
    d.rectangle([42, 87, 54, 100], fill=pal["wood"])
    # Banner
    draw_banner(d, 47, 2, pal)
    return img

def draw_tower_iso(pal):
    img = Image.new("RGBA", (112, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([12, 100, 100, 122], fill=(24, 18, 12, 60))
    # Diamond top at y=36..62
    top = [(56, 26), (92, 44), (56, 62), (20, 44)]
    left_f = [(20, 44), (56, 62), (56, 114), (20, 96)]
    right_f = [(56, 62), (92, 44), (92, 96), (56, 114)]
    draw_iso_face_bricks(img, left_f[0], left_f[1], left_f[2], left_f[3], pal, dark=False, rows=7, cols=4)
    draw_iso_face_bricks(img, right_f[0], right_f[1], right_f[2], right_f[3], pal, dark=True, rows=7, cols=4)
    d.polygon(top, fill=pal["top"], outline=OUTLINE)
    d.line([left_f[0], left_f[3], left_f[2], left_f[1]], fill=OUTLINE, width=2)
    d.line([right_f[0], right_f[3], right_f[2], right_f[1]], fill=OUTLINE, width=2)
    # Trim bands
    d.line([(20, 52), (56, 70), (92, 52)], fill=pal["trim"], width=3)
    # Arrow slits
    d.rectangle([36, 70, 39, 86], fill=pal["arch_in"])
    d.rectangle([72, 70, 75, 86], fill=pal["arch_in"])
    # Merlons seated directly on the diamond rim
    for p in ((26, 44), (40, 51), (56, 59), (72, 51), (86, 44), (40, 31), (56, 24), (72, 31)):
        d.rectangle([p[0] - 4, p[1] - 6, p[0] + 4, p[1] + 2], fill=OUTLINE)
        d.rectangle([p[0] - 3, p[1] - 5, p[0] + 3, p[1] + 1], fill=pal["top_hi"])
    # Banner pole firmly anchored to the roof center
    d.rectangle([55, 16, 57, 46], fill=OUTLINE)
    draw_banner(d, 55, 14, pal)
    return img

def draw_arch_h_ortho(pal):
    """2x1 Horizontal city gate arch with twin piers, portcullis, and braziers."""
    img = Image.new("RGBA", (128, 88), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Bridge connecting piers
    d.rectangle([0, 22, 127, 84], fill=OUTLINE)
    draw_ashlar(d, 2, 24, 125, 78, pal, "front", 7, 12, seed=6)
    # Top walkway
    d.rectangle([0, 18, 127, 28], fill=OUTLINE)
    d.rectangle([2, 20, 125, 26], fill=pal["top"])
    # Decorative frieze
    d.rectangle([2, 30, 125, 34], fill=pal["trim"])
    for fx in range(6, 122, 8):
        d.rectangle([fx, 31, fx + 3, 33], fill=pal["accent"])
    # Merlons
    draw_merlons_h(d, 2, 125, 10, 10, 10, 6, pal)
    # Left & right flanking piers
    for px0, px1 in ((0, 32), (96, 127)):
        d.rectangle([px0, 12, px1, 85], fill=OUTLINE)
        draw_ashlar(d, px0 + 2, 18, px1 - 2, 79, pal, "side", 7, 10, seed=7)
        d.rectangle([px0 + 2, 79, px1 - 2, 84], fill=pal["plinth"])
        draw_merlons_h(d, px0 + 1, px1 - 1, 4, 9, 8, 4, pal)
        # Arrow slit on pier
        ax = (px0 + px1) // 2
        d.rectangle([ax - 2, 38, ax + 2, 56], fill=pal["arch_in"])
    # Arched gate opening
    d.pieslice([40, 36, 88, 84], 180, 360, fill=OUTLINE)
    d.rectangle([40, 60, 88, 85], fill=OUTLINE)
    d.pieslice([44, 40, 84, 80], 180, 360, fill=pal["arch_in"])
    d.rectangle([44, 60, 84, 85], fill=pal["arch_in"])
    # Raised iron portcullis grille at top of arch
    for gx in range(48, 82, 6):
        d.rectangle([gx, 42, gx + 2, 62], fill=pal["iron"])
    for gy in (48, 55):
        d.rectangle([44, gy, 84, gy + 2], fill=pal["iron"])
    # Torch sconces flanking the arch
    for tx in (34, 91):
        d.rectangle([tx, 52, tx + 3, 59], fill=pal["iron"])
        d.rectangle([tx, 47, tx + 3, 52], fill=(255, 168, 48, 255))
        d.rectangle([tx + 1, 45, tx + 2, 49], fill=(255, 232, 120, 255))
    return img

def draw_arch_h_iso(pal):
    img = Image.new("RGBA", (144, 104), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    top = [(14, 34), (104, 78), (126, 67), (36, 23)]
    front = [(14, 34), (104, 78), (104, 98), (14, 54)]
    side = [(104, 78), (126, 67), (126, 87), (104, 98)]
    draw_iso_face_bricks(img, front[0], front[1], front[2], front[3], pal, dark=False, rows=4, cols=8)
    d.polygon(side, fill=pal["side"], outline=OUTLINE)
    d.polygon(top, fill=pal["top"], outline=OUTLINE)
    d.line([front[0], front[3], front[2], front[1]], fill=OUTLINE, width=2)
    # Dark arched gate opening in middle of front face
    d.polygon([(46, 54), (72, 67), (72, 84), (46, 71)], fill=pal["arch_in"], outline=OUTLINE)
    for gx in range(50, 70, 5):
        dy = int((gx - 46) * 0.5)
        d.line([gx, 56 + dy, gx, 66 + dy], fill=pal["iron"], width=2)
    # Merlons
    for i in range(6):
        t = (i + 0.1) / 6
        mx = int(top[0][0] + (top[1][0] - top[0][0]) * t)
        my = int(top[0][1] + (top[1][1] - top[0][1]) * t)
        d.rectangle([mx - 4, my - 7, mx + 5, my + 2], fill=OUTLINE)
        d.rectangle([mx - 3, my - 6, mx + 4, my + 1], fill=pal["top_hi"])
    # Banner pole firmly anchored to the gatehouse roof
    d.rectangle([64, 24, 66, 48], fill=OUTLINE)
    draw_banner(d, 64, 22, pal)
    return img

def draw_arch_v_ortho(pal):
    """1x2 Vertical city gate arch connecting to wall_segment_v."""
    img = Image.new("RGBA", (64, 112), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([10, 0, 54, 111], fill=OUTLINE)
    draw_ashlar(d, 12, 6, 52, 105, pal, "side", 8, 10, seed=8)
    d.rectangle([12, 0, 34, 111], fill=pal["top"])
    # Arched passage cutting E-W across the wall
    d.pieslice([14, 34, 52, 74], 180, 360, fill=OUTLINE)
    d.rectangle([14, 54, 52, 82], fill=OUTLINE)
    d.pieslice([18, 38, 48, 70], 180, 360, fill=pal["arch_in"])
    d.rectangle([18, 54, 48, 82], fill=pal["arch_in"])
    # Raised portcullis bars
    for gx in range(22, 46, 6):
        d.rectangle([gx, 40, gx + 2, 58], fill=pal["iron"])
    # Pier caps
    for py0 in (4, 86):
        d.rectangle([8, py0, 56, py0 + 18], fill=OUTLINE)
        d.rectangle([10, py0 + 2, 54, py0 + 16], fill=pal["top_hi"])
    draw_banner(d, 31, 0, pal)
    return img

def draw_arch_v_iso(pal):
    img = Image.new("RGBA", (112, 128), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    top = [(94, 24), (24, 59), (12, 53), (82, 18)]
    front = [(24, 59), (94, 24), (94, 86), (24, 121)]
    side = [(12, 53), (24, 59), (24, 121), (12, 115)]
    draw_iso_face_bricks(img, front[0], front[1], front[2], front[3], pal, dark=True, rows=6, cols=6)
    d.polygon(side, fill=pal["front"], outline=OUTLINE)
    d.polygon(top, fill=pal["top"], outline=OUTLINE)
    d.line([front[0], front[3], front[2], front[1]], fill=OUTLINE, width=2)
    # Dark arched gate opening
    d.polygon([(46, 72), (72, 59), (72, 92), (46, 105)], fill=pal["arch_in"], outline=OUTLINE)
    for gx in range(50, 70, 5):
        dy = int((gx - 46) * 0.5)
        d.line([gx, 72 - dy, gx, 84 - dy], fill=pal["iron"], width=2)
    d.rectangle([58, 12, 60, 38], fill=OUTLINE)
    draw_banner(d, 58, 10, pal)
    return img

def main():
    for prefix, pal in PALETTES.items():
        outputs = [
            (f"{prefix}_muralla_h.png", draw_wall_h_ortho(pal)),
            (f"{prefix}_muralla_h_iso.png", draw_wall_iso(pal, "h")),
            (f"{prefix}_muralla_v.png", draw_wall_v_ortho(pal)),
            (f"{prefix}_muralla_v_iso.png", draw_wall_iso(pal, "v")),
            (f"{prefix}_torre_muralla.png", draw_tower_ortho(pal)),
            (f"{prefix}_torre_muralla_iso.png", draw_tower_iso(pal)),
            (f"{prefix}_arco_h.png", draw_arch_h_ortho(pal)),
            (f"{prefix}_arco_h_iso.png", draw_arch_h_iso(pal)),
            (f"{prefix}_arco_v.png", draw_arch_v_ortho(pal)),
            (f"{prefix}_arco_v_iso.png", draw_arch_v_iso(pal)),
        ]
        for fname, im in outputs:
            path = os.path.join(OUT_DIR, fname)
            im.save(path, "PNG", optimize=True)
            print(f"OK: {fname} ({im.size[0]}x{im.size[1]}, {os.path.getsize(path)//1024} KB)")

if __name__ == "__main__":
    main()
