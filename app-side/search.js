// поиск: запросы к Google и DuckDuckGo из телефонной части и разбор их страниц без JavaScript
import { parseHtml, findAll, find, hasClass, textOf, collapse, decodeEntities } from './html'

export const UA_CHROME =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
export const UA_FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'
export const UA_CHROME_ANDROID =
	'Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
export const UA_LYNX = 'Lynx/2.9.2 libwww-FM/2.14 SSL-MM/1.4.1 OpenSSL/3.0.13'

const MAX_TITLE = 160
const MAX_SNIPPET = 320

function enc(v) {
	return encodeURIComponent(v).replace(/%20/g, '+')
}

function form(obj) {
	return Object.keys(obj)
		.map((k) => enc(k) + '=' + enc(obj[k]))
		.join('&')
}

function cut(s, n) {
	s = collapse(s)
	return s.length > n ? s.slice(0, n - 1).trim() + '…' : s
}

export function hostOf(url) {
	const m = /^[a-z]+:\/\/([^\/?#:]+)/i.exec(url || '')
	return m ? m[1].replace(/^www\./, '').toLowerCase() : ''
}

function queryParam(url, name) {
	const m = new RegExp('[?&]' + name + '=([^&#]*)').exec(url)
	if (!m) return ''
	try {
		return decodeURIComponent(m[1].replace(/\+/g, ' '))
	} catch (e) {
		return m[1]
	}
}

function addItem(list, seen, title, url, snippet) {
	title = cut(title, MAX_TITLE)
	if (!title || !/^https?:\/\//i.test(url) || seen[url]) return
	seen[url] = 1
	list.push({ t: title, u: url, s: cut(snippet || '', MAX_SNIPPET), d: hostOf(url) })
}

// ---------- Google ----------

// страница выдачи без JavaScript. Параметры adtest — тот же приём, что у SearXNG (декабрь 2026):
// с ними Google отдаёт обычную HTML-выдачу с прямыми ссылками /url?q=. SearXNG при этом подделывает
// TLS-отпечаток Chrome, а запрос из Zepp на телефоне идёт обычным HTTP-клиентом Android, поэтому
// перебираем несколько вариантов: Chrome для Android (у SearXNG срабатывал отпечаток chrome_android),
// Chrome для компьютера и упрощённую выдачу для текстовых браузеров
export const GOOGLE_VARIANTS = 3

export function googleRequest(q, start, lang, variant) {
	const hl = lang === 'ru' ? 'ru' : 'en'
	const headers = {
		Accept: '*/*',
		'Accept-Language': hl === 'ru' ? 'ru,en;q=0.8' : 'en,ru;q=0.5',
		Cookie: 'CONSENT=YES+; SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg'
	}
	if (variant === 2) {
		const args = { q, hl, gbv: '1', ie: 'utf8', oe: 'utf8' }
		if (start) args.start = start
		headers['User-Agent'] = UA_LYNX
		headers.Accept = 'text/html'
		return { url: 'https://www.google.com/search?' + form(args), method: 'GET', headers }
	}
	const args = { q, sca_esv: '1', hl, ie: 'utf8', oe: 'utf8' }
	if (start) args.start = start
	const tail = '&adtest=on&adtest-useragent=SAMSUNG-GT-S5230&adtest=preview'
	headers['User-Agent'] = variant === 0 ? UA_CHROME_ANDROID : UA_CHROME
	return { url: 'https://www.google.com/search?' + form(args) + tail, method: 'GET', headers }
}

function unwrapGoogle(href) {
	if (!href) return ''
	if (/^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?google\.[a-z.]+\/url\?/i.test(href)) return href
	const q = queryParam(href, 'q') || queryParam(href, 'url')
	return /^https?:\/\//i.test(q) ? q : ''
}

function googleInternal(url) {
	return /^https?:\/\/([a-z0-9-]+\.)*google\.[a-z.]+(\/|$)/i.test(url) && !/^https?:\/\/(support|developers|blog|cloud|policies)\.google\./i.test(url)
}

// что за страницу отдал Google, если на ней нет результатов
export function googleState(html) {
	const h = String(html || '')
	if (/\/sorry\/index|unusual traffic|recaptcha|id="captcha-form"|необычный трафик/i.test(h)) return 'captcha'
	if (/consent\.google\.|Before you continue to Google|Прежде чем перейти к Google/i.test(h)) return 'consent'
	if (/httpservice\/retry\/enablejs|please click here if you are not redirected|если вы не будете перенаправлены|enable javascript|включите javascript/i.test(h)) return 'js'
	return ''
}

// настоящая пустая выдача: Google прямо пишет, что ничего не нашлось
export function googleEmpty(html) {
	return /did not match any documents|ничего не найдено|не найдено ни одного документа|No results found for/i.test(String(html || ''))
}

// заголовок страницы — чтобы в ошибке было видно, что именно вернул Google
export function pageTitle(html) {
	const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html || ''))
	return m ? cut(decodeEntities(m[1]), 60) : ''
}

export function parseGoogle(html) {
	const doc = parseHtml(html)
	const items = []
	const seen = {}

	// разметка выдачи с adtest (её разбирает SearXNG): карточка zMzFAb, ссылка fuLhoc, заголовок CVA68e,
	// описание FrIlee > fYyStc
	findAll(doc, (x) => x.tag === 'div' && hasClass(x, 'zMzFAb')).forEach((card) => {
		const a = find(card, (x) => x.tag === 'a' && hasClass(x, 'fuLhoc'))
		if (!a) return
		const url = unwrapGoogle(a.attrs.href)
		if (!url || googleInternal(url)) return
		const tnode = find(card, (x) => x.tag === 'span' && hasClass(x, 'CVA68e'))
		const box = find(card, (x) => x.tag === 'span' && hasClass(x, 'FrIlee'))
		let snip = ''
		if (box) {
			const s = find(box, (x) => x.tag === 'span' && hasClass(x, 'fYyStc') && !hasClass(x, 'YVIcad'))
			if (s) snip = textOf(s)
		}
		addItem(items, seen, tnode ? textOf(tnode) : textOf(a), url, snip)
	})
	if (items.length) return { items, next: true }

	// любая другая HTML-выдача: ссылки на внешние сайты с заголовком, описание — текст блока результата
	findAll(doc, (x) => x.tag === 'a' && x.attrs.href).forEach((a) => {
		const url = unwrapGoogle(a.attrs.href)
		if (!url || googleInternal(url) || seen[url]) return
		const h = find(a, (x) => x.tag === 'h3') || find(a, (x) => x.tag === 'div' && hasClass(x, 'vvjwJb'))
		if (!h) return
		const title = textOf(h)
		if (!title) return
		// поднимаемся до блока, где кроме заголовка есть описание
		let block = a.parent
		let snip = ''
		for (let k = 0; block && k < 6; k++, block = block.parent) {
			const all = textOf(block)
			if (all.length > textOf(a).length + 20) {
				const s = find(block, (x) => x.tag === 'div' && hasClass(x, 's3v9rd'))
				snip = s ? textOf(s) : all.replace(textOf(a), '')
				break
			}
		}
		addItem(items, seen, title, url, snip)
	})
	const more = !!find(doc, (x) => x.tag === 'a' && (x.attrs.id === 'pnnext' || /start=\d+/.test(x.attrs.href || '')))
	return { items, next: more || items.length >= 8 }
}

// ---------- DuckDuckGo ----------

const DDG_URL = 'https://html.duckduckgo.com/html/'
const DDG_LITE = 'https://lite.duckduckgo.com/lite/'

function ddgHeaders(referer) {
	return {
		'User-Agent': UA_FIREFOX,
		Accept: 'text/html,application/xhtml+xml',
		'Content-Type': 'application/x-www-form-urlencoded',
		'Sec-Fetch-Dest': 'document',
		'Sec-Fetch-Mode': 'navigate',
		'Sec-Fetch-Site': 'same-origin',
		'Sec-Fetch-User': '?1',
		Referer: referer
	}
}

// next — поля формы «Следующая страница» с прошлой страницы выдачи
export function ddgRequest(q, lang, next, lite) {
	const kl = lang === 'ru' ? 'ru-ru' : 'wt-wt'
	if (lite) {
		return { url: DDG_LITE, method: 'POST', headers: ddgHeaders(DDG_LITE), body: form({ q, kl }) }
	}
	const data = next ? Object.assign({}, next) : { q, b: '', kl }
	return { url: DDG_URL, method: 'POST', headers: ddgHeaders(DDG_URL), body: form(data) }
}

function unwrapDdg(href) {
	if (!href) return ''
	if (href.indexOf('uddg=') >= 0) return queryParam(href, 'uddg')
	if (href.slice(0, 2) === '//') return 'https:' + href
	return href
}

export function ddgState(html) {
	const h = String(html || '')
	if (/id="challenge-form"|anomaly-modal|anomaly\.js|bots use DuckDuckGo/i.test(h)) return 'captcha'
	return ''
}

export function parseDdg(html) {
	const doc = parseHtml(html)
	const items = []
	const seen = {}
	findAll(doc, (x) => x.tag === 'div' && hasClass(x, 'result') && !hasClass(x, 'result--ad')).forEach((r) => {
		if (find(r, (x) => x.tag === 'div' && hasClass(x, 'result') && x !== r)) return
		const a = find(r, (x) => x.tag === 'a' && hasClass(x, 'result__a'))
		if (!a) return
		const url = unwrapDdg(a.attrs.href)
		if (/duckduckgo\.com\/y\.js/.test(url)) return
		const s = find(r, (x) => hasClass(x, 'result__snippet'))
		addItem(items, seen, textOf(a), url, s ? textOf(s) : '')
	})
	// форма перехода на следующую страницу: у неё самое большое смещение s
	let next = null
	let best = -1
	findAll(doc, (x) => x.tag === 'form').forEach((f) => {
		const fields = {}
		findAll(f, (x) => x.tag === 'input' && x.attrs.name && (x.attrs.type || '').toLowerCase() === 'hidden').forEach((inp) => {
			fields[inp.attrs.name] = inp.attrs.value || ''
		})
		if (fields.vqd === undefined || fields.s === undefined) return
		const s = Number(fields.s) || 0
		if (s > best) {
			best = s
			next = fields
		}
	})
	return { items, next }
}

// облегчённая версия DuckDuckGo: таблица, ссылки result-link, описания result-snippet
export function parseDdgLite(html) {
	const doc = parseHtml(html)
	const items = []
	const seen = {}
	const links = findAll(doc, (x) => x.tag === 'a' && hasClass(x, 'result-link'))
	const snips = findAll(doc, (x) => x.tag === 'td' && hasClass(x, 'result-snippet'))
	links.forEach((a, i) => addItem(items, seen, textOf(a), unwrapDdg(a.attrs.href), snips[i] ? textOf(snips[i]) : ''))
	return { items, next: null }
}
