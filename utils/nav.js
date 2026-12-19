// переходы между страницами; данные страниц живут в globalData (на Zepp OS страница пересоздаётся
// при возврате на неё)
import { gotoPage, goBack, reloadPage, systemKeyboard, showToast } from './zos'
import { t } from './i18n'

export function gd() {
	return getApp()._options.globalData
}

function setQuery(q) {
	const g = gd()
	g.q = q
	g.res = null
	g.resY = 0
}

// from: 'home' — с главной (результаты открываются поверх), 'results' — новый запрос с экрана результатов
export function askQuery(from, current) {
	const done = (q) => {
		setQuery(q)
		if (from === 'results') reloadPage('page/results')
		else gotoPage('page/results')
	}
	if (systemKeyboard('text', current || '', done)) return
	gd().input = { value: current || '', from }
	gotoPage('page/input')
}

// ввод своей клавиатурой закончен: страница ввода заменяется результатами или закрывается
export function inputDone(q) {
	const g = gd()
	const from = g.input ? g.input.from : 'home'
	g.input = null
	setQuery(q)
	if (from === 'results') goBack()
	else reloadPage('page/results')
}

export function askVoice(from) {
	const ok = systemKeyboard('voice', '', (q) => {
		setQuery(q)
		if (from === 'results') reloadPage('page/results')
		else gotoPage('page/results')
	})
	if (!ok) showToast(t('voiceNo'))
}

export function openPage(item) {
	gd().read = { url: item.u, title: item.t, site: item.d }
	gotoPage('page/reader')
}
