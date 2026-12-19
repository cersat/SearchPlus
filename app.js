import { openPhone, closePhone } from './utils/zos'

App({
	globalData: {
		messageBuilder: null,
		q: '',
		res: null,
		resY: 0,
		input: null,
		read: null,
		start: ''
	},
	onCreate(param) {
		// запуск из виджета: параметр приходит в App или в страницу, смотря по прошивке
		this.globalData.start = typeof param === 'string' ? param : param ? JSON.stringify(param) : ''
		openPhone(this.globalData)
	},
	onDestroy() {
		closePhone(this.globalData)
	}
})
