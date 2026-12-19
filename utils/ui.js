// вёрстка: прямоугольные экраны (GTS 4 mini, Bip 6) и круглый Active 2.
// Все размеры в настоящих пикселях экрана
import { ZUI, W, H, ROUND } from './zos'

export { W, H, ROUND }

export const C = {
	bg: 0x000000,
	card: 0x1c1c1e,
	cardPress: 0x2c2c2e,
	line: 0x3a3a3c,
	accent: 0xffffff,
	text: 0xffffff,
	body: 0xd1d1d6,
	dim: 0x8e8e93,
	error: 0xff6961
}

// масштаб шрифтов относительно GTS 4 mini
const K = ROUND ? 1.25 : W / 336
export const fs = (n) => Math.round(n * K)

// колонка контента. На круге она уже и начинается ниже, внизу запас, чтобы последний блок
// можно было докрутить до середины экрана
export const L = ROUND
	? { x: 52, w: W - 104, top: 104, bottom: 150, radius: 26, gap: 12 }
	: { x: Math.round(W * 0.04), w: W - 2 * Math.round(W * 0.04), top: Math.round(H * 0.13), bottom: Math.round(H * 0.12), radius: 16, gap: 10 }

// набор виджетов, который можно разом удалить
export class Layer {
	constructor() {
		this.items = []
	}
	add(type, opts) {
		const w = ZUI.createWidget(type, opts)
		this.items.push(w)
		return w
	}
	clear() {
		this.items.forEach((w) => {
			try {
				ZUI.deleteWidget(w)
			} catch (e) {}
		})
		this.items = []
	}
}

// высота текста шириной w; если на часах нет getTextLayout — оценка по числу символов.
// Меряем чуть уже настоящей ширины: шрифт на часах может переносить раньше, лучше лишний отступ,
// чем обрезанная строка
export function textHeight(text, size, w) {
	w = Math.floor(w * 0.94)
	try {
		if (typeof ZUI.getTextLayout === 'function') {
			const r = ZUI.getTextLayout(text, { text_size: size, text_width: w, wrapped: 1 })
			if (r && r.height) return Math.ceil(r.height)
		}
	} catch (e) {}
	const perLine = Math.max(1, Math.floor(w / (size * 0.55)))
	const lines = String(text)
		.split('\n')
		.reduce((n, s) => n + Math.max(1, Math.ceil(s.length / perLine)), 0)
	return Math.ceil(lines * size * 1.3)
}

// текст, обрезанный до lines строк (с многоточием)
export function clampText(text, size, w, lines) {
	const lineH = textHeight('Ag', size, w)
	const max = lineH * lines + 2
	if (textHeight(text, size, w) <= max) return text
	let lo = 0
	let hi = text.length
	while (lo < hi) {
		const mid = Math.ceil((lo + hi) / 2)
		if (textHeight(text.slice(0, mid).trim() + '…', size, w) <= max) lo = mid
		else hi = mid - 1
	}
	return text.slice(0, lo).trim() + '…'
}

export function label(layer, o) {
	return layer.add(ZUI.widget.TEXT, {
		x: o.x,
		y: o.y,
		w: o.w,
		h: o.h,
		color: o.color === undefined ? C.text : o.color,
		text_size: o.size,
		align_h: o.align === undefined ? ZUI.align.LEFT : o.align,
		align_v: o.valign === undefined ? ZUI.align.TOP : o.valign,
		text_style: o.style === undefined ? ZUI.text_style.WRAP : o.style,
		text: o.text
	})
}

// многострочный текст во всю ширину; возвращает высоту
export function para(layer, x, y, w, text, size, color, align) {
	const h = textHeight(text, size, w)
	label(layer, { x, y, w, h, text, size, color, align })
	return h
}

export function rect(layer, x, y, w, h, color, radius) {
	return layer.add(ZUI.widget.FILL_RECT, { x, y, w, h, color, radius: radius || 0 })
}

export function image(layer, x, y, src) {
	return layer.add(ZUI.widget.IMG, { x, y, src })
}

// размер картинки i_search.png у этих часов (assets/<часы>/)
const SEARCH_ICON = ROUND ? 36 : W >= 390 ? 34 : 29

// касание без прокрутки: свайп по списку не должен открывать результат
const SLOP = 12

export function onTap(widgets, fn) {
	let press = null
	const yOf = (info) => (info && typeof info.y === 'number' ? info.y : null)
	widgets.forEach((w) => {
		w.addEventListener(ZUI.event.CLICK_DOWN, (info) => {
			press = { y: yOf(info), moved: 0, last: yOf(info) }
		})
		w.addEventListener(ZUI.event.MOVE, (info) => {
			const v = yOf(info)
			if (!press || v === null) return
			if (press.last !== null) press.moved += Math.abs(v - press.last)
			press.last = v
		})
		w.addEventListener(ZUI.event.CLICK_UP, (info) => {
			const p = press
			press = null
			if (!p || p.moved > SLOP) return
			const v = yOf(info)
			if (p.y !== null && v !== null && Math.abs(v - p.y) > SLOP) return
			fn()
		})
	})
}

// кнопка-«таблетка»: белая (акцент) или тёмная
export function pill(layer, x, y, w, h, text, fn, light) {
	return layer.add(ZUI.widget.BUTTON, {
		x,
		y,
		w,
		h,
		radius: Math.floor(h / 2),
		normal_color: light ? C.accent : C.card,
		press_color: light ? 0xc7c7cc : C.cardPress,
		color: light ? 0x000000 : C.text,
		text_size: fs(22),
		text,
		click_func: fn
	})
}

// круглая кнопка с картинкой
export function iconButton(layer, x, y, d, src, fn, light) {
	return layer.add(ZUI.widget.BUTTON, {
		x,
		y,
		w: d,
		h: d,
		radius: Math.floor(d / 2),
		normal_color: light ? C.accent : C.card,
		press_color: light ? 0xc7c7cc : C.cardPress,
		normal_src: src,
		press_src: src,
		click_func: fn
	})
}

// поле поиска: тёмная таблетка с лупой и подсказкой
export function searchField(layer, x, y, w, h, text, fn) {
	const bg = rect(layer, x, y, w, h, C.card, Math.floor(h / 2))
	const ic = SEARCH_ICON
	const icon = image(layer, x + Math.round(h * 0.35), y + Math.round((h - ic) / 2), 'i_search.png')
	const txt = label(layer, {
		x: x + Math.round(h * 0.35) + ic + 12,
		y,
		w: w - ic - Math.round(h * 0.7) - 12,
		h,
		text,
		size: fs(22),
		color: C.dim,
		valign: ZUI.align.CENTER_V,
		style: ZUI.text_style.ELLIPSIS
	})
	onTap([bg, icon, txt], fn)
	return { bg, icon, txt }
}
