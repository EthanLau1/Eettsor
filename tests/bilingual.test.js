import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { services } from '../app/services.js'

const source = file => readFileSync(new URL('../web/'+file,import.meta.url),'utf8')
test('工作区导航跟随语言并保留查询和页码 / persistent navigation follows repeated language changes',async()=>{
  const script=(await build({entryPoints:['web/language.js'],bundle:true,globalName:'ui',write:false})).outputFiles[0].text
  const location=new URL('https://demo.test/workspace?view=team'), lang={isConnected:true,focus(){}}
  const links=['/?records=gateway&view=team','/deck#3','/?handover=1'].map(raw=>({
    raw,get pathname(){return new URL(this.href).pathname},
    get href(){return new URL(this.raw,location).href},set href(value){this.raw=value}
  }))
  const document={documentElement:{},querySelector:()=>({}),getElementById:id=>id==='lang'?lang:null,
    querySelectorAll:()=>links.filter(link=>link.raw.startsWith('/'))}
  const context={location,document,URL,history:{replaceState:(_,__,url)=>location.href=url}}
  runInNewContext(script,context)
  const paint=()=>context.ui.languageButton(paint)
  paint()
  for(const expected of ['en',null,'en']){
    lang.onclick({stopPropagation(){}})
    for(const link of links) assert.equal(new URL(link.href).searchParams.get('lang'),expected)
    assert.equal(new URL(links[0].href).searchParams.get('view'),'team')
    assert.equal(new URL(links[0].href).searchParams.get('records'),'gateway')
    assert.equal(new URL(links[1].href).hash,'#3')
  }
})

test('V12 · 保留旧报告与双语状态 / preserve the captured bilingual inspection across refresh',async()=>{
  const script=(await build({entryPoints:['web/inspection.js'],bundle:true,globalName:'ui',write:false,
    target:'es2022'})).outputFiles[0].text
  const context={location:new URL('https://example.test/workspace'),URL,TextEncoder,Uint8Array,TextDecoder,
    fetch(){assert.fail('an inspection must not fetch')}}
  runInNewContext(script,context)
  const data={agents:[{id:'B',name:'Private display name'}],orders:[
    {...services[0],order:'example',origin:'A',handler:'B',status:'pending',units:1,at:1}
  ]}
  const at='2026-12-01T12:00:00Z'
  const saved=context.ui.capture(data,at,{order:'example'},at)
  const before=JSON.stringify(saved.report)
  assert.equal(saved.changed(structuredClone(data)),false)
  const {readable}=saved.report.items[0]
  assert.match(readable.zh,/请指定人确认接手/)
  assert.match(readable['en-GB'],/Ask the handler to confirm acceptance/)
  data.orders[0].handler='owner'
  assert.equal(saved.changed(data),true)
  assert.equal(JSON.stringify(saved.report),before)
  assert.doesNotMatch(before,/Private display name/)
  assert.notEqual(context.ui.capture(data,at,{order:'example'},at).report.snapshotId,saved.report.snapshotId)
})
test('all three MVP entry points include the shared British English switch',()=>{
  for(const file of ['workspace.js','audit.js','stage.js']){
    assert.match(source(file),/languageButton\(/,file)
    assert.match(source(file),/tr\("[^"]*[一-龥][^"]*","[A-Za-z]/,file)
  }
})

test('the dashboard switches in place, preserving records and open details', async()=>{
  const script = (await build({entryPoints:['web/stage.js'],inject:['web/language.js'],bundle:true,write:false,target:'es2022'})).outputFiles[0].text
  for(const lang of ['zh','en']){
    const elements = {root:{}}, details={open:true}, nav={append(b){elements.lang=b}}
    let calls=0
    const document={
      documentElement:{}, getElementById:id=>elements[id], createElement:()=>({focus(){}}),
      querySelector:q=>q==='header nav'?nav:q==='details'?details:{appendChild:x=>x}, querySelectorAll:()=>[]
    }
    elements.root.querySelector=()=>details
    const state={orders:[{id:'X',status:'pending'},{id:'Y',status:'pending'}],events:['A 已签发 X、Y，均未收到响应'],race:{baseline:{score:0}}}
    for(const k of ['sender','reviewer']) state.race[k]={jobs:[],hits:[]}
    const location=new URL('https://example.test/?handover=1&lang='+lang)
    runInNewContext(script,{URL,document,location,history:{replaceState(_,__,url){location.href=url}},fetch:async()=>{calls++;return {ok:true,json:async()=>state}}})
    await new Promise(resolve=>setImmediate(resolve))
    for(const english of [lang==='en',lang!=='en']){
      assert.equal(document.documentElement.lang,english?'en-GB':'zh-CN')
      assert.equal(elements.lang.textContent,english?'中文':'English (UK)')
      assert.match(elements.root.innerHTML,english?/Agent handover/:/Agent 交接工作台/)
      assert.equal(details.open,true)
      assert.equal(location.searchParams.get('lang'),english?'en':'zh')
      elements.lang.onclick({stopPropagation(){}})
    }
    assert.equal(calls,1)
  }
})
