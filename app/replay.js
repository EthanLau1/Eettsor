// Live browser exercise, separate from the signed SQLite benchmark.
// 浏览器内存演练，与带签名和 SQLite 的基准分开报告。
import {authorize,book,delegate,stop,adjust} from './authority.js'
import {services} from './services.js'
import {identity,reconcileSet} from './obligations.js'

export function replay(n,seed=161213) {
  if(![100,500,1000].includes(n))throw Error('SIZE')
  const count=n*100
  let x=seed
  const random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)
  function permutation(size){
    const a=Array.from({length:size},(_,i)=>i)
    for(let i=size-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[a[i],a[j]]=[a[j],a[i]]
    }
    return a
  }
  const lost=new Set(permutation(count).slice(0,count/10))
  const faults=permutation(count)
  const exits=permutation(n).slice(0,n*3/10).map(i=>'a'+i)
  const s={budget:count,agents:[],orders:[],expires:60000}
  const b=book(s)
  for(let i=0;i<n;i++){
    const id='a'+i
    delegate(b,{id,name:id,parent:i%10?'a'+(i-i%10):null,limit:i%10?100:1000,until:55000},0)
  }
  let failures=0,closed=0,missing=0,disputed=0
  for(let i=0;i<count;i++){
    const send=()=>authorize(b,'a'+(i%n),services[0],'r'+i,1,1)
    if(send()!=='ALLOW')failures++
    if(lost.has(i)&&send()!=='REPLAY')failures++
  }
  if(authorize(b,'a0',services[0],'over',1,2)!=='DENY_LIMIT')failures++
  const targets=stop(b,exits,3)
  for(const a of targets)if(authorize(b,a.id,services[0],'late'+a.id,1,4)!=='DENY_REVOKED')failures++
  for(const [i,o] of s.orders.entries()){
    const rank=faults[i],unknown=rank<count/200,conflict=!unknown&&rank<count*7/1000
    const receipt={key:identity(o),rid:'sim-'+i,finalized:true,charge:1,revision:1}
    const batch=unknown?[]:conflict?[receipt,{...receipt,charge:0}]:[receipt]
    const result=reconcileSet(o,batch,5000,(o,v)=>adjust(b,o,v))
    if(result==='settled')closed++
    if(result==='WAIT')missing++
    if(result==='conflict')disputed++
    if(result!==(unknown?'WAIT':conflict?'conflict':'settled')||!o.handler||
       (o.handler!=='owner'&&b.people.get(o.handler).revoked))failures++
  }
  return {n,seed,count,dropped:lost.size,exits:exits.length,stopped:targets.length,closed,missing,disputed,failures}
}
