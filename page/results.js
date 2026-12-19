// выдача: калькулятор (если запрос — выражение), результаты с описаниями и кнопка «Ещё»
import { ZUI, hideStatusBar, scrollY, setScrollY } from '../utils/zos'
import { W, H, ROUND, C, fs, L, Layer, rect, label, para, clampText, textHeight, onTap, pill, searchField } from '../utils/ui'
import { calculate } from '../utils/calc'
import { t, getLang } from '../utils/i18n'
import { errorText } from '../utils/errors'
import { gd, askQuery, openPage } from '../utils/nav'
import { ask } from '../utils/phone'

Page({
	onInit() {
		this.alive = true
	},

	build() {
		hideStatusBar()
		this.layer = new Layer()
		this.tail = new Layer()
		const g = gd()
		const q = g.q || ''

		// запрос сверху: нажатие открывает ввод нового запроса
		const hh = fs(46)
		// на прямоугольных экранах углы скруглены, поэтому поле чуть уже и ниже края
		const hw = ROUND ? 236 : Math.round(W * 0.84)
		const hx = Math.round((W - hw) / 2)
		const hy = ROUND ? 40 : Math.round(H * 0.03)
		const field = searchField(this.layer, hx, hy, hw, hh, q, () => askQuery('results', q))
		field.txt.setProperty(ZUI.prop.COLOR, C.text)
		this.y = Math.max(L.top, hy + hh + L.gap + 4)

		const calc = calculate(q, getLang())
		if (calc) this.calcCard(calc)

		if (g.res && g.res.q === q) {
			g.res.items.forEach((it) => this.card(it))
			this.footer()
			if (g.resY) setScrollY(g.resY)
		} else {
			g.res = { q, items: [], next: null, engine: '', end: false }
			this.load(null)
		}
	},

	onDestroy() {
		this.alive = false
		const g = gd()
		if (g.res) g.resY = scrollY()
	},

	calcCard(calc) {
		const pad = fs(14)
		const w = L.w - pad * 2
		const ex = clampText(calc.expr, fs(20), w, 2)
		const val = clampText('= ' + calc.value, fs(34), w, 2)
		const eh = textHeight(ex, fs(20), w)
		const vh = textHeight(val, fs(34), w)
		const h = pad + eh + 4 + vh + pad
		const align = ROUND ? ZUI.align.CENTER_H : ZUI.align.LEFT
		// белая рамка — акцентный цвет
		rect(this.layer, L.x, this.y, L.w, h, C.accent, L.radius)
		rect(this.layer, L.x + 2, this.y + 2, L.w - 4, h - 4, C.card, L.radius - 2)
		label(this.layer, { x: L.x + pad, y: this.y + pad, w, h: eh, text: ex, size: fs(20), color: C.dim, align })
		label(this.layer, { x: L.x + pad, y: this.y + pad + eh + 4, w, h: vh, text: val, size: fs(34), align })
		this.y += h + L.gap
	},

	card(it) {
		const pad = ROUND ? 18 : fs(12)
		const x = L.x + pad
		const w = L.w - pad * 2
		const title = clampText(it.t, fs(23), w, 3)
		const th = textHeight(title, fs(23), w)
		const dh = textHeight('Ag', fs(18), w)
		const snip = it.s ? clampText(it.s, fs(20), w, 4) : ''
		const sh = snip ? textHeight(snip, fs(20), w) : 0
		const h = pad + th + 2 + dh + (snip ? 6 + sh : 0) + pad
		const y = this.y
		const bg = rect(this.layer, L.x, y, L.w, h, C.card, L.radius)
		const parts = [bg]
		parts.push(label(this.layer, { x, y: y + pad, w, h: th, text: title, size: fs(23) }))
		parts.push(label(this.layer, { x, y: y + pad + th + 2, w, h: dh, text: it.d, size: fs(18), color: C.dim, style: ZUI.text_style.ELLIPSIS }))
		if (snip) parts.push(label(this.layer, { x, y: y + pad + th + 2 + dh + 6, w, h: sh, text: snip, size: fs(20), color: C.body }))
		bg.addEventListener(ZUI.event.CLICK_DOWN, () => bg.setProperty(ZUI.prop.COLOR, C.cardPress))
		bg.addEventListener(ZUI.event.CLICK_UP, () => bg.setProperty(ZUI.prop.COLOR, C.card))
		onTap(parts, () => openPage(it))
		this.y += h + L.gap
	},

	// низ выдачи: кнопка «Ещё», сообщение или ошибка; пересоздаётся при каждом изменении
	footer(text, isError) {
		this.tail.clear()
		const res = gd().res
		let y = this.y + 4
		const center = ZUI.align.CENTER_H
		if (text) {
			y += para(this.tail, L.x, y, L.w, text, fs(21), isError ? C.error : C.dim, center) + L.gap
			if (isError) {
				const bw = ROUND ? 200 : Math.round(L.w * 0.6)
				pill(this.tail, (W - bw) / 2, y, bw, fs(48), t('retry'), () => this.retry(), true)
				y += fs(48) + L.gap
			}
		} else if (res.next) {
			const bw = ROUND ? 200 : Math.round(L.w * 0.6)
			pill(this.tail, (W - bw) / 2, y, bw, fs(48), t('more'), () => this.more(), true)
			y += fs(48) + L.gap
		} else if (res.end) {
			y += para(this.tail, L.x, y, L.w, res.items.length ? t('noMore') : t('empty'), fs(20), C.dim, center) + L.gap
		}
		// запас снизу: последний блок можно прокрутить выше края экрана
		rect(this.tail, 0, y + L.bottom - 1, 1, 1, C.bg)
	},

	retry() {
		const res = gd().res
		this.load(res.items.length ? res.retryNext : null)
	},

	more() {
		this.load(gd().res.next)
	},

	load(next) {
		const res = gd().res
		res.retryNext = next
		this.footer(next ? t('loading') : t('searching'))
		ask({ m: 'search', q: res.q, next }, 40000).then((r) => {
			if (!this.alive || gd().res !== res) return
			if (!r || !r.ok) {
				this.footer(errorText(r), true)
				return
			}
			res.engine = r.engine
			res.next = r.next || null
			res.end = !res.next
			r.items.forEach((it) => {
				// одинаковые ссылки на соседних страницах выдачи не повторяем
				if (res.items.some((x) => x.u === it.u)) return
				res.items.push(it)
				this.card(it)
			})
			if (!r.items.length) {
				res.next = null
				res.end = true
			}
			this.footer()
		})
	}
})
