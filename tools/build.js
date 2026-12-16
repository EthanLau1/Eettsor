import { build, transform } from 'esbuild'
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { brotliCompressSync } from 'node:zlib'
import { webFiles } from '../app/assets.js'

const options={target:'es2022',minify:true,charset:'utf8',legalComments:'inline'}
const bundle={...options,bundle:true}
const script=async entry=>(await build({...bundle,write:false,...entry})).outputFiles[0].text
const read=name=>readFile('web/'+name,'utf8')
const base=await read('stage.css')
const files={'/index.html':await read('index.html'),'/wallet.jpg':await readFile('web/wallet.jpg','base64')}
for(const name of ['app','scale','audit','workspace']){
  files['/'+name+'.js']=await script({entryPoints:['web/'+(name==='app'?'stage':name)+'.js']})
}
for(const name of ['base','styles','audit','workspace']){
  const css=name==='base'?base:await read((name==='styles'?'home':name)+'.css')
  files['/'+name+'.css']=(await transform(css,{...options,loader:'css'})).code
}
await mkdir('dist/web',{recursive:true})
for(const name of webFiles)await writeFile('dist/web/'+name,files['/'+name],name.endsWith('.jpg')?'base64':'utf8')

if(process.argv.includes('--offline')){
  const deck=await script({stdin:{contents:"import {showDeck} from './web/deck.js';showDeck(document.getElementById('root'),true)",resolveDir:process.cwd()}})
  await writeFile('dist/deck.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gamma Exit · 双语演示 / Bilingual slides</title><style>${base}</style></head><body><div id="root"></div><script>${deck}</script></body></html>`)
  const node={...bundle,platform:'node',format:'esm',target:'node24'}
  // Only static assets are packed. The server remains ordinary ESM. 仅压缩静态资源。
  const web=brotliCompressSync(JSON.stringify(files)).toString('base64')
  await build({...node,entryPoints:['server.js'],outfile:'dist/standalone.mjs',
    banner:{js:'// 由 tools/build.js --offline 生成。Generated from server.js, app/ and web/. See tools/offline/THIRD-PARTY-LICENSES.txt.'},
    define:{'process.env.GE_ENGINE':'"edge"',EMBEDDED_WEB:JSON.stringify(web)}})
  await build({...node,entryPoints:['tools/inspect-handover.mjs'],outfile:'dist/offline/inspect-handover.mjs'})
  await copyFile('dist/standalone.mjs','dist/offline/mvp.mjs')
  for(const name of ['README.md','THIRD-PARTY-LICENSES.txt'])await copyFile('tools/offline/'+name,'dist/offline/'+name)
  await copyFile('Gamma-Exit-Deck.pdf','dist/offline/Gamma-Exit-Deck.pdf')
  await copyFile('tests/fixtures/handover/history.json','dist/offline/history.json')
}
if(process.argv.includes('--worker')){
  await build({...bundle,entryPoints:['app/cloud.js'],outfile:'dist/server/index.js',format:'esm',define:{WEB_FILES:JSON.stringify(files)}})
  await mkdir('dist/drizzle',{recursive:true})
  await copyFile('drizzle/0000_sessions.sql','dist/drizzle/0000_sessions.sql')
}
