import {steps,review} from './review-copy.js'
import {tr,languageButton} from './language.js'
import {wallets} from './wallet.js'
import {gatewayRows,statement,template} from './spending.js'

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
  wallet:'M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9H5a2.5 2.5 0 0 1 0-5M22 12h-5a2 2 0 0 0 0 4h5',
  upload:'M12 16V3m-6 6 6-6 6 6M3 15v5h18v-5',
  user:'M7.5 7a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M3 21v-2a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2',
  team:'M2 21h20M5 21V3h10v18m0-13h5v13M9 7h2m-2 4h2m-2 4h2',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  compute:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  language:'M3 5h12M9 2v3m4 0Q11 14 3 17M6 8l6 7m0 6 5-12 5 12m-8-4h6',
  bill:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h4'
}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const btn=(id,label,cls='')=>`<button class="${cls}" data-go="${id}">${label}</button>`
const short=a=>a.slice(0,6)+'…'+a.slice(-5)
const when=ms=>new Date(ms).toLocaleString(tr('zh-CN','en-GB'),{hour12:false})
const amount=(r,n=r.units)=>esc(n)+' '+(r.currency||tr('积分','credits'))
const service=r=>(r.netuid?'SN'+r.netuid+' · ':'')+esc(r.provider)
const status=k=>({
  waiting:tr('待审批','Awaiting approval'),rejected:tr('已拒绝','Rejected'),cancelled:tr('已取消','Cancelled'),
  pending:tr('已留出 · 待查账','On hold'),settled:tr('已扣费','Charged'),released:tr('未扣费','No charge'),
  conflict:tr('金额争议','Disputed'),reported:tr('附账单编号','Receipt ID supplied'),missing:tr('没有账单编号','Missing receipt')
})[k]
const badge=k=>`<span class="tag ${k}">${status(k)}</span>`
function save(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export function start(root){
  root.className='spend'
  const changes=typeof BroadcastChannel==='function'?new BroadcastChannel('gamma-workspace'):null
  let refreshPending=false
  const params=new URL(location.href).searchParams
  const samples={}
  const mode=()=>team?'team':'personal'
  const ledger=()=>source==='demo'?samples[mode()]:snapshot
  let team=params.get('view')==='team',step=1,source='demo',snapshot,imported,notice,filter='all',query='',limit=12
  let wallet,unwatch,attempt=0,providers,accounts,provider,selected,loading=false
  const rows=()=>source==='file'?imported:ledger()?gatewayRows(ledger()):[]
  const label=()=>source==='demo'?tr('示例 · 测试积分','Demo · test credits'):source==='file'?tr('本地文件 · 未验证','Local file · unverified'):tr('我接入的 Agent · 测试积分','Gateway · test credits')
  const connect=()=>icon('wallet')+(wallet?short(wallet.address):tr(...review.wallet))
  const setupPath=()=>'/workspace?approval=1&view='+(team?'team':'personal')
  const manage=()=>`<a class="primary" target="_blank" rel="noopener" href="${setupPath()}">${team?tr('设置团队预算与权限','Set team budget and grants'):tr('接入 n8n / HTTP Agent','Connect n8n / HTTP agent')} ↗</a>`
  const modal=document.createElement('dialog')
  modal.className='spend'
  modal.setAttribute('aria-labelledby','heading')
  document.body.append(modal)
  modal.onclose=()=>{attempt++;accounts=provider=selected=null}
  function show(title,body) {
    modal.innerHTML=`<div class="line"><h2 id="heading">${title}</h2><button aria-label="${tr('关闭','Close')}" data-go="close">×</button></div>${body}<p role="alert"></p>`
    if(!modal.open)modal.showModal()
    modal.scrollTop=0
  }
  function intro(){
    if(step===1)return `<div class="start-panel">
      <div><div class="lead"><span class="symbol">${icon('wallet')}</span>
        <div><h2>${wallet?tr('已连接 · 只读','Connected · read only'):team?tr('连接企业钱包','Connect a company wallet'):tr('连接你的钱包','Connect your wallet')}</h2>
        <p>${wallet?short(wallet.address):tr('可跳过。只读公开地址，帮你筛选账单，不签名、不转账。','Match bills by public address. No signatures or transfers.')}</p></div></div>
        <div class="controls">${wallet?btn('step-2',tr('接入 Agent →','Connect an agent →'),'primary'):btn('wallet',connect(),'primary')}
        ${btn('file',icon('upload')+(wallet?tr('导入账单','Import statement'):tr(...review.import)))}</div>
      </div><div class="art" aria-hidden="true"></div></div>`
    if(step===2)return `<div class="setup">
      <h2>${team?tr('接入团队的 Agent','Connect your team’s agent'):tr('接入你的第一个 Agent','Connect your first agent')}</h2>
      <p>${team?tr('先设团队总预算，再给每个 Agent 设上限，选好它能用的服务和谁来查旧账。','Set a shared budget before the first grant. Assign limits and services, then select a successor for open orders.'):tr('给 Agent 起名、设上限，再选「每笔都要我同意」。用 n8n 或 HTTP 发申请，也可以先发一笔测试申请。','Name your agent, set a limit and choose Ask me every time. Connect n8n or HTTP, or send a test request.')}</p>
      <p>${tr('这里用的是测试积分。个人和企业共用这个浏览器里的记录，保留 24 小时。','Test credits only. Both views share the same records in this browser for 24 hours.')}</p>
      <div class="controls">${manage()}${btn('gateway',tr('看我的申请 →','View gateway requests →'))}${btn('file',tr(...review.import))}</div>
      </div>`
    return `<div class="setup"><h2>${tr('选择要核对的记录','Choose records to review')}</h2>
      <div class="controls">${btn('demo',tr('示例','Example'),source==='demo'?'primary':'')}
        ${btn('gateway',tr('我接入的 Agent','My agents'),source==='gateway'?'primary':'')}
        ${btn('file',tr('导入本地账单','Import local bills'),source==='file'?'primary':'')}</div>
      <p>${source==='demo'?tr('示例单独保存 24 小时。同意后先留出积分，等账单来了再确认扣多少。','Examples persist separately for 24 hours. Approval reserves credits. Confirm charges against receipts.'):source==='file'?tr('仅显示文件申报的数据，未核验付款。关闭或刷新本页后清除。','Reported amounts only. Payment is unverified. Reload or close the page to clear.'):tr('个人和企业共用这份测试记录。看不到新申请时点刷新。连接钱包不会给你审批权。','Both views share these test records. Refresh if a request is missing. A wallet does not grant approval rights.')}</p></div>`
  }
  function attempts(){
    if(source!=='gateway')return ''
    const failed=snapshot.events.filter(e=>e.event.startsWith('DENY_')||e.event==='REPLAY')
    if(!failed.length)return ''
    const reasons={
      DENY_LIMIT:tr('额度不足','Limit reached'),DENY_SCOPE:tr('超出范围','Outside scope'),
      DENY_DUPLICATE:tr('单号冲突','Order conflict'),DENY_REVOKED:tr('授权已停用','Access stopped'),
      DENY_REJECTED:tr('申请已拒绝','Request rejected'),DENY_FROZEN:tr('账本已冻结','Frozen'),
      REPLAY:tr('原单重试','Repeat request')
    }
    return `<details><summary>${tr('没通过或重复提交的申请 · 没多占预算','Blocked and repeated requests · no new hold')} · ${failed.length}</summary>
      <ol>${failed.map(e=>`<li>${esc(e.agent)} · ${service(e)} · ${esc(e.order)} · ${e.units?amount(e)+' · ':''}${reasons[e.event]||esc(e.event)}<small>${when(e.at)}</small></li>`).join('')}</ol></details>`
  }
  function render(){
    const all=step===3
    root.innerHTML=`<header><a class="project-name" href="/">Gamma Exit</a>
      <div class="links"><a href="/" aria-current="page">${tr('费用审核','Spending')}</a><a href="/?handover=1">${tr('交接演练','Handover')}</a>
      <a href="${setupPath()}">${tr('接入管理','Integrations')}</a><a href="/deck#${step}" target="_blank" rel="noopener">${tr('使用演示','Walkthrough')}</a></div>
      <nav>${btn('wallet',connect(),'primary')}</nav></header>
      <main id="spending"><div class="line"><div><h1>${team?tr('管好团队 Agent 花的钱','Review team agent spending'):tr('管好 Agent 花的钱','Manage agent spending')}</h1>
        <p>${team?tr('给团队设总预算，决定谁能花钱、谁来查账。','Set shared budgets, review requests and hand over open orders.'):tr('想管新支出，就接入 Agent。想查旧账，就导入账单。','Connect an agent for approvals or import bills to trace spending. Wallet optional.')}</p></div>
        <div class="switch">${btn('personal',icon('user')+tr('个人','Personal'))}${btn('team',icon('team')+tr('企业','Business'))}</div>
      </div>
      <div class="steps">${steps.map(pair=>tr(...pair)).map((s,i)=>`<button data-go="step-${i+1}" ${step===i+1?'aria-current="step"':''}><b>${i+1}</b>${s}</button>`).join('<i></i>')}</div>
      ${intro()}<div role="status">${notice?notice():''}</div>
      <div class="line list-head"><h2>${all?tr('支出记录','Spending records'):tr('试着批一笔','Try a review')} <span class="tag">${label()}</span></h2>
      ${all?`<div class="controls">${source==='gateway'?btn('gateway',tr('刷新','Refresh')):''}${source==='demo'?btn('reset',tr('重置示例','Reset example')):''}${source==='file'?btn('clear',tr('清除文件','Clear file')):btn('export',tr('导出全部','Export all'))}</div>`:btn('step-3',tr('查看全部记录 →','View all records →'),'link')}</div>
      ${all?`<div class="filters"><input id="query" type="search" placeholder="${tr('搜索 Agent、服务或单号','Search agent, service or order')}" aria-label="${tr('搜索记录','Search records')}">
        <select aria-label="${tr('筛选状态','Filter by status')}" id="filter"><option value="all">${tr('全部状态','All statuses')}</option>${[...new Set(rows().map(r=>r.status))].map(k=>`<option value="${k}">${status(k)}</option>`).join('')}</select></div>`:''}
      <div id="entries"></div>${attempts()}</main>
      <footer>Eettsor　/　Ethan <a href="/audit">${tr('签名演练','Signature demo')} ↗</a></footer>`
    root.querySelectorAll('.switch button').forEach((b,i)=>b.setAttribute('aria-pressed',String(team===Boolean(i))))
    languageButton(render)
    if(all){
      const q=root.querySelector('#query'),f=root.querySelector('#filter')
      q.value=query
      if(![...f.options].some(o=>o.value===filter))filter='all'
      f.value=filter
      q.oninput=f.onchange=()=>{query=q.value;filter=f.value;limit=12;list()}
    }
    list()
  }
  function list(){
    if(source==='demo'&&!ledger()){
      root.querySelector('#entries').innerHTML=loading?tr('正在读取示例账本…','Loading sample ledger…'):btn('retry',tr('重试读取示例','Reload example'))
      return
    }
    const items=rows().map((r,i)=>({r,i})).filter(({r})=>
      (filter==='all'||filter===r.status)&&[r.name,r.order,r.provider,'SN'+r.netuid].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    const jobs=[tr('翻译 Agent','Translation agent'),tr('搜索 Agent','Search agent'),tr('计算 Agent','Compute agent')]
    root.querySelector('#entries').innerHTML=items.slice(0,limit).map(({r,i})=>`<button class="entry" data-go="row-${i}">
      <span><span class="symbol">${icon(source==='demo'?['language','search','compute'][i]:'bill')}</span>
        <span>${source==='demo'?jobs[i]:esc(r.name)}<small>${source==='demo'?r.name:esc(r.order)}</small></span></span>
      <span>${service(r)}</span><strong>${amount(r)}</strong><span>${badge(r.status)}</span>
      <span class="link">${r.status==='waiting'?tr(...review.open):tr(...review.trace)} →</span></button>`).join('')+
      (items.length>limit?btn('more',tr('显示更多','Show more')):items.length?'':`<p>${rows().length?tr('没有符合条件的记录。','No matching records.'):tr('尚无记录。请先接入 Agent 发送一笔申请，再刷新。','No records yet. Connect an agent, send a request and refresh.')}</p>`)
  }
  function detail(r){
    selected=r
    const file=source==='file',demo=source==='demo'
    const owner=team?tr('团队负责人','Team owner'):tr('本人','You')
    const value=(key,v)=>`<dt>${key}</dt><dd>${v}</dd>`
    const event=(at,title)=>`<li>${title}<small>${when(at)}</small></li>`
    const held=['pending','conflict'].includes(r.status)
    const available=r.left
    const reviewer=demo?owner:tr('工作区所有者','Workspace owner')
    const activity=[[r.at,esc(r.name)+tr(' 提交申请',' requested credits')]]
    if(r.decidedAt)activity.push([r.decidedAt,r.status==='cancelled'?tr('授权已停用，申请取消','Access inactive, request cancelled'):
      reviewer+(r.status==='rejected'?tr(' 拒绝，没占用预算',' rejected, no hold'):tr(' 同意，先留出积分',' approved and reserved'))])
    else if(!file&&r.status!=='waiting')activity.push([r.at,tr('在限额内自动留出积分','Reserved within the grant')])
    const reasons={revoked:tr('已停用','Stopped'),expired:tr('授权到期','Expired'),paused:tr('已暂停','Paused'),
      recovery:tr('恢复跟进','Recovery'),transfer:tr('手动交接','Manual transfer')}
    for(const h of r.history||[]){
      const handler=h.handler==='owner'?reviewer:esc(ledger().agents.find(a=>a.id===h.handler)?.name||h.handler)
      activity.push([h.at,(reasons[h.reason]||tr('交接','Transfer'))+tr(' · 查账人 ',' · Assigned to ')+handler])
    }
    const receiptAt=r.receipt?.at??r.evidence?.find(e=>e.rid===r.receipt?.id)?.at
    if(receiptAt)activity.push([receiptAt,tr('收到模拟账单 · ','Simulated receipt · ')+amount(r,r.receipt.charged)])
    if(r.closedAt)activity.push([r.closedAt,status(r.status)+' · '+amount(r,r.charged)])
    const log=file?'':`<h3>${tr(...review.log)}</h3><ol>${activity.sort((a,b)=>a[0]-b[0]).map(pair=>event(...pair)).join('')}</ol>`
    let action=''
    if(r.status==='waiting')action=`<p>${tr('同意后先留出积分，等账单到了才知道扣多少。拒绝后，这个单号不能再申请。','Approval sets credits aside until the bill arrives. A rejected order ID cannot be reused.')}</p>
      <div class="controls">${available>=r.units?btn('approve',tr(...review.approve(r.units)),'primary'):tr('当前额度不足，暂时无法批准。','Insufficient credits to approve.')}${btn('reject',tr('拒绝申请','Reject'))}</div>`
    if(held){
      const help=r.status==='conflict'?tr('金额对不上，先留着积分，请核对原始账单。','Dispute open. Keep the hold and check original evidence.'):
        r.receipt?tr('账单到了。先看单号和金额，再确认扣多少。','Check the receipt amount before posting.'):
        tr('还没收到账单，这笔积分先留着。查账不会再下一单。','No receipt yet. Keep the hold. Checking never buys again.')
      let controls=''
      if(r.status==='pending'&&!r.readyAt){
        controls=r.receipt?btn('apply',r.receipt.charged?tr('确认扣费','Post charge'):tr(...review.release),'primary'):
          btn('charge',tr('模拟收到全额账单','Simulate a full bill'))+btn('release',tr(...review.zero))
      }
      if(demo&&!r.stopped)controls=btn('revoke',team?tr('停用 Agent，旧单交给负责人','Stop agent and pass the bill to the team owner'):tr(...review.stop),'primary')+controls
      if(!demo)controls+=btn('gateway',tr('刷新账单','Refresh receipts'))+
        `<a href="/workspace?view=${mode()}&lang=${tr('zh','en')}" target="_blank" rel="noopener">${tr('查账或交给别人','Reconcile or transfer')} ↗</a>`
      const assigned=r.history?.length&&r.handler!=='owner'
      const note=assigned?tr('已指定谁来查账，尚未核实对方接手。','A handler is assigned. Acceptance is unverified.'):''
      action=`<p>${help} ${note}</p><div class="controls">${controls}</div>`
    }
    show(tr('支出详情','Expense details'),`<div class="line"><span class="tag">${label()}</span>${badge(r.status)}</div>
      <dl>${value('Agent',esc(r.name))}${value(tr('服务','Service'),service(r))}
      ${value(tr('订单号','Order ID'),esc(r.order))}
      ${value(file?tr('申报金额','Reported amount'):tr('申请金额','Requested'),amount(r))}
      ${file?value(tr('账单时间','Statement time'),when(r.at))+(r.payer?value(tr('付款地址','Payer'),esc(r.payer)):''):
        value(tr(...review.held),amount(r,held?r.units:0))+value(tr(...review.charged),r.charged!=null&&!held?amount(r,r.charged):'—')+
        value(tr(...review.available),(r.stopped?tr('已停用 · ','Inactive · '):'')+(available==null?'—':amount(r,available)))+
        value(team?tr('共享余额','Shared balance'):tr(...review.balance),amount(r,ledger().remaining))+
        (r.handler?value(tr('谁来查账','Handler'),r.handler==='owner'?reviewer:esc(r.handlerName||r.name)):'')}
      ${!file&&r.receipt?value(tr('账单金额','Receipt amount'),amount(r,r.receipt.charged)):''}
      ${r.receipt?value(tr('账单编号','Receipt ID'),esc(r.receipt.id)):''}</dl>
      ${action}${log}${file?`<p>${tr('账单编号来自文件，还没向服务商核实。','For reference only. Receipt IDs come from the file and have not been verified with the provider.')}</p>`:''}`)
  }
  function walletDialog(){
    providers=wallets(window)
    show(tr(...review.wallet),wallet?`<p>${esc(wallet.name)}${wallet.chain?' · Chain ID '+wallet.chain:''}</p><code>${wallet.address}</code>
      <p>${tr('仅用于筛选本地账单。断开会清除此页地址，网站授权可在钱包内撤销。','Only used to filter local bills. Disconnect clears the address here. Revoke site access in your wallet.')}</p>
      <div class="controls">${btn('disconnect',tr('断开连接','Disconnect'))}${btn('file',tr('匹配账单','Match bills'),'primary')}</div>`:
      `<p>${tr('选择浏览器扩展。只读取公开地址，不能自动识别 Agent、查询消费或证明账户归属。请勿输入私钥。','Select a browser extension. A public address alone cannot identify agents, fetch bills or prove ownership. Never enter a private key.')}</p>
      <div class="controls">${providers.map((w,i)=>btn('provider-'+i,esc(w.name),'primary')).join('')}</div>
      ${providers.length?'':`<p>${tr('未检测到钱包。请在支持 Substrate（如 Polkadot.js）或 EVM 的钱包浏览器中打开，或直接导入账单。','No wallet detected. Open in a browser with a Substrate extension such as Polkadot.js or an EVM wallet, or import bills directly.')}</p>`}
      <div class="controls">${btn('file',tr(...review.import))}${btn('step-2',tr('跳过，接入 Agent →','Skip to agent setup →'))}</div>`)
  }
  function disconnect(){
    const stop=unwatch
    unwatch=wallet=imported=null
    notice=()=>tr('钱包已断开，本地账单已清除。','Wallet disconnected. Local bills cleared.')
    go(1)
    if(!samples[mode()])sync('demo')
    stop?.()
  }
  async function openProvider(i){
    const id=++attempt
    provider=providers[i]
    show(tr(...review.wallet),`<p>${tr('请在钱包中允许访问公开地址。','Allow public address access in the wallet.')}</p>`)
    const result=await provider.open()
    if(attempt!==id||!modal.open)return
    accounts=result
    if(!accounts.addresses.length)throw Error('EMPTY')
    show(tr('选择公开地址','Choose a public address'),`<p>${esc(provider.name)}${accounts.chain?' · Chain ID '+accounts.chain:''}</p>
      <div class="controls">${accounts.addresses.map((address,j)=>btn('account-'+j,address)).join('')}</div>`)
  }
  async function choose(i){
    const {addresses,chain,watch}=accounts
    const address=addresses[i]
    const current={address,chain,name:provider.name}
    wallet=current
    notice=()=>tr('只读地址已连接。可导入带付款地址的账单，或接入网关。','Read-only address connected. Import bills with a payer address or use the gateway.')
    go(2)
    if(!samples[mode()])sync('demo')
    try{
      const stop=await watch(address,()=>{if(wallet===current)disconnect()})
      if(wallet===current)unwatch=stop
      else stop?.()
    }catch{if(wallet===current)disconnect()}
  }
  function importDialog(){
    show(tr('导入本地账单','Import a local statement'),`<p>${tr('只在本页读取 JSON，最多 2 MB、2,000 笔。按模板整理服务商账单，金额用字符串，时间用 UTC，缺回执时省略 receipt。不要包含密钥。','Local JSON only, up to 2 MB and 2,000 rows. Use the template with decimal strings and UTC timestamps. Omit receipt if missing. Exclude all keys and secrets.')}</p>
      <p>USD · TAO · USDC · EUR · CNY</p>
      ${wallet?`<label><input id="match" type="checkbox" checked> ${tr('只看 payer 与当前地址匹配的记录','Only match payer to this address')} · ${short(wallet.address)}</label>`:''}
      <div class="controls">${btn('template',tr('下载模板','Download template'))}
      <label class="primary">${tr('选择 JSON 文件','Choose JSON file')}<input type="file" accept=".json,application/json" id="file"></label></div>`)
    modal.querySelector('#file').onchange=async e=>{
      const file=e.target.files[0],id=++attempt
      if(!file)return
      try{
        if(file.size>2000000)throw Error()
        const match=modal.querySelector('#match')?.checked
        const text=await file.text()
        if(id!==attempt||!modal.open)return
        imported=statement(JSON.parse(text),match?wallet.address:null)
        source='file'
        notice=()=>tr('已导入 ','Imported ')+imported.length+tr(' 笔，本地只读。',' records, read only.')
        go(3)
      }catch(error){
        e.target.value=''
        modal.querySelector('[role=alert]').textContent=error.message==='NO_MATCH'?tr('没有匹配该地址的 payer 记录，请核对文件。','No matching payer. Check the file.'):tr('请检查模板、文件大小、金额和重复单号。原记录未更改。','Check the template, size, amounts and duplicate IDs. Existing records were preserved.')
      }
    }
  }
  function go(next){
    const locationState=new URL(location.href)
    locationState.searchParams.delete('step')
    locationState.searchParams.delete('order')
    if(team)locationState.searchParams.set('view','team')
    else locationState.searchParams.delete('view')
    if(next===3&&source==='gateway')locationState.searchParams.set('records','gateway')
    else locationState.searchParams.delete('records')
    history.replaceState(history.state,'',locationState)
    if(modal.open)modal.close()
    step=next
    if(step!==3)source='demo'
    if(source!=='file')imported=null
    filter='all'
    query=''
    limit=12
    render()
  }
  // Tabs share a ledger, never wallet addresses, files or tool credentials.
  const currentLedger=()=>source==='demo'?'practice/'+mode():source
  function refreshFromOtherTab(){
    if(!refreshPending||loading||modal.open&&!selected)return
    refreshPending=false
    if(source!=='file')sync(source,undefined,step,true)
  }
  if(changes)changes.onmessage=({data})=>{
    if(data==='practice/personal'||data==='practice/team'){
      if(data!==currentLedger())delete samples[data.split('/')[1]]
    }
    if(data!==currentLedger()||source==='file')return
    refreshPending=true
    refreshFromOtherTab()
  }
  modal.addEventListener('close',refreshFromOtherTab)
  async function sync(target,body,nextStep=step,background=false){
    if(loading)return
    loading=true
    const open=modal.open
    const row=selected
    const demo=target==='demo'
    const url=demo?'/api/practice/'+mode():'/api/workspace'
    root.inert=true
    if(open)modal.querySelectorAll('button').forEach(b=>b.disabled=true)
    try{
      const res=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
      const result=await res.json()
      if(!res.ok)throw Error(result.error)
      if(demo)samples[mode()]=result
      else snapshot=result
      if(body)changes?.postMessage(demo?'practice/'+mode():'gateway')
      source=target
      imported=null
      notice=demo?null:()=>tr('已更新 · 本浏览器工作区','Updated · browser workspace')
      if(background&&!open)render()
      else if(!open||!row)go(nextStep)
      else {
        render()
        const next=rows().find(r=>r.order===row.order&&r.netuid===row.netuid&&r.origin===row.origin)
        if(next&&modal.open&&next.requestId===row.requestId)detail(next)
        else modal.close()
      }
    }catch(error){
      loading=false
      notice=()=>error.message==='DENY_LIMIT'?tr('可用额度不足，申请未获批准。','Insufficient credits. Approval declined.'):
        ['NOT_WAITING','NOT_PENDING','RETRY','INVALID_RECEIPT','RECEIPT_REQUIRED','INACTIVE','SESSION_EXPIRED'].includes(error.message)?
        tr('记录已变或会话到期。请重新读取后再操作。','Records changed or session expired. Reload before continuing.'):
        tr('无法确认账本状态。请重新读取，不要重复提交。','Could not verify the ledger. Reload before submitting again.')
      if(modal.open)modal.close()
      render()
      if(!root.querySelector('[data-go=retry]'))root.querySelector('[role=status]').insertAdjacentHTML('beforeend',btn(demo?'retry':'gateway',tr('重新读取','Reload')))
    }finally{
      root.inert=false
      loading=false
      modal.querySelectorAll('button').forEach(b=>b.disabled=false)
      refreshFromOtherTab()
    }
  }
  async function action(e){
    const id=e.target.closest('[data-go]')?.dataset.go
    if(!id||loading)return
    notice=null
    try{
      if(id==='close')return modal.close()
      if(id==='personal'||id==='team'){
        team=id==='team'
        if(step===3 && source!=='demo')go(3)
        else await sync('demo')
        return
      }
      if(id.startsWith('step-')){
        const next=Number(id.slice(5))
        if(next!==3&&!samples[mode()])return await sync('demo',undefined,next)
        return go(next)
      }
      if(id.startsWith('row-'))return detail(rows()[Number(id.slice(4))])
      if(id==='wallet')return walletDialog()
      if(id.startsWith('provider-'))return await openProvider(Number(id.slice(9)))
      if(id.startsWith('account-'))return await choose(Number(id.slice(8)))
      if(id==='disconnect')return disconnect()
      if(id==='file')return importDialog()
      if(id==='template')return save('statement',wallet?[{...template[0],payer:wallet.address}]:template)
      if(id==='more'){limit+=12;return list()}
      if(id==='reset'){
        if(confirm(tr('重置当前示例？不会更改接入网关的记录。','Reset this example? Gateway records will be kept.')))await sync('demo',{action:'reset'})
        return
      }
      if(id==='clear'){
        imported=null
        source='demo'
        go(3)
        if(!ledger())await sync('demo')
        return
      }
      if(['demo','retry'].includes(id))return await sync('demo')
      if(id==='export'&&ledger())return save(source==='demo'?'gamma-example-'+mode():'workspace',{...ledger(),simulation:true})
      if(id==='gateway')return await sync('gateway',undefined,3)
      const r=selected
      if(!r||source==='file')return
      const ref={order:r.order,netuid:r.netuid,requestId:r.requestId}
      if(['approve','reject'].includes(id)&&r.status==='waiting')
        return await sync(source,{...ref,action:id,agent:r.origin})
      if(r.status!=='pending')return
      if(id==='revoke'&&source==='demo')return await sync(source,{...ref,action:id,agent:r.origin})
      if(['charge','release'].includes(id)&&!r.receipt)
        return await sync(source,{...ref,action:'receipt',agent:r.handler,charged:id==='charge'?r.units:0})
      if(id==='apply'&&r.receipt)
        return await sync(source,{...ref,action:r.receipt.charged?'settled':'released',agent:r.handler,receipt:r.receipt.id})
    }catch(error){
      notice=()=>id.startsWith('provider-')?tr('连接未完成。请解锁钱包并授权可用地址，或关闭后改用账单。','Could not connect. Unlock the wallet and share a supported address, or close and import a statement.'):
        error.message==='DENY_LIMIT'?tr('余额不足，未批准。请拒绝或核对剩余额度。','Insufficient credits. Reject or check the available balance.'):
        tr('没查到操作结果，请刷新记录再看。','Result unconfirmed. Refresh gateway records to check.')
      if(modal.open)modal.querySelector('[role=alert]').textContent=notice()
      else render()
    }
  }
  modal.onclick=root.onclick=action
  render()
  if(params.get('records')==='gateway')sync('gateway',undefined,3)
  else {
    const entry=Number(params.get('step'))
    sync('demo',undefined,[2,3].includes(entry)?entry:1).then(()=>{
      if(entry===3 && params.get('order')===review.order && !team && source==='demo'){
        const row=rows().find(r=>r.order===review.order)
        if(row)detail(row)
      }
    })
  }
}
