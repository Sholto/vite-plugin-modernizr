import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import modernizrPlugin from '../dist/index.js'

let directory
let server

before(async() => {
	directory = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'vite-plugin-modernizr-')))
	await fs.writeFile(path.join(directory, 'modernizr.json'), JSON.stringify({
		'options': ['setClasses'],
		'feature-detects': ['svg'],
	}))
	server = await createServer({
		root: directory,
		configFile: false,
		logLevel: 'silent',
		plugins: [modernizrPlugin()],
		server: { host: '127.0.0.1', port: 0 },
	})
	await server.listen()
})

after(async() => {
	await server?.close()
	await fs.rm(directory, { recursive: true, force: true })
})

async function requestVirtualModule(filename) {
	const { port } = server.httpServer.address()
	const filePath = path.join(directory, filename)
	const response = await fetch(`http://127.0.0.1:${port}/@id/virtual:modernizr:${filePath}:/modernizr`)
	return { status: response.status, body: await response.text() }
}

test('generates a Modernizr build from a config file', async() => {
	const { status, body } = await requestVirtualModule('modernizr.json')
	assert.equal(status, 200)
	assert.match(body, /export default root\.Modernizr/)
	assert.match(body, /addTest\('svg'/)
})
