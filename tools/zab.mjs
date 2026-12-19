// сборка одного .zab на все часы для GitHub Actions: zeus build спрашивает, какие часы собирать,
// в списке уже отмечены все — скрипт дожидается вопроса и подтверждает выбор
// node tools/zab.mjs <куда положить .zab>
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2]
if (!out) {
	console.error('usage: node tools/zab.mjs <out.zab>')
	process.exit(2)
}
fs.rmSync('dist', { recursive: true, force: true })

const zeus = spawn('zeus', ['build'], { stdio: ['pipe', 'pipe', 'inherit'], shell: process.platform === 'win32' })
let answered = false
let log = ''
const timer = setTimeout(() => {
	console.error('zeus build: время вышло')
	zeus.kill('SIGKILL')
}, 10 * 60 * 1000)

zeus.stdout.on('data', (d) => {
	process.stdout.write(d)
	log += d.toString()
	if (!answered && /Which targets/i.test(log)) {
		answered = true
		zeus.stdin.write('\r\n')
	}
})

zeus.on('close', (code) => {
	clearTimeout(timer)
	const zab = fs.existsSync('dist') ? fs.readdirSync('dist').filter((f) => f.endsWith('.zab')) : []
	if (code !== 0 || zab.length !== 1) {
		console.error('zeus build завершился с кодом ' + code + ', .zab: ' + zab.length)
		process.exit(1)
	}
	fs.copyFileSync(path.join('dist', zab[0]), out)
	console.log('\n' + out)
})
