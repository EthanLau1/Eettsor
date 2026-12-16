import test from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../app/api.js'
import {localStore} from '../app/local.js'
import {services} from '../app/services.js'
import {wallets} from '../web/wallet.js'
import {template,statement,gatewayRows} from '../web/spending.js'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'

async function sandbox(t){
  const store=localStore(':memory:')
  t.after(()=>store.close())
  const send=(path,headers,body)=>api(new Request('https://test/api/'+path,{
    method:body?'POST':'GET',headers:{...headers,'content-type':'application/json'},body:JSON.stringify(body)
  }),store)
  const cookie=(await send('workspace')).headers.get('set-cookie').split(';')[0]
  const owner=async body=>(await send('workspace',{cookie},body)).json()
  const buy=async (key,order,units=5,netuid=34)=>(await send('gateway',{'X-Agent-Key':key},{order,units,netuid})).json()
  const root=await owner({action:'create',name:'Atlas',units:9,approval:true})
  const decide=(r,action='approve')=>owner({action,agent:r.origin,order:r.order,netuid:r.netuid,requestId:r.id})
  return {owner,buy,root,decide,send}
}

test('双窗口同时审批与复核导出 / concurrent approval reserves once and the export preserves the public ledger',async t=>{
  const {owner,buy,root,decide}=await sandbox(t)
  await buy(root.secret,'same')
  const [r]=(await owner()).requests
  const responses=await Promise.all([decide(r),decide(r)])
  assert.equal(responses.filter(x=>!x.error).length,1)
  assert.ok(['RETRY','NOT_WAITING'].includes(responses.find(x=>x.error).error))
  const snapshot=await owner()
  assert.equal(snapshot.orders.length,1)
  assert.equal(snapshot.remaining,snapshot.budget-r.units)

  const {outputFiles}=await build({entryPoints:['web/io.js'],bundle:true,globalName:'io',write:false})
  let file,revoke,clicked=false
  const link={click(){clicked=true}}
  const context={Blob,document:{createElement:tag=>{assert.equal(tag,'a');return link}},
    URL:{createObjectURL(blob){file=blob;return 'blob:local'},revokeObjectURL(url){revoke=url}},
    setTimeout:fn=>fn()}
  runInNewContext(outputFiles[0].text,context)
  context.io.save('workspace',snapshot,0)
  assert.ok(clicked)
  assert.equal(link.download,'workspace.json')
  assert.equal(revoke,link.href)
  assert.equal(file.type,'application/json')
  const raw=await file.text()
  assert.deepEqual(JSON.parse(raw),snapshot)
  assert.ok(!raw.includes(root.secret))
})

test('逐笔申请不占款，审批只生效一次 / review holds nothing and approval reserves once',async t=>{
  const {owner,buy,root,decide,send}=await sandbox(t)
  for(let i=0;i<2;i++)assert.equal((await buy(root.secret,'X')).decision,'REVIEW_REQUIRED')
  const s=await owner()
  assert.equal(s.remaining,s.budget)
  assert.equal(s.requests.length,1)
  assert.equal(s.orders.length,0)
  const [r]=s.requests
  assert.equal((await decide({...r,id:'wrong'})).error,'NOT_WAITING')
  assert.equal((await decide({...r,netuid:51})).error,'NOT_WAITING')
  assert.equal((await send('workspace',{'X-Agent-Key':root.secret},{action:'approve',requestId:r.id})).status,401)
  assert.equal((await buy(root.secret,'X',4)).decision,'DENY_DUPLICATE')
  const approved=await decide(r)
  assert.equal(approved.remaining,s.budget-5)
  assert.equal(approved.agents[0].left,4)
  assert.equal(gatewayRows(approved).length,1)
  assert.equal(gatewayRows(approved)[0].status,'pending')
  assert.equal((await decide(r)).error,'NOT_WAITING')
  assert.equal((await buy(root.secret,'X')).decision,'REPLAY')
  assert.equal((await owner()).orders.length,1)
  const key={agent:r.origin,order:'X',netuid:34}
  const receipt=(await owner({...key,action:'receipt',charged:0})).orders[0].receipt
  const cleared=await owner({...key,action:'released',receipt:receipt.id})
  assert.equal(cleared.remaining,s.budget)
  assert.equal(gatewayRows(cleared)[0].status,'released')
  assert.ok(!JSON.stringify(cleared).includes(root.secret))
})

