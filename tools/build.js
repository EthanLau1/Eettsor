import {build} from 'esbuild'
import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises'

const read = name => readFile('web/'+name,'utf8')
const base = await read('stage.css')
const files = {'/index.html':await read('index.html'), '/styles.css':base, '/app.js':(await build({entryPoints:['web/stage.js'],inject:['web/language.js'],bundle:true,write:false,target:'es2022'})).outputFiles[0].text}
files['/scale.js']=(await build({entryPoints:['web/scale.js'],bundle:true,write:false,target:'es2022'})).outputFiles[0].text
for (const name of ['audit','workspace']) {
  const result = await build({entryPoints:['web/'+name+'.js'], bundle:true, write:false, target:'es2022'})
  files['/'+name+'.js'] = result.outputFiles[0].text
  const extra = await read(name+'.css').catch(e=>{ if(e.code==='ENOENT') return ''; throw e })
  files['/'+name+'.css'] = base+'\n'+extra
}
await mkdir('dist/web',{recursive:true})
for (const [path,content] of Object.entries(files)) await writeFile('dist/web'+path,content)
if (process.argv.includes('--worker')) {
  await build({entryPoints:['app/cloud.js'],outfile:'dist/server/index.js',format:'esm',bundle:true,
    minify:true,target:'es2022',legalComments:'inline',define:{WEB_FILES:JSON.stringify(files)}})
  await mkdir('dist/drizzle',{recursive:true})
  await copyFile('drizzle/0000_sessions.sql','dist/drizzle/0000_sessions.sql')
}
