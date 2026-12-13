import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source = readFileSync(new URL('../web/stage.js', import.meta.url),'utf8')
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
    assert.match(html,i===6?/进入演练 · Try the demo/:/下一页 · Next/)
    assert.match(html,/Eettsor.*Ethan/)
  }
  assert.equal(render(''),render('#1'))
  assert.match(render('#3'),/接受 · 尚未确认/)
  assert.match(render('#4'),/Offline replay matched/)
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
