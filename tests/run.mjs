// проверка разбора выдачи, чтения страниц и калькулятора: node tests/run.mjs
import { register } from 'node:module'
import fs from 'node:fs'
import assert from 'node:assert/strict'

register(new URL('./hooks.mjs', import.meta.url))
const fx = (n) => fs.readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8')
const { parseDdg, parseGoogle, googleState, ddgState, ddgRequest } = await import('../app-side/search.js')
const { extractArticle, paginate } = await import('../app-side/reader.js')
const { calculate } = await import('../utils/calc.js')

let ok = 0
const test = (name, fn) => {
	try {
		fn()
		ok++
	} catch (e) {
		console.log('FAIL', name, '\n', e.message)
		process.exitCode = 1
	}
}

test('ddg', () => {
	const r = parseDdg(fx('ddg.html'))
	assert.equal(r.items.length, 2)
	assert.equal(r.items[0].u, 'https://ru.wikipedia.org/wiki/Кошка')
	assert.equal(r.items[0].t, 'Кошка — Википедия')
	assert.match(r.items[0].s, /«животных-компаньонов»/)
	assert.equal(r.items[1].u, 'https://kotiki.example.com/page?a=1&b=2')
	assert.equal(r.items[1].d, 'kotiki.example.com')
	assert.equal(r.next.vqd, '4-123456789012345678901234567890')
	assert.equal(r.next.s, '10')
	const req = ddgRequest('котики', 'ru', r.next)
	assert.match(req.body, /vqd=4-1234/)
	assert.match(req.body, /q=%D0%BA/)
	assert.equal(ddgState(fx('ddg.html')), '')
	assert.equal(ddgState('<form id="challenge-form">'), 'captcha')
})

test('google adtest', () => {
	const r = parseGoogle(fx('google-adtest.html'))
	assert.equal(r.items.length, 2)
	assert.equal(r.items[0].u, 'https://docs.zepp.com/docs/intro/')
	assert.equal(r.items[0].t, 'Introduction | Zepp OS Developers')
	assert.equal(r.items[0].s, 'Zepp OS is a lightweight smart wearable operating system & platform.')
})

test('google basic', () => {
	const r = parseGoogle(fx('google-basic.html'))
	assert.equal(r.items.length, 2)
	assert.equal(r.items[1].t, 'Zepp Health - Wikipedia')
	assert.equal(r.items[1].s, 'Zepp Health is a Chinese consumer electronics company.')
	assert.equal(r.items[0].s, 'Zepp OS is a lightweight smart wearable operating system.')
	assert.equal(r.next, true)
	assert.equal(googleState('<a href="/httpservice/retry/enablejs">'), 'js')
	assert.equal(googleState('<form action="/sorry/index">'), 'captcha')
})

test('article', () => {
	const a = extractArticle(fx('article.html'))
	assert.equal(a.title, 'Как ухаживать за кошкой')
	const text = a.blocks.map((b) => b.join(':')).join('\n')
	assert.doesNotMatch(text, /Реклама|Главная|VK|© 2026|track/)
	assert.match(text, /^p:18 декабря 2026/)
	assert.match(text, /h:Корм/)
	assert.match(text, /li:Сухой корм/)
	assert.match(text, /p:Вторая строка/)
	assert.match(text, /со ссылкой внутри/)
	assert.match(text, /pre:let a = 1\nlet b = 2/)
	const parts = paginate([['p', 'а'.repeat(1500)], ['p', 'б. '.repeat(400)]], 1000)
	assert.ok(parts.length >= 2)
	parts.forEach((p) => p.forEach((b) => assert.ok(b[1].length <= 700)))
})

test('calc', () => {
	assert.equal(calculate('2+2*2', 'ru').value, '6')
	assert.equal(calculate('100/3', 'en').value, '33.3333333333')
	assert.equal(calculate('котики', 'ru'), null)
	assert.equal(calculate('2026', 'ru'), null)
})

console.log(ok + ' tests passed')
