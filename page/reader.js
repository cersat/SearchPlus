// текст страницы: заголовок, абзацы, подзаголовки и списки; длинные страницы догружаются кнопкой «Ещё»
import { ZUI, hideStatusBar } from '../utils/zos'
import { W, H, ROUND, C, fs, L, Layer, rect, label, para, pill, textHeight } from '../utils/ui'
import { t } from '../utils/i18n'
import { errorText } from '../utils/errors'
import { gd } from '../utils/nav'
import { ask } from '../utils/phone'

Page({
	onInit() {
		this.alive = true
	},

	build() {
		hideStatusBar()
		this.layer = new Layer()
		this.tail = new Layer()
		const doc = gd().read
		if (!doc) return
		const center = ROUND ? ZUI.align.CENTER_H : ZUI.align.LEFT
		// сайт и заголовок; на круге сверху узко, поэтому сайт в середине
		const sy = ROUND ? 44 : Math.round(H * 0.025)
		const sw = ROUND ? 220 : L.w
		label(this.layer, { x: (W - sw) / 2, y: sy, w: sw, h: fs(26), text: doc.site || '', size: fs(18), color: C.dim, align: ZUI.align.CENTER_H, style: ZUI.text_style.ELLIPSIS })
		this.y = ROUND ? 84 : sy + fs(26) + 6
		this.titleY = this.y
		this.title = null
		this.setTitle(doc.title, center)
		this.part = -1
		this.parts = 0
		this.load(0)
	},

	onDestroy() {
		this.alive = false
	},

	setTitle(text, align) {
		if (this.title || !text) return
		this.title = text
		this.y += para(this.layer, L.x, this.y, L.w, text, fs(26), C.text, align) + L.gap + 4
	},

	block(b) {
		const kind = b[0]
		const text = b[1]
		if (kind === 'h') {
			this.y += 6
			this.y += para(this.layer, L.x, this.y, L.w, text, fs(24), C.text) + L.gap
		} else if (kind === 'li') {
			const ind = fs(18)
			label(this.layer, { x: L.x, y: this.y, w: ind, h: fs(28), text: '•', size: fs(21), color: C.dim })
			this.y += para(this.layer, L.x + ind, this.y, L.w - ind, text, fs(21), C.body) + 6
		} else if (kind === 'pre') {
			// код и преформатированный текст — на тёмной подложке
			const h = textHeight(text, fs(18), L.w - 20)
			rect(this.layer, L.x, this.y, L.w, h + 16, C.card, 10)
			para(this.layer, L.x + 10, this.y + 8, L.w - 20, text, fs(18), C.body)
			this.y += h + 16 + L.gap
		} else {
			this.y += para(this.layer, L.x, this.y, L.w, text, fs(21), C.body) + L.gap
		}
	},

	footer(text, isError) {
		this.tail.clear()
		let y = this.y + 4
		const bw = ROUND ? 200 : Math.round(L.w * 0.6)
		if (text) {
			y += para(this.tail, L.x, y, L.w, text, fs(21), isError ? C.error : C.dim, ZUI.align.CENTER_H) + L.gap
			if (isError) {
				pill(this.tail, (W - bw) / 2, y, bw, fs(48), t('retry'), () => this.load(this.part + 1), true)
				y += fs(48) + L.gap
			}
		} else if (this.part + 1 < this.parts) {
			pill(this.tail, (W - bw) / 2, y, bw, fs(48), t('more'), () => this.load(this.part + 1), true)
			y += fs(48) + L.gap
		}
		rect(this.tail, 0, y + L.bottom - 1, 1, 1, C.bg)
	},

	load(part) {
		const doc = gd().read
		this.footer(t('loading'))
		ask({ m: 'page', url: doc.url, part }, 40000).then((r) => {
			if (!this.alive || gd().read !== doc) return
			if (!r || !r.ok) {
				this.footer(errorText(r), true)
				return
			}
			this.part = r.part
			this.parts = r.parts
			this.setTitle(r.title, ROUND ? ZUI.align.CENTER_H : ZUI.align.LEFT)
			r.blocks.forEach((b) => this.block(b))
			this.footer()
		})
	}
})
