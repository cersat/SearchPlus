# иконки Search+: лупа. Рисуем в 8 раз крупнее и уменьшаем — так края гладкие
import sys, os
from PIL import Image, ImageDraw

SS = 8

def magnifier(d, size, color, cx, cy, scale, width):
	# кольцо лупы и ручка под 45 градусов
	r = scale * 0.30
	ox, oy = cx - scale * 0.08, cy - scale * 0.08
	w = width
	d.ellipse([ox - r, oy - r, ox + r, oy + r], outline=color, width=int(w))
	import math
	a = math.radians(45)
	x1, y1 = ox + (r - w * 0.3) * math.cos(a), oy + (r - w * 0.3) * math.sin(a)
	x2, y2 = ox + (r + scale * 0.30) * math.cos(a), oy + (r + scale * 0.30) * math.sin(a)
	d.line([x1, y1, x2, y2], fill=color, width=int(w * 1.15))
	cap = w * 0.575
	d.ellipse([x2 - cap, y2 - cap, x2 + cap, y2 + cap], fill=color)

def app_icon(px, margin):
	S = px * SS
	im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
	d = ImageDraw.Draw(im)
	m = margin * SS
	d.ellipse([m, m, S - m - 1, S - m - 1], fill=(255, 255, 255, 255))
	magnifier(d, S, (0, 0, 0, 255), S / 2, S / 2, S * 0.8, S * 0.075)
	return im.resize((px, px), Image.LANCZOS)

def glyph(px, color, kind):
	S = px * SS
	im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
	d = ImageDraw.Draw(im)
	if kind == 'search':
		magnifier(d, S, color, S * 0.53, S * 0.53, S * 1.0, S * 0.12)
	else:
		# микрофон: капсула, дуга-держатель, ножка и основание
		w = S * 0.11
		cw, ch = S * 0.34, S * 0.52
		x0, y0 = (S - cw) / 2, S * 0.06
		d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=cw / 2, fill=color)
		ar = S * 0.30
		cy = y0 + ch * 0.55
		d.arc([S / 2 - ar, cy - ar, S / 2 + ar, cy + ar], 0, 180, fill=color, width=int(w * 0.8))
		d.line([S / 2, cy + ar, S / 2, S * 0.92], fill=color, width=int(w * 0.8))
		d.rounded_rectangle([S * 0.30, S * 0.88, S * 0.70, S * 0.96], radius=w * 0.4, fill=color)
	return im.resize((px, px), Image.LANCZOS)

root = sys.argv[1]
# размеры по устройствам: значок в поле поиска, большая лупа на круге (кнопка 150), микрофон (кнопка ~ 76)
SIZES = {
	'gts4mini': {'search': 29, 'mic': 34},
	'bip6': {'search': 34, 'mic': 40},
	'active2': {'search': 36, 'mic': 38, 'big': 75},
}
for t, s in SIZES.items():
	p = os.path.join(root, 'assets', t)
	os.makedirs(p, exist_ok=True)
	app_icon(248, 4).save(os.path.join(p, 'icon.png'))
	glyph(s['search'], (255, 255, 255, 255), 'search').save(os.path.join(p, 'i_search.png'))
	glyph(s['mic'], (255, 255, 255, 255), 'mic').save(os.path.join(p, 'i_mic.png'))
	if 'big' in s:
		glyph(s['big'], (0, 0, 0, 255), 'search').save(os.path.join(p, 'i_search_big.png'))
# значок для магазина: 240x240, круг на прозрачном фоне
app_icon(240, 0).save(sys.argv[2])
