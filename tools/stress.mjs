// V16 · offline only / 仅使用模拟额度，临时 Ed25519 签名不会离开本机。
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {generateKeyPairSync,sign,createHash} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {book,authorize,delegate,stop,adjust} from '../app/authority.js'
import {identity,reconcileSet,pending} from '../app/obligations.js'
import {services} from '../app/services.js'

const [dir,stage]=process.argv.slice(2)
if(!dir) throw Error('Supply fixture directory / 请指定输入目录')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const file=name=>join(dir,name)
const read=name=>readFileSync(file(name),'utf8')
const write=(name,s)=>writeFileSync(file(name),JSON.stringify(s))
function data(){
  const plan=JSON.parse(read('plan.json'))
  const input=read('inputs.ndjson')
  assert.equal(hash(input),plan.inputHash)
  return {plan,input:input.trim().split('\n').map(x=>JSON.parse(x))}
}
function save(s){
  const db=new DatabaseSync(file('checkpoint.sqlite'))
  db.exec('CREATE TABLE snapshot(id INTEGER PRIMARY KEY,data TEXT); BEGIN IMMEDIATE')
  const json=JSON.stringify(s)
  db.prepare('INSERT INTO snapshot VALUES(1,?)').run(json)
  db.exec('COMMIT')
  return hash(json)
}
function reserve(){
  const {plan:p,input}=data()
  const {privateKey,publicKey}=generateKeyPairSync('ed25519')
  const s={agents:[],orders:[],budget:p.orders,events:[],expires:60000,
    publicKey:publicKey.export({format:'pem',type:'spki'}),counters:{requests:0,replays:0,rejected:0,blocked:0,dropped:0,offline:0}}
  const b=book(s)
  for(let i=0;i<p.agents;i++){
    const id='a'+i
    delegate(b,{id,name:id,parent:i%10?'a'+(i-i%10):null,limit:i%10?100:1000,until:55000,scope:34},0)
  }
  function request(id,key,at){
    s.counters.requests++
    const decision=authorize(b,id,services[0],key,1,at)
    if(decision==='ALLOW'){
      const o=s.orders.at(-1)
      o.signature=sign(null,Buffer.from(JSON.stringify([identity(o),id,o.sequence,o.units,o.grants])),privateKey).toString('base64')
    }else if(decision==='REPLAY')s.counters.replays++
    else s.counters.rejected++
    return decision
  }
  for(const [i,a,lost,delayed,bills] of input){
    const id='a'+a,key='r'+i
    assert.equal(request(id,key,1),'ALLOW')
    const o=s.orders.at(-1)
    if(lost) {
      s.counters.dropped++
      assert.equal(request(id,key,2),'REPLAY')
    }else if(!delayed&&bills.length){
      // Immediate provider responses. Lost and delayed responses stay in the recovery queue.
      o.arrived=true
    }
  }
  assert.equal(request('a0','over',3),'DENY_LIMIT')
  const successor='a'+p.exits.at(-1)
  stop(b,p.exits.slice(0,-1).map(i=>'a'+i),4,'revoked',successor)
  stop(b,[successor],5,'timeout')
  for(const a of s.agents)if(a.revoked){
    assert.equal(request(a.id,'late-'+a.id,6),'DENY_REVOKED')
    s.counters.blocked++
  }
  for(const o of s.orders)if(!o.arrived){
    const outcome=reconcileSet(o,[],100,()=>{ throw Error('unsafe release') })
    assert.equal(outcome,'WAIT')
    s.counters.offline++
  }
  write('before.json',{digest:save(s),count:s.orders.length,remaining:s.remaining})
  // Terminate without closing the database. Only the committed transaction may survive.
  process.exit(17)
}
function resume(){
  const start=performance.now()
  const db=new DatabaseSync(file('checkpoint.sqlite'),{readOnly:true})
  const json=db.prepare('SELECT data FROM snapshot WHERE id=1').get().data
  db.close()
  assert.equal(hash(json),JSON.parse(read('before.json')).digest)
  const s=JSON.parse(json),b=book(s)
  const recoveryMs=performance.now()-start
  const {input,plan:p}=data()
  const release=(o,v)=>adjust(b,o,v)
  let orderDependence=0,doublePost=0,delayedCount=0,duplicates=0,after=0
  for(const [i,a,lost,delayed,bills] of input){
    const o=s.orders[i],key=identity(o)
    const receipts=bills.map(([revision,charge])=>({key,revision,charge,finalized:true,rid:'bill-'+i}))
    const mirror={...o}
    const at=o.arrived?1000:delayed?20000:5000
    if(delayed){
      delayedCount++
      assert.equal(reconcileSet(o,[],5000,release),'WAIT')
    }
    const result=reconcileSet(o,receipts,at,release)
    const backwards=reconcileSet(mirror,receipts.toReversed(),at,()=>{})
    if(result!==backwards||o.charged!==mirror.charged||o.status!==mirror.status)orderDependence++
    if(!pending(o)){
      const prev=s.remaining
      const repeated=reconcileSet(o,receipts,p.observationMs,release)
      if(repeated!=='DUPLICATE'||s.remaining!==prev)doublePost++
      duplicates++
      after+=o.charged
    }
  }
  s.frozen=s.orders.some(o=>o.status==='conflict')
  write('after.json',{...s,counters:{...s.counters,orderDependence,doublePost,duplicates,delayedCount,after,recoveryMs}})
}
if(stage==='reserve')reserve()
else if(stage==='resume')resume()
else {
  for(const n of [100,500,1000]){
    const folder=resolve(dir,String(n))
    if(existsSync(join(folder,'checkpoint.sqlite')))throw Error('Use a fresh directory / 请使用新目录')
    const start=performance.now()
    for(const [module,arg,code] of [['stress.mjs','reserve',17],['stress.mjs','resume',0],['verify-scale.mjs','verify',0]]){
      const proc=spawnSync(process.execPath,[join(import.meta.dirname,module),folder,arg],{stdio:'inherit'})
      assert.equal(proc.status,code,proc.signal||arg)
      if(arg==='resume')writeFileSync(join(folder,'runtime.json'),JSON.stringify({wallMs:performance.now()-start,node:process.version,platform:process.platform,arch:process.arch}))
    }
  }
}
