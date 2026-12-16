import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {asset,assets,webFiles} from '../app/assets.js'
import {build} from 'esbuild'
import * as native from '../app/node-digests.js'
import * as portable from '../app/digests.js'

const files={'/index.html':readFileSync(new URL('../web/index.html',import.meta.url),'utf8')}
for(const key of ['app.js','styles.css','audit.js','audit.css','workspace.js','workspace.css']) files['/'+key]=key
const serve=(path,method='GET')=>asset(new Request('https://demo.test'+path,{method}),files)
test('only load the assets for the requested surface, retain stage links',async()=>{
  for(const [path,name] of Object.entries({'/':'app','/deck':'app','/deck/':'app','/audit':'audit','/?stage=1':'audit','/workspace':'workspace'})){
    const res=serve(path), html=await res.text()
    const [,nonce,js]=html.match(/<script nonce="([^"]+)" defer src="([^"]+)"/)
    const [,css]=html.match(/rel="stylesheet" href="([^"]+)"/)
    assert.ok(res.headers.get('content-security-policy').includes("'nonce-"+nonce+"'"))
    assert.equal(js,'/'+name+'.js')
    assert.equal(css,name==='app'?'/styles.css':'/'+name+'.css')
    assert.equal(serve(css).status,200)
    assert.equal(serve(js).status,200)
  }
  assert.equal(serve('/legacy.js').status,404)
  assert.equal(serve('/audit','POST').status,405)
  assert.equal(await serve('/workspace','HEAD').text(),'')
})

test('离线与云端共用同一张原图和基础样式 / shared CSS and byte-exact images',async()=>{
  const original=readFileSync(new URL('../web/wallet.jpg',import.meta.url))
  assert.equal(new Set(webFiles).size,webFiles.length)
  for(const file of ['base.css','wallet.jpg','scale.js'])assert.ok(webFiles.includes(file))
  for(const path of ['/','/deck#1','/workspace','/audit']){
    assert.match(await serve(path).text(),/<link href="\/base.css" rel="stylesheet">/)
  }
  for(const photo of [original,original.toString('base64')]){
    const get=assets({'/wallet.jpg':photo})
    for(const method of ['GET','HEAD']){
      const res=get(new Request('https://demo.test/wallet.jpg',{method}))
      assert.equal(res.headers.get('content-type'),'image/jpeg')
      assert.deepEqual(Buffer.from(await res.arrayBuffer()),method==='GET'?original:Buffer.alloc(0))
    }
  }
})

test('两端摘要逐字节一致 / native and portable digests agree',()=>{
  for(const text of ['', 'GX-P-103', '费用为零 · £0.00', 'x'.repeat(4097)]){
    const bytes=new TextEncoder().encode(text)
    for(const method of ['sha256','blake2b'])assert.deepEqual(new Uint8Array(native[method](bytes)),portable[method](bytes))
    assert.equal(native.textDigest(text),portable.textDigest(text))
  }
})

test('核账不再加载签名演练与旧账本 / reconciliation stays independent of the signature demo',async()=>{
  for(const [entry,max] of [['spending',4],['replay',4],['local',5]]){
    const result=await build({entryPoints:['app/'+entry+'.js'],bundle:true,format:'esm',platform:'node',write:false,metafile:true})
    const inputs=Object.keys(result.metafile.inputs)
    assert.ok(inputs.length<=max,inputs.join(', '))
    for(const name of ['flow','ledger','review','workspace'])assert.ok(!inputs.includes('app/'+name+'.js'))
  }
})
