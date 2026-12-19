// строки интерфейса: русский, если часы на русском, иначе английский
const S = {
	ru: {
		search: 'Поиск',
		find: 'Найти',
		searching: 'Ищу…',
		loading: 'Загружаю…',
		more: 'Ещё',
		noMore: 'Больше результатов нет',
		noLink: 'Нет связи с телефоном',
		timeout: 'Телефон не ответил',
		net: 'Телефон не смог открыть сайт',
		http: 'Сайт ответил ошибкой',
		captcha: 'попросил проверку «я не робот». Попробуй позже или выбери другой поисковик в настройках приложения в Zepp',
		jsOnly: 'Google не отдал результаты без JavaScript. Выбери DuckDuckGo в настройках приложения в Zepp',
		googleOdd: 'Google ответил страницей без результатов. Выбери DuckDuckGo в настройках приложения в Zepp',
		empty: 'Ничего не найдено',
		notText: 'Это не текстовая страница',
		noText: 'На странице не нашлось текста',
		voiceNo: 'Голос недоступен',
		engine: 'Поисковик',
		retry: 'Повторить'
	},
	en: {
		search: 'Search',
		find: 'Go',
		searching: 'Searching…',
		loading: 'Loading…',
		more: 'More',
		noMore: 'No more results',
		noLink: 'No connection to the phone',
		timeout: 'The phone did not respond',
		net: 'The phone could not open the site',
		http: 'The site returned an error',
		captcha: 'asked for a "not a robot" check. Try again later or pick another engine in the app settings in Zepp',
		jsOnly: 'Google returned no results without JavaScript. Pick DuckDuckGo in the app settings in Zepp',
		googleOdd: 'Google returned a page without results. Pick DuckDuckGo in the app settings in Zepp',
		empty: 'Nothing found',
		notText: 'This is not a text page',
		noText: 'No text found on the page',
		voiceNo: 'Voice not available',
		engine: 'Search engine',
		retry: 'Retry'
	}
}

let lang = 'en'

export function setLang(l) {
	lang = l === 'ru' ? 'ru' : 'en'
}

export function getLang() {
	return lang
}

export function t(key) {
	return S[lang][key] || S.en[key] || key
}

export const ENGINES = { ddg: 'DuckDuckGo', google: 'Google' }
