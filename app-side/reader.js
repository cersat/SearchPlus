// текст страницы для чтения на часах: заголовок и блоки ['h' | 'p' | 'li' | 'pre', текст], без картинок.
// Похоже на «режим чтения»: выбирается блок с основным текстом, меню, подвалы и списки ссылок отбрасываются
import { parseHtml, walk, find, findAll, textOf, collapse } from './html'

const DROP = {}
'script style noscript template svg canvas nav header footer aside form iframe button select option input textarea label dialog menu object embed video audio map picture img figure head'
	.split(' ')
	.forEach((t) => (DROP[t] = 1))

const BLOCK = {}
'address article blockquote dd div dl dt figcaption h1 h2 h3 h4 h5 h6 hr li main ol p pre section table tbody thead tfoot td th tr ul center details summary'
	.split(' ')
	.forEach((t) => (BLOCK[t] = 1))

const JUNK = /(^|[\s_-])(nav|navbar|menu|footer|sidebar|cookie|cookies|consent|banner|share|sharing|social|comments?|related|breadcrumbs?|subscribe|newsletter|promo|advert|ads|popup|modal|toolbar|pagination)([\s_-]|$)/i
const ROLES = { navigation: 1, banner: 1, contentinfo: 1, complementary: 1, search: 1, dialog: 1, menu: 1, menubar: 1 }

function dropped(node) {
	if (DROP[node.tag]) return true
	const a = node.attrs
	if (a.hidden !== undefined || a['aria-hidden'] === 'true') return true
	if (a.role && ROLES[a.role]) return true
	if (/display\s*:\s*none/i.test(a.style || '')) return true
	const id = (a.class || '') + ' ' + (a.id || '')
	return JUNK.test(id) && !/article|content|post|entry|story|text|body/i.test(id)
}

function textLen(node) {
	let n = 0
	walk(node, (x) => {
		if (x.text !== undefined) {
			n += x.text.replace(/\s+/g, ' ').length
			return
		}
		if (x.tag && dropped(x)) return false
	})
	return n
}

// блок с основным текстом: у кого больше всего текста в абзацах (себе — весь, родителю — половину)
function mainNode(doc) {
	const body = find(doc, (x) => x.tag === 'body') || doc
	const scores = new Map()
	const add = (node, v) => {
		if (!node || !node.tag) return
		scores.set(node, (scores.get(node) || 0) + v)
	}
	findAll(body, (x) => x.tag === 'p' || x.tag === 'pre' || x.tag === 'blockquote' || x.tag === 'li').forEach((p) => {
		let skip = false
		for (let x = p; x; x = x.parent) if (x.tag && dropped(x)) skip = true
		if (skip) return
		const len = textOf(p).length
		if (len < 25) return
		const w = p.tag === 'li' ? len / 3 : len
		add(p.parent, w)
		if (p.parent) add(p.parent.parent, w / 2)
	})
	let best = null
	let top = 0
	scores.forEach((v, node) => {
		if (v > top) {
			top = v
			best = node
		}
	})
	const art = find(body, (x) => (x.tag === 'article' || x.tag === 'main' || x.attrs.role === 'main') && !dropped(x))
	if (art && textLen(art) > 400 && (!best || contains(art, best))) return art
	if (best && top > 300) return best
	return art || body
}

function contains(a, b) {
	for (let x = b; x; x = x.parent) if (x === a) return true
	return false
}

function kindOf(tag) {
	if (/^h[1-6]$/.test(tag)) return 'h'
	if (tag === 'li' || tag === 'dt' || tag === 'dd') return 'li'
	if (tag === 'pre') return 'pre'
	return 'p'
}

