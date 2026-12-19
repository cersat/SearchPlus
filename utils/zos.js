// слой платформы. Приложение собрано под API 1.0 (глобальные hmUI, hmApp, hmBle...), поэтому
// один .zab работает и на GTS 4 mini (Zepp OS 1.0), и на Bip 6 и Active 2 (Zepp OS 5 запускает
// программы на API 1.0 по-прежнему). Возможности Zepp OS 5 (системная клавиатура, голосовой ввод)
// берутся через загрузчик модулей __$$R$$__, только если он есть на часах.
import '../shared/device-polyfill'
import { MessageBuilder } from '../shared/message'
import { setLang } from './i18n'

export const APP_ID = 1142643

export const ZUI = hmUI

function deviceInfo() {
	try {
		const d = hmSetting.getDeviceInfo()
		if (d && d.width && d.height) return d
	} catch (e) {}
	return { width: 336, height: 384, screenShape: 0 }
}

const INFO = deviceInfo()

// настоящий размер экрана: 336x384 (GTS 4 mini), 390x450 (Bip 6), 466x466 (Active 2)
export const W = INFO.width
export const H = INFO.height
export const ROUND = INFO.screenShape === 1 || W === H

// модуль Zepp OS 2.0+ или null на Zepp OS 1.0
function zosModule(name) {
	try {
		// eslint-disable-next-line no-undef
		if (typeof __$$R$$__ === 'function') return __$$R$$__(name)
	} catch (e) {}
	return null
}

let zui
function zosUi() {
	if (zui === undefined) zui = zosModule('@zos/ui')
	return zui
}

// голосовой ввод: есть ли на часах системная клавиатура с голосом (Bip 6 и Active 2; у GTS 4 mini нет микрофона)
export function hasVoice() {
	const ui = zosUi()
	return !!(ui && typeof ui.createKeyboard === 'function' && ui.inputType && ui.inputType.VOICE !== undefined)
}

// системная клавиатура Zepp OS 4.0+: kind 'text' или 'voice'. false — её нет, тогда своя (page/input)
export function systemKeyboard(kind, text, onDone) {
	const ui = zosUi()
	if (!ui || typeof ui.createKeyboard !== 'function' || !ui.inputType) return false
	const type = kind === 'voice' ? ui.inputType.VOICE : ui.inputType.CHAR
	if (type === undefined) return false
	const close = () => {
		try {
			ui.deleteKeyboard()
		} catch (e) {}
	}
	try {
		ui.createKeyboard({
			inputType: type,
			text: text || '',
			onComplete: (_, result) => {
				close()
				const v = String((result && result.data) || '').trim()
				if (v) onDone(v)
			},
			onCancel: () => close()
		})
		return true
	} catch (e) {
		close()
		return false
	}
}

export function gotoPage(url, param) {
	hmApp.gotoPage(param === undefined ? { url } : { url, param })
}

export function goBack() {
	hmApp.goBack()
}

export function reloadPage(url) {
	hmApp.reloadPage({ url })
}

// запуск своего приложения из виджета
export function launchSelf(param) {
	const router = zosModule('@zos/router')
	try {
		if (router && typeof router.launchApp === 'function') {
			router.launchApp({ appId: APP_ID, url: 'page/index', params: param })
			return
		}
	} catch (e) {}
	try {
		hmApp.startApp({ appid: APP_ID, url: 'page/index', param })
	} catch (e) {}
}

export function scrollY() {
	try {
		return hmApp.getLayerY()
	} catch (e) {
		return 0
	}
}

export function setScrollY(y) {
	try {
		hmApp.setLayerY(y)
	} catch (e) {}
}

export function phoneConnected() {
	try {
		return !!hmBle.connectStatus()
	} catch (e) {
		return true
	}
}

// язык часов: 4 — ru-RU, всё остальное показываем по-английски
function watchLang() {
	try {
		return hmSetting.getLanguage() === 4 ? 'ru' : 'en'
	} catch (e) {
		return 'en'
	}
}

setLang(watchLang())

export function showToast(text) {
	try {
		hmUI.showToast({ text })
	} catch (e) {}
}

export function hideStatusBar() {
	try {
		hmUI.setStatusBarVisible(false)
	} catch (e) {}
}

// связь с телефоном
export function openPhone(g) {
	try {
		const mb = new MessageBuilder({ appId: APP_ID })
		mb.connect()
		g.messageBuilder = mb
	} catch (e) {}
}

export function closePhone(g) {
	try {
		g.messageBuilder && g.messageBuilder.disConnect()
	} catch (e) {}
}
