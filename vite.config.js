import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = [
  'three',
  '@fontsource/lilita-one',
  '@fontsource-variable/space-grotesk',
  'peerjs',
  'qrcode',
]
  .map((name) =>
    readFileSync(`node_modules/${name}/${name === 'qrcode' ? 'license' : 'LICENSE'}`, 'utf8'),
  )
  .join('\n\n')

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'include-third-party-notices',
      transformIndexHtml(html) {
        return html.replace('</body>', () => `<!--\n${notices}\n-->\n</body>`)
      },
    },
  ],
  build: { target: 'esnext' },
})
