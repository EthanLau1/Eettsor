import {book,delegate,authorize,stop} from './authority.js'
import {services} from './services.js'
import {followUp} from './obligations.js'

// Isolated, reproducible exercise. No customer keys / 独立模拟，不使用客户密钥。
export function cluster(){
  let s={agents:[],orders:[],events:[],budget:12,expires:10000}
  let b=book(s)
  const grant=(id,parent,limit,role='spend')=>delegate(b,{id,name:id,parent,role,limit,until:9000,automatic:true},1)
  grant('A',null,10)
  grant('A1','A',8)
  grant('A2','A',8)
  grant('A11','A1',6)
  grant('B',null,1,'review')
  grant('C',null,2)
  const buy=(id,ref,n,t)=>authorize(b,id,services[0],ref,n,t)
  const decisions=[buy('A11','one',6,2),buy('A2','two',4,2),buy('A2','over',1,2)]
  const stopped=stop(b,['A'],3,'revoked','B')
  decisions.push(buy('A1','after',1,4),buy('B','review',1,4),buy('C','independent',2,4))
  stop(b,['B'],5,'revoked')
  s=JSON.parse(JSON.stringify(s))
  b=book(s)
  followUp(s,5000,()=>{})
  return {stopped:stopped.map(a=>a.id),decisions,orders:s.orders,remaining:s.remaining,agents:s.agents}
}
