import test from 'node:test'
import assert from 'node:assert/strict'
import {api} from '../app/api.js'
import {localStore} from '../app/local.js'
import {verify} from './verify-export.mjs'
import {race} from '../app/race.js'
import {exit} from '../app/exit.js'
test('exit sessions are isolated, versioned and never take a balance from a client',async t=>{
 const db=localStore(':memory:')
 t.after(()=>db.close())
 const send=(cookie='',body)=>api(new Request('https://test.local/api/exit',{method:body?'POST':'GET',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)}),db)
 const fresh=await send(), cookie=fresh.headers.get('set-cookie').split(';')[0]
 const post=(version,action,args={})=>send(cookie,{version,action,...args})
 assert.equal((await fresh.json()).hold,4000)
 assert.equal((await post(0,'accept')).status,409)
 assert.equal((await post(0,'revoke')).status,200)
 assert.equal((await post(0,'reset')).status,409)
 assert.equal((await post(1,'race',{sender:'invalid',reviewer:'proof'})).status,400)
 await post(1,'accept')
 const x=await (await post(2,'lookup',{charged:99})).json()
 assert.equal(x.charged,1200)
 const cheat=await (await post(3,'collude')).json()
 assert.equal(cheat.race.reviewer.unsafe,1)
 assert.equal(cheat.hold,2000)
 assert.equal((await (await send()).json()).revoked,false)
 assert.equal((await (await send(cookie)).json()).version,4)
})

test('offline export checker accepts all evidence paths and rejects tampering',()=>{
  for(const branch of ['pending','lookup','zero','conflict']){
    const ledger=branch==='pending'?exit(null,'init'):['revoke','accept',branch].reduce(exit,exit(null,'init'))
    for(const sender of ['clear','hold','dispute','mistake','proof']){
      const report={...ledger,sender,reviewer:'proof',simulation:true,race:race(sender,'proof')}
      verify(report)
      for(const mutate of [s=>s.hold++,s=>s.orders.pop(),s=>s.race.sender.score++,s=>s.race.reviewer.jobs.reverse()]){
        const copy=structuredClone(report)
        mutate(copy)
        assert.throws(()=>verify(copy))
      }
    }
  }
})
