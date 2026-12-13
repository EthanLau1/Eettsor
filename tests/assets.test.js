import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {asset} from '../app/assets.js'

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
