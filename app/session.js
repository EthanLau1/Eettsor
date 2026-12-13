import {cluster} from './cluster.js'
import { exit } from './exit.js'
import { race } from './race.js'
export async function session(req,store,input,json){
  const post=req.method==='POST', headers={}
  let id=req.headers.get('cookie')?.match(/(?:^|;\s*)gx2=([a-f0-9-]{36})(?:;|$)/)?.[1]
  let row=id && await store.load('gx2:'+id)
  if(!row || row.expires<=Date.now()){
    if(post) return json({error:'SESSION_EXPIRED'},401)
    id=crypto.randomUUID()
    row={v:0,data:JSON.stringify({ledger:exit(null,'init'),sender:'mistake',reviewer:'proof'})}
    if(!await store.create('gx2:'+id,row.data,Date.now()+2592000000)) return json({error:'RETRY'},409)
    headers['Set-Cookie']='gx2='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000'+(req.url.startsWith('https:')?'; Secure':'')
  }
  const state=JSON.parse(row.data)
  if(post){
    const {action,version,sender,reviewer}=input
    if(version!==row.v) return json({error:'STALE'},409)
    if(!['cluster','auto','grant','revoke','accept','probe','buy','lookup','zero','conflict','collude','decline','reset','race'].includes(action)) return json({error:'ACTION'},400)
    if(action==='cluster') state.cluster=cluster()
    else if(action==='race'){
      if(![sender,reviewer].every(v=>['clear','hold','dispute','mistake','proof'].includes(v))) return json({error:'POLICY'},400)
      Object.assign(state,{sender,reviewer})
    }else{
      if(action==='reset') Object.assign(state,{cluster:undefined,sender:'mistake',reviewer:'proof'})
      if(action==='collude') Object.assign(state,{sender:'mistake',reviewer:'mistake'})
      try { state.ledger=exit(state.ledger,action) } catch {return json({error:'INVALID_TRANSITION'},409)}
    }
    if(!await store.cas('gx2:'+id,row.v,JSON.stringify(state))) return json({error:'STALE'},409)
  }
  const {ledger,sender,reviewer}=state
  return json({...ledger,cluster:state.cluster,simulation:true,version:row.v+Number(post),sender,reviewer,race:race(sender,reviewer)},200,headers)
}
