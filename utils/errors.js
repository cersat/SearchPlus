import { t, ENGINES } from './i18n'

export function errorText(r) {
	const err = (r && r.err) || 'noLink'
	if (err === 'captcha') return (ENGINES[r.engine] || ENGINES[r.e] || 'DuckDuckGo') + ' ' + t('captcha')
	if (err === 'js' || err === 'google') return t(err === 'js' ? 'jsOnly' : 'googleOdd') + (r.info ? ' (' + r.info + ')' : '')
	if (err === 'http') return t('http') + (r.status ? ' (' + r.status + ')' : '')
	return t(err)
}
