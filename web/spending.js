import {publicAddress,sameAddress} from './wallet.js'

export function gatewayRows(snapshot){
  const people=new Map(snapshot.agents.map(a=>[a.id,a]))
  const key=o=>JSON.stringify([o.netuid,o.provider,o.serviceHotkey,o.order])
  const orders=new Map(snapshot.orders.map(o=>[key(o),o]))
  const requests=new Map((snapshot.requests??[]).map(r=>[key(r),r]))
  const rows=[]
  for (const id of new Set([...requests.keys(),...orders.keys()])) {
    const r=requests.get(id),o=orders.get(id)
    const agent=people.get((o||r).origin)
    rows.push({...r,...o,at:r?.at??o.at,name:agent?.name??'—',
      left:agent?.spendable,limit:agent?.limit,stopped:agent?.revoked||agent?.paused,
      handlerName:people.get(o?.handler)?.name,requestId:r?.id,
      closedAt:o?.closedAt??(['settled','released'].includes(o?.status)?o.lastCheck:null)})
  }
  return rows.sort((a,b)=>Number(b.status==='waiting')-Number(a.status==='waiting') || b.at-a.at)
}

// Local, read-only statement format. Monetary amounts stay decimal strings.
export const template=[{order:'REF-001',agent:'Atlas',service:'SN34 · Yugos',amount:'0.0012',
  currency:'USD',time:'2026-12-01T09:15:00Z',receipt:'INV-101'}]
const allowed=new Set([...Object.keys(template[0]),'payer'])
const text=x=>typeof x==='string' && x.length<=120 && x.trim() && !/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(x)
export function statement(data,address) {
  if(!Array.isArray(data)||!data.length||data.length>2000)throw Error('FORMAT')
  const seen=new Set()
  const rows=data.map(r=>{
    if(!r||Object.keys(r).some(k=>!allowed.has(k))||![r.agent,r.service,r.order].every(text)||
      !['USD','TAO','USDC','EUR','CNY'].includes(r.currency)||
      typeof r.amount!=='string'||!/^(0|[1-9]\d{0,14})(\.\d{1,18})?$/.test(r.amount)||
      typeof r.time!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(r.time)||
      !Number.isFinite(Date.parse(r.time))||new Date(r.time).toISOString()!==r.time.replace('Z','.000Z')||
      (r.receipt!=null&&!text(r.receipt))||(r.payer!=null&&!publicAddress(r.payer)))throw Error('FORMAT')
    const id=JSON.stringify([r.service,r.order,r.payer?.startsWith('0x')?r.payer.toLowerCase():r.payer])
    if(seen.has(id))throw Error('DUPLICATE')
    seen.add(id)
    return {order:r.order,at:Date.parse(r.time),name:r.agent,provider:r.service,units:r.amount,
      currency:r.currency,payer:r.payer,receipt:r.receipt?{id:r.receipt}:null,
      status:r.receipt?'reported':'missing'}
  })
  if(!address)return rows
  const matches=rows.filter(r=>sameAddress(r.payer,address))
  if(!matches.length)throw Error('NO_MATCH')
  return matches
}
