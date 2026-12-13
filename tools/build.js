import { build } from 'esbuild'
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'

await mkdir('dist/web', { recursive: true })
await build({
  entryPoints: ['web/main.jsx'],
  outfile: 'dist/web/legacy.js',
  bundle: true,
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'inline',
  target: 'es2022',
})
for (const [file,target] of Object.entries({'index.html':'index.html','styles.css':'legacy.css','stage.js':'app.js','stage.css':'styles.css'}))
  await copyFile('web/'+file,'dist/web/'+target)
if (process.argv.includes('--worker')) {
  const text = (path) => readFile(path, 'utf8')
  const [page, script, style, legacy, classic] = await Promise.all(
    ['index.html', 'app.js', 'styles.css','legacy.js','legacy.css'].map((p) => text('dist/web/' + p)),
  )
  await build({
    entryPoints: ['app/cloud.js'],
    outfile: 'dist/server/index.js',
    format: 'esm',
    bundle: true,
    minify: true,
    target: 'es2022',
    legalComments: 'inline',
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
              JSON.stringify(style)+',legacy='+JSON.stringify(legacy)+',classic='+JSON.stringify(classic),
          }))
        },
      },
    ],
  })
  await mkdir('dist/drizzle', { recursive: true })
  await copyFile('drizzle/0000_sessions.sql', 'dist/drizzle/0000_sessions.sql')
}