function collect(root) {
	const out = []
	let buf = []
	let links = 0
	let kind = 'p'

	const flush = () => {
		const raw = buf.join('')
		const t = kind === 'pre' ? raw.replace(/[ \t]+\n/g, '\n').replace(/^\n+|\s+$/g, '') : collapse(raw)
		const len = t.length
		buf = []
		const lk = links
		links = 0
		if (!len) return
		// строка почти из одних ссылок — меню или список «читайте также»
		if (kind !== 'h' && lk / len > 0.6 && len < 200) return
		if (len < 2) return
		const prev = out[out.length - 1]
		if (prev && prev[1] === t) return
		out.push([kind, t])
	}

	const visit = (node, k, inLink) => {
		if (node.text !== undefined) {
			buf.push(node.text)
			if (inLink) links += collapse(node.text).length
			return
		}
		if (!node.tag || dropped(node)) return
		if (node.tag === 'br') {
			if (k === 'pre') buf.push('\n')
			else {
				flush()
				kind = k
			}
			return
		}
		const block = BLOCK[node.tag]
		let nk = k
		if (block) {
			flush()
			if (node.tag !== 'div' && node.tag !== 'section' && node.tag !== 'article' && node.tag !== 'main' && node.tag !== 'tr' && node.tag !== 'table' && node.tag !== 'tbody' && node.tag !== 'ul' && node.tag !== 'ol' && node.tag !== 'dl') {
				nk = k === 'pre' ? 'pre' : kindOf(node.tag)
			}
			kind = nk
		}
		const link = inLink || node.tag === 'a'
		node.kids.forEach((c) => visit(c, nk, link))
		if (block) {
			flush()
			kind = k
		}
		if (node.tag === 'td' || node.tag === 'th') buf.push(' ')
	}
	visit(root, 'p', false)
	flush()
	return out
}

function titleOf(doc) {
	const og = find(doc, (x) => x.tag === 'meta' && (x.attrs.property === 'og:title' || x.attrs.name === 'og:title'))
	if (og && og.attrs.content) return collapse(og.attrs.content)
	const t = find(doc, (x) => x.tag === 'title')
	if (t) return textOf(t)
	const h1 = find(doc, (x) => x.tag === 'h1')
	return h1 ? textOf(h1) : ''
}

// длинный абзац — на куски по предложениям, чтобы на часах не было огромных надписей
function splitLong(block, max) {
	const [k, t] = block
	if (t.length <= max) return [block]
	const out = []
	let rest = t
	while (rest.length > max) {
		let cutAt = -1
		const win = rest.slice(0, max)
		const re = /[.!?…]["»”)]?\s/g
		let m
		while ((m = re.exec(win))) cutAt = m.index + m[0].length
		if (cutAt < max / 3) cutAt = win.lastIndexOf(' ') + 1
		if (cutAt <= 0) cutAt = max
		out.push([k, rest.slice(0, cutAt).trim()])
		rest = rest.slice(cutAt).trim()
	}
	if (rest) out.push([k, rest])
	return out
}

// части для передачи на часы, каждая не больше size символов
export function paginate(blocks, size) {
	const parts = []
	let part = []
	let n = 0
	blocks.forEach((b) => {
		splitLong(b, 700).forEach((piece) => {
			if (n + piece[1].length > size && part.length) {
				parts.push(part)
				part = []
				n = 0
			}
			part.push(piece)
			n += piece[1].length
		})
	})
	if (part.length) parts.push(part)
	return parts
}

export function extractArticle(html) {
	const doc = parseHtml(html)
	const title = titleOf(doc)
	let blocks = collect(mainNode(doc))
	if (blocks.reduce((n, b) => n + b[1].length, 0) < 200) {
		const body = find(doc, (x) => x.tag === 'body') || doc
		const all = collect(body)
		if (all.length > blocks.length) blocks = all
	}
	// первый заголовок, совпадающий с названием страницы, не повторяем
	if (blocks.length && blocks[0][0] === 'h' && title && title.indexOf(blocks[0][1]) >= 0) blocks.shift()
	return { title, blocks }
}

export function plainTextBlocks(text) {
	return String(text)
		.split(/\n\s*\n/)
		.map((p) => collapse(p))
		.filter(Boolean)
		.map((p) => ['p', p])
}
