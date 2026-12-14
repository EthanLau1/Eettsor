import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {review,steps} from '../web/review-copy.js'
import {runInNewContext} from 'node:vm'
import {practice} from '../app/spending.js'

const source=buildSync({entryPoints:['web/deck.js'],bundle:true,write:false,globalName:'deck'}).outputFiles[0].text+'\ndeck.showDeck(document.getElementById("root"))'
function render(hash,search='') {
  const root = {}, location = {pathname:'/deck', search, hash}
  const browser = {history:{replaceState(){}},location,URLSearchParams,window:{scrollTo(){}},document:{documentElement:{},getElementById:()=>root}}
  runInNewContext(source,browser)
  return root.innerHTML
}
test('the public deck shows all six slides in Chinese and British English without a language parameter',()=>{
  for(let i=1;i<=6;i++){
    const html=render('#'+i)
    assert.match(html,/V17\.0/)
    assert.match(html,/workspace\?example=1/)
    assert.match(html,new RegExp('0'+i+' / 06'))
    for(const block of ['h1','p','b']){
      const parts=html.match(new RegExp('<'+block+'>.*?</'+block+'>','g'))||[]
      assert.equal(parts.length,block==='b'?3:1)
      for(const part of parts){
        assert.match(part,/<span lang="zh-CN">[^<]*[一-鿿]/)
        assert.match(part,/<span lang="en-GB">[^<]*[a-zA-Z]/)
      }
    }
    assert.match(html,/上一页 · Previous/)
    assert.match(html,i===6?/打开这笔订单 · Open this order/:/下一页 · Next/)
    assert.match(html,/Eettsor.*Ethan/)
  }
  assert.equal(render(''),render('#1'))
  for(let i=3;i<=6;i++){
    assert.ok(render('#'+i).includes('/?step=3&order='+review.order))
    assert.ok(render('#'+i,'?lang=en').includes('/?step=3&order='+review.order+'&lang=en'))
  }
  assert.match(render('#4','?lang=en'),/example=1&lang=en/)
})
test('single-language views keep the selected slide and link back to the paired view',()=>{
  for(const lang of ['zh','en']){
    const html=render('#4','?lang='+lang)
    assert.match(html,/href="\/deck#4"/)
    assert.match(html,/04 \/ 06/)
    assert.doesNotMatch(html,lang==='en'?/lang="zh-CN"/:/lang="en-GB"/)
  }
})

test('路演数字与个人演练一致 / slides match the personal ledger',()=>{
  const s=practice('personal',Date.now()+86400000)
  const r=s.requests.find(r=>r.status==='waiting')
  const metrics=i=>[...render('#'+i).matchAll(/<strong>([^<]+)<\/strong>/g)].map(m=>m[1])
  assert.match(render('#1'),new RegExp(r.origin))
  assert.deepEqual(metrics(3),[r.order,String(r.units),String(s.remaining)])
  assert.deepEqual(metrics(4),['0',String(r.units),String(s.remaining-r.units)])
  assert.deepEqual(metrics(5),[String(s.remaining-r.units),'0',String(s.remaining)])
  for(const [i,labels] of [ [review.wallet,review.import], [review.rule], [review.open,review.approve(r.units)], [review.stop], [review.zero,review.release], [review.trace,review.log] ].entries()){
    for(const word of [...steps,...labels].flat())assert.ok(render('#'+(i+1)).includes(word),word)
  }
})

test('文档与页面使用同一笔示例和操作名 / the guides use the same order and actions as the UI', async()=>{
  const {readFile}=await import('node:fs/promises')
  const personal=practice('personal',Date.now()+86400000)
  const pending=personal.requests.find(r=>r.status==='waiting')
  for(const path of ['README.md','tools/offline/README.md']){
    const guide=await readFile(new URL('../'+path,import.meta.url),'utf8')
    for(const term of [pending.order,String(personal.remaining),String(personal.remaining-pending.units),
      ...steps.flat(),...review.approve(pending.units),...review.stop,...review.zero,...review.release,...review.trace,...review.log,
      '/deck#1','127.0.0.1:4198']){
      assert.ok(guide.includes(term),path+' · '+term)
    }
    assert.doesNotMatch(guide,/127\.0\.0\.1:(4178|4188)/)
  }
})
