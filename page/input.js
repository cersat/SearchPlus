// ввод запроса своей клавиатурой (AmazKeyboard): GTS 4 mini и часы без системной клавиатуры
import { ZUI, hideStatusBar, goBack } from '../utils/zos'
import { W, H, ROUND, C, fs, Layer, rect, label } from '../utils/ui'
import { getText } from '../lib/amazkeyboard'
import { getLang, t } from '../utils/i18n'
import { gd, inputDone } from '../utils/nav'

Page({
	build() {
		hideStatusBar()
		const cfg = gd().input
		if (!cfg) {
			setTimeout(() => goBack(), 40)
			return
		}
		this.done = false
		const ui = new Layer()
		// поле с текстом над клавишами; на круге всё уже и сдвинуто к центру
		const box = ROUND ? { x: 103, y: 58, w: W - 206, h: 50 } : { x: Math.round(W * 0.07), y: Math.round(H * 0.025), w: W - 2 * Math.round(W * 0.07), h: Math.round(H * 0.12) }
		const kb = ROUND ? { x: 83, y: 120, w: 300, h: 282 } : { x: 6, y: box.y + box.h + 6, w: W - 12, h: H - box.y - box.h - 12 }
		rect(ui, box.x, box.y, box.w, box.h, C.card, Math.floor(box.h / 2))
		this.chars = Math.floor((box.w - 28) / (fs(22) * 0.55))
		this.preview = label(ui, {
			x: box.x + 14,
			y: box.y,
			w: box.w - 28,
			h: box.h,
			text: '',
			size: fs(22),
			align: ZUI.align.RIGHT,
			valign: ZUI.align.CENTER_V,
			style: ZUI.text_style.NONE
		})
		this.kb = getText({
			hmUI: ZUI,
			x: kb.x,
			y: kb.y,
			w: kb.w,
			h: kb.h,
			text: cfg.value || '',
			maxLen: 200,
			languages: getLang() === 'ru' ? ['ru', 'en'] : ['en', 'ru'],
			sendLabel: t('find'),
			colors: { accent: 0x636366, press: 0x8e8e93 },
			onChange: (v) => this.show(v),
			onSend: (v) => this.finish(v)
		})
		this.show(this.kb.getValue())
	},

	show(v) {
		const n = this.chars
		const tail = v.length > n ? '…' + v.slice(-(n - 1)) : v
		this.preview.setProperty(ZUI.prop.TEXT, tail + '|')
	},

	finish(v) {
		const q = v.trim()
		if (!q || this.done) return
		this.done = true
		setTimeout(() => inputDone(q), 30)
	}
})
