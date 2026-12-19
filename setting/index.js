// настройки в приложении Zepp: только выбор поисковика
const TEXT = {
	ru: { engine: 'Поисковик', hint: 'Поиск идёт прямо с телефона, без своего сервера.' },
	en: { engine: 'Search engine', hint: 'Searches go straight from the phone, without a server of their own.' }
}

const ENGINES = [
	{ id: 'ddg', name: 'DuckDuckGo' },
	{ id: 'google', name: 'Google' }
]

AppSettingsPage({
	build(props) {
		const st = props.settingsStorage
		const tx = TEXT[st.getItem('lang') === 'ru' ? 'ru' : 'en']
		const cur = st.getItem('engine') === 'google' ? 'google' : 'ddg'
		const options = ENGINES.map((e) => {
			const on = e.id === cur
			return Button({
				label: (on ? '● ' : '○ ') + e.name,
				style: {
					fontSize: '16px',
					borderRadius: '24px',
					background: on ? '#ffffff' : '#1c1c1e',
					color: on ? '#000000' : '#ffffff',
					border: '1px solid #3a3a3c',
					marginBottom: '10px',
					width: '100%'
				},
				onClick: () => st.setItem('engine', e.id)
			})
		})
		// тёмная страница, как и приложение на часах
		return View({ style: { padding: '16px', background: '#000000', minHeight: '100vh' } }, [
			Text({ style: { fontSize: '18px', fontWeight: 'bold', marginBottom: '12px', color: '#ffffff' } }, tx.engine),
			View({}, options),
			Text({ style: { fontSize: '13px', color: '#8e8e93', marginTop: '8px' } }, tx.hint)
		])
	}
})
