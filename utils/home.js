// главный экран и виджет: название, поле поиска и кнопка голосового ввода
import { ZUI, hasVoice } from './zos'
import { W, H, ROUND, C, fs, L, label, rect, image, onTap, searchField } from './ui'
import { t } from './i18n'

// круглая кнопка с картинкой; при нажатии подсвечивается
export function circleButton(layer, cx, cy, d, color, pressColor, src, fn) {
	const bg = rect(layer, cx - d / 2, cy - d / 2, d, d, color, Math.floor(d / 2))
	const icon = image(layer, cx - d / 4, cy - d / 4, src)
	bg.addEventListener(ZUI.event.CLICK_DOWN, () => bg.setProperty(ZUI.prop.COLOR, pressColor))
	const up = () => bg.setProperty(ZUI.prop.COLOR, color)
	bg.addEventListener(ZUI.event.CLICK_UP, up)
	icon.addEventListener(ZUI.event.CLICK_DOWN, () => bg.setProperty(ZUI.prop.COLOR, pressColor))
	icon.addEventListener(ZUI.event.CLICK_UP, up)
	onTap([bg, icon], fn)
	return bg
}

export function drawHome(layer, onSearch, onVoice) {
	const voice = hasVoice()
	if (ROUND) {
		// круг: большая белая кнопка-лупа по центру, название над ней, микрофон под ней
		label(layer, { x: 0, y: 70, w: W, h: fs(44), text: 'Search+', size: fs(32), align: ZUI.align.CENTER_H })
		const d = 150
		const cy = voice ? H / 2 - 10 : H / 2 + 10
		circleButton(layer, W / 2, cy, d, C.accent, 0xc7c7cc, 'i_search_big.png', onSearch)
		label(layer, { x: 0, y: cy + d / 2 + 10, w: W, h: fs(28), text: t('search'), size: fs(20), color: C.dim, align: ZUI.align.CENTER_H })
		if (voice) circleButton(layer, W / 2, H - 78, 76, C.card, C.cardPress, 'i_mic.png', onVoice)
		return
	}
	// прямоугольный экран: поле поиска, под ним кнопка микрофона
	label(layer, { x: 0, y: Math.round(H * 0.12), w: W, h: fs(48), text: 'Search+', size: fs(34), align: ZUI.align.CENTER_H })
	const fh = fs(58)
	const fy = Math.round(H * 0.4)
	searchField(layer, L.x, fy, L.w, fh, t('search'), onSearch)
	if (voice) circleButton(layer, W / 2, fy + fh + fs(30) + fs(34), fs(68), C.card, C.cardPress, 'i_mic.png', onVoice)
}
