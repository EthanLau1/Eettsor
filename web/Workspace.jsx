import React, { useEffect, useState } from 'react'
import { ArrowRight, Copy, RefreshCw, ShieldCheck } from 'lucide-react'

const endpoint = location.origin + '/api/gateway'
const labels = {
  CREATE:'已授权', REVOKE:'已撤权', ALLOW:'已预留', DENY_REVOKED:'撤权拦截', DENY_LIMIT:'额度或订单数超限',
  DENY_DUPLICATE:'订单冲突', REPLAY:'重复请求，未新增预留', transfer:'已交接', released:'已释放', settled:'已结算',
  NAME_TAKEN:'名称已存在，请换一个名称', RETRY:'状态有变，请刷新重试', INVALID_AGENT:'请检查名称、额度，最多 12 个 Agent',
  receipt:'已生成模拟回执',SESSION_EXPIRED:'会话过期，请刷新页面', pending:'待核对',
}
async function request(body, secret) {
  const res = await fetch(secret ? '/api/gateway' : '/api/workspace', body ? {
    method:'POST', headers:{'Content-Type':'application/json', ...(secret && {'X-Agent-Key':secret})},
    body:JSON.stringify(body),
  } : {})
  const data = await res.json()
  if (!res.ok) throw Error(labels[data.error] || '未完成，请刷新状态后重试')
  return data
}
function Field({ title, value }) {
  const [copied, set] = useState(false)
  return <label>{title}<span className="gx-copy">
    <input readOnly value={value} onFocus={e=>e.target.select()} />
    <button type="button" onClick={async()=>{
      try { await navigator.clipboard.writeText(value); set(true) }
      catch { set(false) }
    }}><Copy size={14}/>{copied?'已复制':'复制'}</button>
  </span></label>
}
export default function Workspace() {
  const [s,set] = useState({agents:[],orders:[],events:[]})
  const [busy,lock] = useState(false), [msg,say] = useState(''), [link,show] = useState(null)
  const [name,rename] = useState(''), [units,limit] = useState('100')
  const [order,change] = useState(''), [qty,quantity] = useState('5')
  async function run(body, key) {
    if (busy) return
    lock(true)
    try {
      const {secret,...data} = await request(body,key)
      if (key) {
        say(data.decision+' · '+labels[data.decision])
        set(await request())
      } else {
        set(data)
        say(body ? labels[body.action] : '')
        if (secret) {
          show({secret,agent:data.agents.at(-1)})
          rename('')
          change('job-'+crypto.randomUUID().slice(0,8))
        }
      }
    } catch(e) { say(e.message) }
    finally { lock(false) }
  }
  useEffect(()=>{run()},[])
  const active = s.agents.filter(a=>!a.revoked)
  const find = id => id==='owner'?{name:'企业'}:s.agents.find(a=>a.id===id)
  const pending = s.orders.filter(o=>o.status==='pending')
  const test = {order,units:Number(qty)}
  return <div className="gx">
    <div className="gx-head"><strong>◩　Gamma Exit</strong><a href="/">双单交接</a><a href="/audit">签名演练</a><a href="/deck">查看演示</a></div>
    <main>
      <small>BITTENSOR　/　SN34 YUGOS　·　测试工作区</small>
      <div className="gx-row"><h1>Agent 权限管理</h1><button disabled={busy} onClick={()=>run()}><RefreshCw size={15}/>刷新记录</button></div>
      <p>接入自己的 Agent，用测试积分验证授权、撤销和旧单交接。当前浏览器保留 24 小时，不连接钱包或真实服务。</p>
      <div className="gx-stats">{[['已授权',active.length],['可用积分',active.reduce((n,a)=>n+a.left,0)],['待核对订单',pending.length],['已拦截请求',s.events.filter(e=>e.event.startsWith('DENY')).length]].map(([k,v])=>
        <div key={k}>{k}<strong>{v}</strong></div>)}</div>
      <div role="status">{busy?'正在同步…':msg}</div>
      <div className="gx-grid">
        <div>
          <section><h2>我的 Agent</h2>
            {!s.agents.length && <p>还没有 Agent。给现有助手取一个名称，设置它最多能使用的积分。</p>}
            {s.agents.map(a=><div className="gx-item" key={a.id}>
              <div><b>{a.name}</b><p>{a.revoked?'已撤权':'可用 '+a.left+' / '+a.limit+' 积分'}</p></div>
              {!a.revoked && <button disabled={busy} onClick={()=>run({action:'revoke',agent:a.id})}>撤销权限</button>}
            </div>)}
            <form onSubmit={e=>{e.preventDefault();run({action:'create',name,units:Number(units)})}}>
              <label>Agent 名称<input placeholder="例如 n8n 翻译助手" required maxLength={32} value={name} onChange={e=>rename(e.target.value)}/></label>
              <label>积分上限<input type="number" min="1" max="1000000" required value={units} onChange={e=>limit(e.target.value)}/></label>
              <button className="gx-primary" disabled={busy||!!link}>添加并授权 <ArrowRight size={16}/></button>
            </form>
            <p>{link?'请先保存下方配置并关闭，再添加下一位 Agent。':'将生成仅限沙盒的工具密钥，只展示一次。请保存至 n8n 凭据，切勿输入钱包密钥。'}</p>
          </section>
          {link && <section key={link.agent.id}>
            <h2>接入 {link.agent.name}</h2>
            <p>在 n8n 工作流的 AI Agent 下点 Tool ＋，选择 HTTP Request，Method 选 POST。</p>
            <Field title="URL" value={endpoint}/>
            <Field title="Generic Credential Type → Header Auth · Name 填 X-Agent-Key，Value 如下" value={link.secret}/>
            <p>开启 Send Body，选择 JSON → Using JSON。每个新订单换一个 order，重试沿用原值。</p>
            <Field key={JSON.stringify(test)} title="请求体" value={JSON.stringify(test)}/>
            <form onSubmit={e=>{e.preventDefault();run(test,link.secret)}}>
              <label>业务单号<input required maxLength={64} value={order} onChange={e=>change(e.target.value)}/></label>
              <label>申请积分<input type="number" min="1" max="1000000" required value={qty} onChange={e=>quantity(e.target.value)}/></label>
              <button disabled={busy} className="gx-primary">发送测试请求</button>
            </form>
            <p>在 n8n 执行节点后点「刷新记录」。仅 ALLOW 表示新预留成功。撤权后再发应返回 DENY_REVOKED。</p>
            <button onClick={()=>show(null)}>已保存或不再需要，关闭配置</button>
          </section>}
          <section><h2>订单与交接</h2>
            {!s.orders.length && <p>发出第一笔请求后，积分会被预留。撤权不会删除旧单。</p>}
            {s.orders.map(o=><div className="gx-order" key={o.order}>
              <b>{o.order} · {o.units} 积分</b>
              <p>原授权 {find(o.origin).name}　/　跟进 {find(o.handler).name}　·　{labels[o.status]}</p>
              {o.status==='pending' && <>
                {(o.handler==='owner'||find(o.handler).revoked) && active.map(a=><button key={a.id} disabled={busy} onClick={()=>run({action:'transfer',agent:a.id,order:o.order})}>交给 {a.name} 跟进</button>)}
                {o.receipt ? <button disabled={busy} onClick={()=>run({action:o.receipt.charged?'settled':'released',agent:o.handler,order:o.order,receipt:o.receipt.id})}>按模拟回执核销 · 扣 {o.receipt.charged} 分</button>
                : [o.units,0].map(charged=><button key={charged} disabled={busy} onClick={()=>run({action:'receipt',agent:o.handler,order:o.order,charged})}>模拟回执 · 扣 {charged} 分</button>)}
              </>}
            </div>)}
          </section>
        </div>
        <aside><section><h2>最近活动</h2><p>保留最近 60 条 · 外部请求后点刷新</p>
          {s.events.map((e,i)=><div className="gx-item" key={i}><div><b>{e.agent} · {labels[e.event]}</b><p>{e.order}</p></div><small>{new Date(e.at).toLocaleTimeString()}</small></div>)}
        </section>
        <section><h2><ShieldCheck size={18}/> 如何防止绕过？</h2>
          <p>这里的密钥只能申请测试积分。真实部署还需由管理员撤销旧服务密钥、移除其他付款工具，隔离签名服务并限制直连。只配置 n8n 不能阻止其他付款渠道。</p>
        </section></aside>
      </div>
      <p>Gamma Exit　/　Eettsor · Ethan</p>
    </main>
  </div>
}
