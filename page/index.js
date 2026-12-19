import { hideStatusBar } from '../utils/zos'
import { Layer } from '../utils/ui'
import { drawHome } from '../utils/home'
import { askQuery, askVoice, gd } from '../utils/nav'

Page({
	onInit(param) {
		// из виджета: сразу открыть клавиатуру или голосовой ввод
		const g = gd()
		const p = (typeof param === 'string' ? param : param ? JSON.stringify(param) : '') + ' ' + (g.start || '')
		g.start = ''
		this.start = /voice/.test(p) ? 'voice' : /kb/.test(p) ? 'kb' : ''
	},

	build() {
		hideStatusBar()
		this.layer = new Layer()
		drawHome(
			this.layer,
			() => askQuery('home', ''),
			() => askVoice('home')
		)
		if (this.start) {
			const s = this.start
			this.start = ''
			setTimeout(() => (s === 'voice' ? askVoice('home') : askQuery('home', '')), 150)
		}
	}
})
