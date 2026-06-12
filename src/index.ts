import modernizr from 'modernizr'
import path from 'node:path'
import fs from 'node:fs/promises'
import { Plugin } from 'vite'

function accept(id: string): boolean {
	return id.endsWith('.modernizr.json')
		|| id.endsWith('/modernizr.json')
		|| id.endsWith('/modernizrrc')
}

interface Config {
	/** Whether to expose the global Modernizr */
	global: boolean
}

const defaultConfig: Config = {
	global: false,
}

const ID_PREFIX = 'virtual:modernizr:'
/** The suffix prevents our URL from being intercepted by other plugins if its path ends with something they match, such as .json */
const ID_SUFFIX = ':/modernizr'

export default function modernizrPlugin(pluginConfig: Config = defaultConfig): Plugin {
	return {
		name: 'vite-plugin-modernizr',
		enforce: 'pre',

		/* Handle virtual module loading for the Modernizr config */
		async resolveId(id, importer) {
			if (accept(id)) {
				if (importer) {
					return `${ID_PREFIX}${path.resolve(path.dirname(importer), id)}${ID_SUFFIX}`
				} else {
					return `${ID_PREFIX}${path.resolve(id)}${ID_SUFFIX}`
				}
			}
			return null
		},

		/* Generate Modernizr JS when a Modernizr config file is loaded */
		async load(id) {
			if (!id.startsWith(ID_PREFIX) || !id.endsWith(ID_SUFFIX)) {
				return
			}

			try {
				const configPath = id.substring(ID_PREFIX.length, id.length - ID_SUFFIX.length)
				const config = JSON.parse(await fs.readFile(configPath, 'utf-8'))
				config.scriptGlobalName = 'root'

				const modernizrJs = await new Promise((resolve, reject) => {
					modernizr.build(config, (result) => {
						if (result) {
							resolve(result)
						} else {
							reject(new Error('Failed to generate Modernizr build'))
						}
					})
				})

				let result = `const root = {}
${modernizrJs}
export default root.Modernizr;
`
				if (pluginConfig.global) {
					result += 'window.Modernizr = root.Modernizr;\n'
				}
				return result
			} catch (error) {
				throw new Error(`Failed to generate Modernizr build: ${error instanceof Error ? error.message : error}`)
			}
		},
	}
}
