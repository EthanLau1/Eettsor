import { build } from 'esbuild'
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'

await mkdir('dist/web', { recursive: true })
await build({
  entryPoints: ['web/main.jsx'],
  outfile: 'dist/web/app.js',
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  target: 'es2022',
})
await Promise.all(['index.html', 'styles.css'].map((f) => copyFile('web/' + f, 'dist/web/' + f)))
if (process.argv.includes('--worker')) {
  const text = (path) => readFile(path, 'utf8')
  const [page, script, style] = await Promise.all(
    ['index.html', 'app.js', 'styles.css'].map((p) => text('dist/web/' + p)),
  )
  const deck = process.env.PRESENTATION_PATH ? await text(process.env.PRESENTATION_PATH) : ''
  await build({
    entryPoints: ['app/cloud.js'],
    outfile: 'dist/server/index.js',
    format: 'esm',
    bundle: true,
    minify: true,
    target: 'es2022',
    legalComments: 'inline',
    define: { DECK_HTML: JSON.stringify(deck) },
    plugins: [
      {
        name: 'web',
        setup(b) {
          b.onResolve({ filter: /^virtual:web$/ }, () => ({ path: 'assets', namespace: 'embedded' }))
          b.onLoad({ filter: /.*/, namespace: 'embedded' }, () => ({
            contents:
              'export const page=' +
              JSON.stringify(page) +
              ',script=' +
              JSON.stringify(script) +
              ',style=' +
              JSON.stringify(style),
          }))
        },
      },
    ],
  })
  await mkdir('dist/drizzle', { recursive: true })
  await copyFile('drizzle/0000_sessions.sql', 'dist/drizzle/0000_sessions.sql')
}
