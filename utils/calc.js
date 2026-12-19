// быстрый ответ-калькулятор: если запрос — арифметическое выражение, считаем его прямо на часах.
// Поддерживаются + - * / ^ %, скобки, факториал !, √, sqrt, sin, cos, tan, asin, acos, atan,
// ln, log (десятичный), abs, round, floor, ceil, константы pi (π) и e, умножение без знака: 2pi, 3(4+5)

const FUNCS = {
	sqrt: Math.sqrt,
	sin: Math.sin,
	cos: Math.cos,
	tan: Math.tan,
	tg: Math.tan,
	asin: Math.asin,
	acos: Math.acos,
	atan: Math.atan,
	ln: Math.log,
	log: (x) => Math.log(x) / Math.LN10,
	lg: (x) => Math.log(x) / Math.LN10,
	abs: Math.abs,
	round: Math.round,
	floor: Math.floor,
	ceil: Math.ceil,
	exp: Math.exp
}

const CONSTS = { pi: Math.PI, 'π': Math.PI, e: Math.E }

function normalize(s) {
	return String(s)
		.toLowerCase()
		.replace(/[×·∙]/g, '*')
		.replace(/(\d|\))\s*[xх]\s*(?=\d|\(|\.)/g, '$1*')
		.replace(/[÷:]/g, '/')
		.replace(/[−–—]/g, '-')
		.replace(/\*\*/g, '^')
		.replace(/(\d),(\d)/g, '$1.$2')
		.replace(/=\s*$/, '')
		.trim()
}

function tokenize(s) {
	const out = []
	let i = 0
	while (i < s.length) {
		const c = s[i]
		if (c === ' ') {
			i++
			continue
		}
		const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(s.slice(i))
		if (num && /[\d.]/.test(c)) {
			out.push({ k: 'n', v: parseFloat(num[0]) })
			i += num[0].length
			continue
		}
		const word = /^(π|[a-z]+)/.exec(s.slice(i))
		if (word) {
			const w = word[0]
			if (FUNCS[w]) out.push({ k: 'f', v: w })
			else if (CONSTS[w] !== undefined) out.push({ k: 'n', v: CONSTS[w], c: true })
			else return null
			i += w.length
			continue
		}
		if ('+-*/^%!()√'.indexOf(c) >= 0) {
			out.push({ k: 'o', v: c })
			i++
			continue
		}
		return null
	}
	return out
}

// рекурсивный спуск: expr = term {(+|-) term}; term = unary {(*|/|неявное) unary}; unary = -unary | power;
// power = postfix [^ unary]; postfix = primary {! | %}; primary = число | (expr) | функция primary | √ primary
function parse(tokens) {
	let p = 0
	const peek = () => tokens[p]
	const isOp = (v) => peek() && peek().k === 'o' && peek().v === v

	function primary() {
		const tk = peek()
		if (!tk) throw new Error('end')
		if (tk.k === 'n') {
			p++
			return tk.v
		}
		if (tk.k === 'f') {
			p++
			return FUNCS[tk.v](power())
		}
		if (isOp('√')) {
			p++
			return Math.sqrt(power())
		}
		if (isOp('(')) {
			p++
			const v = expr()
			if (isOp(')')) p++
			return v
		}
		throw new Error('bad')
	}

	function postfix() {
		let v = primary()
		for (;;) {
			if (isOp('!')) {
				p++
				v = fact(v)
			} else if (isOp('%')) {
				p++
				v = v / 100
			} else break
		}
		return v
	}

	function power() {
		const b = postfix()
		if (isOp('^')) {
			p++
			return Math.pow(b, unary())
		}
		return b
	}

	function unary() {
		if (isOp('-')) {
			p++
			return -unary()
		}
		if (isOp('+')) {
			p++
			return unary()
		}
		return power()
	}

	function startsOperand() {
		const tk = peek()
		return !!tk && (tk.k === 'n' || tk.k === 'f' || (tk.k === 'o' && (tk.v === '(' || tk.v === '√')))
	}

	function term() {
		let v = unary()
		for (;;) {
			if (isOp('*')) {
				p++
				v *= unary()
			} else if (isOp('/')) {
				p++
				v /= unary()
			} else if (startsOperand()) {
				v *= unary()
			} else break
		}
		return v
	}

	function expr() {
		let v = term()
		for (;;) {
			if (isOp('+')) {
				p++
				v += term()
			} else if (isOp('-')) {
				p++
				v -= term()
			} else break
		}
		return v
	}

	const v = expr()
	if (p !== tokens.length) throw new Error('rest')
	return v
}

function fact(n) {
	if (n < 0 || n !== Math.floor(n) || n > 170) return NaN
	let r = 1
	for (let i = 2; i <= n; i++) r *= i
	return r
}

export function formatNumber(v, lang) {
	let s
	if (v !== 0 && (Math.abs(v) >= 1e15 || Math.abs(v) < 1e-9)) {
		s = v.toExponential(9).replace(/\.?0+e/, 'e')
	} else {
		s = String(parseFloat(v.toPrecision(12)))
	}
	return lang === 'ru' ? s.replace('.', ',') : s
}

// { expr, value } или null, если запрос — не выражение
export function calculate(query, lang) {
	const s = normalize(query)
	if (!s || s.length > 80) return null
	const tokens = tokenize(s)
	if (!tokens || !tokens.length) return null
	// нужно хотя бы одно действие: одиночное число или слово «e» калькулятором не считаем
	const nums = tokens.filter((tk) => tk.k === 'n').length
	let acts = tokens.filter((tk) => tk.k === 'f' || (tk.k === 'o' && tk.v !== '(' && tk.v !== ')')).length
	// 2pi — умножение без знака на константу
	if (nums > 1 && tokens.some((tk) => tk.c)) acts++
	if (!acts || !nums) return null
	if (acts === 1 && tokens.length === 2 && tokens[0].k === 'o' && tokens[0].v === '-') return null
	let v
	try {
		v = parse(tokens)
	} catch (e) {
		return null
	}
	if (typeof v !== 'number' || !isFinite(v)) return null
	return { expr: String(query).trim().replace(/=\s*$/, '').trim(), value: formatNumber(v, lang) }
}
