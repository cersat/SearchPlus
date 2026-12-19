// маленький терпимый к ошибкам разборщик HTML для телефонной части: в side service нет DOMParser.
// Узел: { tag, attrs, kids, parent } или текст { text }

const VOID = {}
'area base br col embed hr img input link meta param source track wbr keygen'.split(' ').forEach((t) => (VOID[t] = 1))

// содержимое этих тегов не размечено, его ищем до закрывающего тега
const RAW = { script: 1, style: 1, textarea: 1, title: 1, xmp: 1 }

// открытие тега закрывает незакрытый такой же или соседний (как делает браузер)
const CLOSES = {
	p: 'p',
	li: 'li',
	dt: 'dt dd',
	dd: 'dt dd',
	tr: 'tr td th',
	td: 'td th',
	th: 'td th',
	option: 'option'
}
const BLOCK_CLOSES_P = {}
'address article aside blockquote details div dl fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr main menu nav ol p pre section table ul'
	.split(' ')
	.forEach((t) => (BLOCK_CLOSES_P[t] = 1))

const NAMED = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	ensp: ' ',
	emsp: ' ',
	thinsp: ' ',
	shy: '',
	zwnj: '',
	zwj: '',
	mdash: '—',
	ndash: '–',
	minus: '−',
	laquo: '«',
	raquo: '»',
	lsquo: '‘',
	rsquo: '’',
	sbquo: '‚',
	ldquo: '“',
	rdquo: '”',
	bdquo: '„',
	hellip: '…',
	middot: '·',
	bull: '•',
	copy: '©',
	reg: '®',
	trade: '™',
	deg: '°',
	times: '×',
	divide: '÷',
	plusmn: '±',
	euro: '€',
	pound: '£',
	yen: '¥',
	cent: '¢',
	sect: '§',
	para: '¶',
	larr: '←',
	rarr: '→',
	uarr: '↑',
	darr: '↓',
	frac12: '½',
	frac14: '¼',
	frac34: '¾',
	sup2: '²',
	sup3: '³',
	micro: 'µ',
	prime: '′',
	Prime: '″',
	iexcl: '¡',
	iquest: '¿'
}

export function decodeEntities(s) {
	if (s.indexOf('&') < 0) return s
	return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);?/g, (m, e) => {
		if (e[0] === '#') {
			const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
			if (!code || code > 0x10ffff) return m
			try {
				return String.fromCodePoint(code)
			} catch (err) {
				return m
			}
		}
		return NAMED[e] !== undefined ? NAMED[e] : m
	})
}

function parseAttrs(src) {
	const attrs = {}
	const re = /([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
	let m
	while ((m = re.exec(src))) {
		const v = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : ''
		attrs[m[1].toLowerCase()] = decodeEntities(v)
	}
	return attrs
}

export function parseHtml(src) {
	src = String(src || '')
	const lower = src.toLowerCase()
	const root = { tag: '#root', attrs: {}, kids: [], parent: null }
	let cur = root
	const n = src.length
	const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/y
	let i = 0

	const addText = (t) => {
		if (!t) return
		cur.kids.push({ text: decodeEntities(t) })
	}

	const isOpen = (tag) => {
		for (let x = cur; x && x !== root; x = x.parent) if (x.tag === tag) return x
		return null
	}

	const closeTo = (node) => {
		cur = node.parent || root
	}

	while (i < n) {
		const lt = src.indexOf('<', i)
		if (lt < 0) {
			addText(src.slice(i))
			break
		}
		if (lt > i) addText(src.slice(i, lt))
		if (src.startsWith('<!--', lt)) {
			const e = src.indexOf('-->', lt + 4)
			i = e < 0 ? n : e + 3
			continue
		}
		const c1 = src[lt + 1]
		if (c1 === '!' || c1 === '?') {
			const e = src.indexOf('>', lt)
			i = e < 0 ? n : e + 1
			continue
		}
		tagRe.lastIndex = lt
		const m = tagRe.exec(src)
		if (!m) {
			addText('<')
			i = lt + 1
			continue
		}
		i = tagRe.lastIndex
		const tag = m[2].toLowerCase()
		if (m[1]) {
			const open = isOpen(tag)
			if (open) closeTo(open)
			continue
		}
		// автоматическое закрытие
		if (CLOSES[tag]) {
			const names = CLOSES[tag].split(' ')
			for (let x = cur; x && x !== root; x = x.parent) {
				if (names.indexOf(x.tag) >= 0) {
					closeTo(x)
					break
				}
				if (x.tag === 'ul' || x.tag === 'ol' || x.tag === 'table' || x.tag === 'dl' || x.tag === 'div' || x.tag === 'select') break
			}
		}
		if (BLOCK_CLOSES_P[tag] && cur.tag === 'p') closeTo(cur)
		const node = { tag, attrs: parseAttrs(m[3]), kids: [], parent: cur }
		cur.kids.push(node)
		if (RAW[tag]) {
			let e = lower.indexOf('</' + tag, i)
			if (e < 0) e = n
			const raw = src.slice(i, e)
			if (tag === 'title' || tag === 'textarea') node.kids.push({ text: decodeEntities(raw) })
			else node.raw = raw
			const gt = src.indexOf('>', e)
			i = gt < 0 ? n : gt + 1
			continue
		}
		if (!VOID[tag] && !/\/\s*$/.test(m[3])) cur = node
	}
	return root
}

export function hasClass(node, c) {
	const v = node.attrs && node.attrs.class
	if (!v) return false
	return (' ' + v.replace(/\s+/g, ' ') + ' ').indexOf(' ' + c + ' ') >= 0
}

export function walk(node, fn) {
	if (fn(node) === false) return
	if (node.kids) for (let i = 0; i < node.kids.length; i++) walk(node.kids[i], fn)
}

export function findAll(node, pred) {
	const out = []
	walk(node, (x) => {
		if (x.tag && pred(x)) out.push(x)
	})
	return out
}

export function find(node, pred) {
	let res = null
	walk(node, (x) => {
		if (res) return false
		if (x.tag && pred(x)) {
			res = x
			return false
		}
	})
	return res
}

const INLINE_SKIP = { script: 1, style: 1, noscript: 1, template: 1, svg: 1 }
const BREAK = {}
'address article aside blockquote br dd div dl dt figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table td th tr ul'
	.split(' ')
	.forEach((t) => (BREAK[t] = 1))

export function collapse(s) {
	return String(s)
		.replace(/[\s\u00a0\u200b]+/g, ' ')
		.trim()
}

// текст узла одной строкой
export function textOf(node) {
	const parts = []
	walk(node, (x) => {
		if (x.text !== undefined) {
			parts.push(x.text)
			return
		}
		if (INLINE_SKIP[x.tag]) return false
		if (BREAK[x.tag]) parts.push(' ')
	})
	return collapse(parts.join(''))
}