test('拒绝与不同服务隔离 / rejection persists and does not block another service',async t=>{
  const {owner,buy,root,decide}=await sandbox(t)
  await buy(root.secret,'same')
  const [r]=(await owner()).requests
  const rejected=await decide(r,'reject')
  assert.equal(rejected.remaining,root.remaining)
  assert.equal((await buy(root.secret,'same')).decision,'DENY_REJECTED')
  assert.equal((await buy(root.secret,'same',5,64)).decision,'REVIEW_REQUIRED')
  assert.equal((await decide(r)).error,'NOT_WAITING')
  const other=await owner({action:'create',name:'Other',units:8})
  assert.equal((await buy(other.secret,'same')).decision,'DENY_DUPLICATE')
  assert.equal((await owner()).orders.length,0)
  assert.equal((await owner()).remaining,root.remaining)
})
test('子级继承、余额竞争、撤权 / inherited review, competing limits and revocation',async t=>{
  const {owner,buy,root,decide,send}=await sandbox(t)
  const child=await (await send('delegate',{'X-Agent-Key':root.secret},{name:'sub',units:9,approval:false})).json()
  assert.equal((await buy(child.secret,'one')).decision,'REVIEW_REQUIRED')
  await buy(root.secret,'two')
  const [a,b]=(await owner()).requests
  await decide(b)
  assert.equal((await decide(a)).error,'DENY_LIMIT')
  const s=await owner({action:'revoke',agent:root.agents[0].id})
  assert.equal(s.requests[0].status,'cancelled')
  assert.equal((await decide(a)).error,'NOT_WAITING')
  assert.equal(s.orders[0].handler,'owner')
  assert.equal((await buy(child.secret,'new')).decision,'DENY_REVOKED')
})
test('只读钱包、地址筛选、账单格式 / read-only wallets, address filters and statement validation',async()=>{
  const payer='0x'+'ab'.repeat(20),calls=[]
  const substrate=services[0].serviceHotkey
  const [sub,eth]=wallets({
    injectedWeb3:{test:{enable:async name=>{assert.equal(name,'Gamma Exit');return {accounts:{get:()=>[{address:substrate}]}}}}},
    ethereum:{request:({method})=>{calls.push(method);return method==='eth_chainId'?'0x1':[payer]}}
  })
  assert.deepEqual((await sub.open()).addresses,[substrate])
  assert.deepEqual((await eth.open()).addresses,[payer])
  assert.deepEqual(calls,['eth_requestAccounts','eth_chainId'])
  const row={...template[0],payer}
  assert.equal(statement([...template,row],'0x'+'AB'.repeat(20)).length,1)
  assert.equal(statement([{...row,receipt:null}])[0].status,'missing')
  assert.throws(()=>statement([row],substrate),/NO_MATCH/)
  assert.throws(()=>statement([row,row]),/DUPLICATE/)
  for(const change of [{amount:1},{amount:'-1'},{currency:'<bad>'},{time:'2026-02-30T01:00:00Z'},{secret:'x'},{agent:123}])
    assert.throws(()=>statement([{...row,...change}]),/FORMAT/)
})

