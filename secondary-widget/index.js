// виджет (Bip 6 и Active 2): поле поиска и микрофон открывают приложение сразу на вводе запроса
import { hideStatusBar, launchSelf } from '../utils/zos'
import { Layer } from '../utils/ui'
import { drawHome } from '../utils/home'

SecondaryWidget({
	build() {
		hideStatusBar()
		drawHome(
			new Layer(),
			() => launchSelf('kb'),
			() => launchSelf('voice')
		)
	}
})
