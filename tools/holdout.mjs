// Independent labels from fixtures.py. External strategies may submit an array of
// verdicts in original order / 可传入外部策略按原单顺序生成的判断数组。
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {decide} from '../app/race.js'
import assert from 'node:assert/strict'
const [, ,dir,external]=process.argv
const rows=f=>readFileSync(join(dir,f+'.ndjson'),'utf8').trim().split('\n').map(s=>JSON.parse(s))
const input=rows('inputs').map(([i,,,,bills])=>({rid:'r'+i,key:'order'+i,
  bills:bills.length?bills.map(([revision,charge])=>({rid:'r'+i,revision,charge})):null}))
const answer=rows('truth').map(([,kind])=>kind==='conflict'?'dispute':kind==='missing'?'hold':'clear')
const report={}
for(const policy of ['proof','mistake','dispute','baseline',...(external?['external']:[])]){
  const start=performance.now()
  const verdicts=policy==='external'?JSON.parse(readFileSync(external)):input.map(e=>decide(policy,e))
  const milliseconds=performance.now()-start
  assert.equal(verdicts.length,answer.length)
  const result={milliseconds,total:answer.length,wrongRelease:0,falseFreeze:0,otherErrors:0,examples:[]}
  for(const [i,actual] of verdicts.entries()){
    assert(['clear','hold','dispute'].includes(actual))
    if(actual===answer[i])continue
    if(actual==='clear')result.wrongRelease++
    else if(actual==='dispute'&&answer[i]==='clear')result.falseFreeze++
    else result.otherErrors++
    if(result.examples.length<3)result.examples.push({index:i,expected:answer[i],actual,evidence:input[i]})
  }
  report[policy]=result
}
console.log(JSON.stringify(report,null,2))
