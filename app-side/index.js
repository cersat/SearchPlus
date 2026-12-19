// телефонная часть: ищет в Google или DuckDuckGo и достаёт текст страниц. Запросы идут прямо из Zepp
// на телефоне (fetch side service), без своего сервера и без отдельного приложения
import { MessageBuilder } from '../shared/message'
import { googleRequest, googleState, googleEmpty, pageTitle, GOOGLE_VARIANTS, parseGoogle, ddgRequest, ddgState, parseDdg, parseDdgLite, hostOf, UA_CHROME } from './search'
import { extractArticle, paginate, plainTextBlocks } from './reader'

const messageBuilder = new MessageBuilder()

const PART = 2400
const cache = []

function engine() {
	try {
		return settings.settingsStorage.getItem('engine') === 'google' ? 'google' : 'ddg'
	} catch (e) {
		return 'ddg'
	}
}

function rememberLang(lang) {
	try {
		if ((lang === 'ru' || lang === 'en') && settings.settingsStorage.getItem('lang') !== lang) settings.settingsStorage.setItem('lang', lang)
	} catch (e) {}
}

function headerOf(res, name) {
	const h = res && res.headers
	if (!h) return ''
	if (typeof h.get === 'function') return h.get(name) || ''
	const key = Object.keys(h).find((k) => k.toLowerCase() === name)
	return key ? String(h[key]) : ''
}

function bodyText(res) {
	const b = res && res.body
	if (typeof b === 'string') return b
	if (b === undefined || b === null) return ''
	if (typeof b === 'object') {
		try {
			return JSON.stringify(b, null, 1)
		} catch (e) {}
	}
	return String(b)
}

function Fail(code, status) {
	const e = new Error(code)
	e.code = code
	e.status = status
	return e
}

async function get(req) {
	let res
	try {
		res = await fetch(req)
	} catch (e) {
		throw new Fail('net')
	}
	const status = Number(res && res.status) || 0
	if (status === 429) throw new Fail('captcha', status)
	if (status >= 400) throw new Fail('http', status)
	return res
}

async function searchGoogle(q, lang, next) {
	const start = next && next.start ? next.start : 0
	let worst = null
	let lastErr = null
	// перебор вариантов запроса, пока Google не отдаст выдачу или прямо не скажет, что ничего не нашлось
	for (let variant = 0; variant < GOOGLE_VARIANTS; variant++) {
		let res
		try {
			res = await get(googleRequest(q, start, lang, variant))
		} catch (e) {
			lastErr = e
			continue
		}
		const html = bodyText(res)
		// сначала разбор: на настоящей выдаче тоже бывают слова про JavaScript и согласие
		const r = parseGoogle(html)
		if (r.items.length) return { items: r.items, next: r.next ? { start: start + 10 } : null }
		const state = googleState(html)
		if (!state && googleEmpty(html)) return { items: [], next: null }
		// запоминаем самый понятный ответ: проверка робота важнее остального
		const rank = state === 'captcha' ? 3 : state ? 2 : 1
		if (!worst || rank > worst.rank) worst = { rank, state, status: Number(res.status) || 0, title: pageTitle(html), size: html.length }
	}
	if (!worst) throw lastErr || new Fail('net')
	if (worst.state === 'captcha') throw new Fail('captcha')
	// Google ответил, но результатов на странице нет и он не пишет, что ничего не нашлось
	const e = new Fail(worst.state === 'js' ? 'js' : 'google', worst.status)
	e.info = (worst.title ? '«' + worst.title + '», ' : '') + (worst.size < 1024 ? worst.size + ' B' : Math.round(worst.size / 1024) + ' KB')
	throw e
}

async function searchDdg(q, lang, next) {
	const html = bodyText(await get(ddgRequest(q, lang, next)))
	if (ddgState(html) === 'captcha') throw new Fail('captcha')
	const r = parseDdg(html)
	if (!r.items.length && !next) {
		// запасной вариант — облегчённая версия DuckDuckGo
		try {
			const lite = bodyText(await get(ddgRequest(q, lang, null, true)))
			if (ddgState(lite) !== 'captcha') {
				const l = parseDdgLite(lite)
				if (l.items.length) return l
			}
		} catch (e) {}
	}
	return r
}

async function search(p) {
	const q = String(p.q || '').trim()
	if (!q) return { ok: true, engine: engine(), items: [], next: null }
	const eng = p.next && p.next.e ? p.next.e : engine()
	const r = eng === 'google' ? await searchGoogle(q, p.lang, p.next) : await searchDdg(q, p.lang, p.next)
	const next = r.next ? Object.assign({ e: eng }, r.next) : null
	return { ok: true, engine: eng, items: r.items, next }
}

async function page(p) {
	const url = String(p.url || '')
	const part = Math.max(0, Number(p.part) || 0)
	let doc = cache.find((c) => c.url === url)
	if (!doc) {
		const res = await get({
			url,
			method: 'GET',
			headers: { 'User-Agent': UA_CHROME, Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5', 'Accept-Language': p.lang === 'ru' ? 'ru,en;q=0.8' : 'en,ru;q=0.5' }
		})
		const type = headerOf(res, 'content-type').toLowerCase()
		const text = bodyText(res)
		let title = ''
		let blocks
		if (/text\/plain|json/.test(type)) {
			blocks = plainTextBlocks(text)
		} else if (!type || /html|xml/.test(type)) {
			const a = extractArticle(text)
			title = a.title
			blocks = a.blocks
		} else {
			throw new Fail('notText')
		}
		if (!blocks.length) throw new Fail('noText')
		doc = { url, title, parts: paginate(blocks, PART) }
		cache.unshift(doc)
		if (cache.length > 4) cache.pop()
	}
	const i = Math.min(part, doc.parts.length - 1)
	return { ok: true, title: doc.title, site: hostOf(url), blocks: doc.parts[i], part: i, parts: doc.parts.length }
}

AppSideService({
	onInit() {
		messageBuilder.listen(() => {})
		messageBuilder.on('request', (ctx) => {
			let p = {}
			try {
				p = messageBuilder.buf2Json(ctx.request.payload) || {}
			} catch (e) {}
			rememberLang(p.lang)
			const eng = p.m === 'page' ? '' : (p.next && p.next.e) || engine()
			const job = p.m === 'page' ? page(p) : search(p)
			job
				.then((result) => ctx.response({ data: { result } }))
				.catch((e) => ctx.response({ data: { result: { ok: false, err: (e && e.code) || 'net', status: e && e.status, info: e && e.info, engine: eng } } }))
		})
	},
	onRun() {},
	onDestroy() {}
})
