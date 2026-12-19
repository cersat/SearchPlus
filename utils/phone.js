// запросы к телефонной части; ответ всегда объект { ok, ... } или { ok: false, err }
import { phoneConnected } from './zos'
import { getLang } from './i18n'
import { gd } from './nav'

export function ask(obj, timeout) {
	const mb = gd().messageBuilder
	if (!mb || !phoneConnected()) return Promise.resolve({ ok: false, err: 'noLink' })
	try {
		return mb
			.request(Object.assign({ lang: getLang() }, obj), { timeout: timeout || 30000 })
			.then((res) => (res && res.result) || { ok: false, err: 'timeout' })
			.catch((e) => ({ ok: false, err: /time/i.test(String(e && e.message)) ? 'timeout' : 'noLink' }))
	} catch (e) {
		return Promise.resolve({ ok: false, err: 'noLink' })
	}
}