test('示例隔离、跨刷新预留与凭证释放 / isolated examples, durable holds and receipt release',async t=>{
  const {send,owner}=await sandbox(t)
  const before=await owner()
  const path='practice/team'
  const first=await send(path)
  const cookie=first.headers.get('set-cookie').split(';')[0]
  const post=async input=>(await send(path,{cookie},input)).json()
  const s=await first.json()
  assert.equal(s.remaining,68)
  const settled=gatewayRows(s).find(x=>x.name==='Scout')
  assert.equal(settled.receipt.charged,8)
  assert.equal(settled.evidence[0].rid,settled.receipt.id)
  assert.equal(settled.evidence[0].at,settled.closedAt)
  assert.equal(gatewayRows(s).find(x=>x.name==='Nova').left,0)
  const [r]=s.requests
  const key={requestId:r.id,agent:r.origin,order:r.order,netuid:r.netuid}
  assert.equal((await post({action:'create',name:'New',units:1})).error,'INVALID_ACTION')
  assert.equal((await post({...key,action:'approve'})).remaining,56)
  assert.equal((await post({...key,action:'approve'})).error,'NOT_WAITING')
  assert.equal((await post()).remaining,56)
  const stopped=await post({...key,action:'revoke'})
  const atlas=gatewayRows(stopped).find(x=>x.name==='Atlas')
  assert.equal(atlas.left,0)
  assert.equal(atlas.handler,'owner')
  assert.equal(atlas.status,'pending')
  assert.equal(stopped.remaining,56)
  const follow={...key,agent:atlas.handler}
  const zero=await post({...follow,action:'receipt',charged:0})
  const receipt=zero.orders.find(o=>o.order===r.order).receipt.id
  assert.equal(zero.remaining,56)
  assert.equal((await post({...follow,action:'settled',receipt})).error,'RECEIPT_REQUIRED')
  const cleared=await post({...follow,action:'released',receipt})
  assert.equal(cleared.remaining,68)
  assert.equal(cleared.agents.find(a=>a.id===r.origin).spendable,0)
  assert.equal((await post({...follow,action:'released',receipt})).error,'NOT_PENDING')
  const personal=await (await send('practice/personal',{cookie})).json()
  assert.equal(personal.remaining,268)
  assert.equal(personal.requests[0].status,'waiting')
  assert.equal((await post({action:'reset'})).remaining,68)
  assert.equal((await post({...key,action:'approve'})).error,'NOT_WAITING')
  assert.deepEqual(await owner(),before)
})

test('接管范围与上级额度 / successor scope and inherited spendable limits',async t=>{
  const {owner,buy,root,decide}=await sandbox(t)
  const parent=root.agents[0].id
  const child=await owner({action:'create',name:'Sub',units:8,parent})
  const other=await owner({action:'create',name:'Other',role:'review',units:8,scope:51})
  const reviewer=other.agents.at(-1)
  assert.equal(reviewer.spendable,0)
  await owner({action:'successor',agent:reviewer.id})
  await buy(root.secret,'A')
  const approved=await decide((await owner()).requests[0])
  assert.equal(approved.agents.find(a=>a.id===child.agents.at(-1).id).spendable,4)
  const stopped=await owner({action:'revoke',agent:parent})
  assert.equal(stopped.orders[0].handler,'owner')
  const transfer={action:'transfer',order:'A',netuid:34}
  assert.equal((await owner({...transfer,agent:reviewer.id})).error,'DENY_SCOPE')
  const inScope=(await owner({action:'create',name:'Local',role:'review',units:1,scope:34})).agents.at(-1)
  assert.equal((await owner({...transfer,agent:inScope.id})).orders[0].handler,inScope.id)
})

test('沿用免安装版的旧示例，不覆盖新记录 / import live examples without overwriting current state',async t=>{
  const {DatabaseSync}=await import('node:sqlite')
  const {mkdtempSync,rmSync}=await import('node:fs')
  const {join}=await import('node:path')
  const {tmpdir}=await import('node:os')
  const dir=mkdtempSync(join(tmpdir(),'gamma-demo-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const path=join(dir,'mvp.sqlite')
  const db=new DatabaseSync(path)
  db.exec('CREATE TABLE states(k TEXT PRIMARY KEY,v INTEGER,data TEXT,expires INTEGER)')
  const add=db.prepare('INSERT INTO states VALUES(?,1,?,?)')
  const id='practice:personal:'+crypto.randomUUID()
  const expires=Date.now()+60000
  add.run(id,'{"value":1}',expires)
  add.run('owner:ignore','{}',expires)
  add.run('practice:team:old','{}',1)
  db.close()
  const first=localStore(path,true)
  assert.equal(first.load(id).v,1)
  assert.equal(first.load('owner:ignore'),null)
  assert.equal(first.load('practice:team:old'),null)
  assert.equal(first.cas(id,1,'{"value":2}'),true)
  first.close()
  const second=localStore(path,true)
  assert.equal(second.load(id).v,2)
  assert.equal(second.load(id).data,'{"value":2}')
  second.close()
  const old=new DatabaseSync(path,{readOnly:true})
  assert.equal(old.prepare('SELECT count(*) AS n FROM states').get().n,3)
  old.close()
})
