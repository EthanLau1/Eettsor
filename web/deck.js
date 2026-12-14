import {steps,review} from './review-copy.js'

// The deck is a walkthrough. Links only open the current example and never approve or reset it.
const slides = [
  [
    ['先选个人或企业','Choose Personal or Business'],
    ['Agent 要花钱，我怎么管？','How do I control what my agent spends?'],
    ['先选「个人」，跟着翻译助手 Atlas 走一遍。想查旧账，就导入账单。连接钱包后，可以只看这个地址的账单。只想试试审批？直接看下一步。',
     'Choose Personal to follow Atlas, a translation agent. Import bills to check past spending. Connect a wallet to filter bills by address. To try an approval, go straight to the next step.'],
    [review.wallet,review.import,['只读地址，不签名、不转账','Read the address only. No signing or transfers.']]
  ],
  [
    ['设置谁能花钱','Choose who can spend'],
    ['怎么让 Atlas 花钱前先问我？','How do I get Atlas to ask before spending?'],
    ['给自己的 Agent 起名、设上限，再选「每笔都要我同意」。可以用 n8n 或 HTTP 发申请。演示里已经有 Atlas，直接用它就行。',
     'To connect your own agent, name it, set a limit and choose Ask me every time. Send a request via n8n or HTTP. Atlas is already set up for this demo.'],
    [['个人 · 给每个 Agent 设上限','Personal · limit each agent'],['企业 · 团队共用一笔预算','Business · share a team budget'],['两个入口用的是同一个测试工作区','Both views use one test workspace']]
  ],
  [
    ['个人示例 · 测试积分','Personal example · test credits'],
    ['Atlas 想花 12 积分，你同意吗？','Atlas asks for 12 credits. Do you agree?'],
    ['点 Atlas 旁的「审核」。它想用 Yugos 做翻译。点「同意，先留出 12 积分」，预算就从 268 变成 256。这 12 积分还没扣。拒绝就不占预算。',
     'Select Review next to Atlas. It wants to use Yugos for a translation. Choose Approve and set aside 12 credits. The budget falls from 268 to 256. Nothing has been charged. Rejecting leaves the budget unchanged.'],
    [['订单号','Order ID',review.order],['申请金额','Requested','12'],['同意前的预算','Budget before approval','268']]
  ],
  [
    [review.order+' · 停用后','After stopping Atlas · '+review.order],
    ['停用 Atlas，旧账谁来查？','Who checks the bill after Atlas stops?'],
    ['点「停用 Agent，旧单我来查」。Atlas 在这里不能再花钱了。刚才的订单可能还会扣费，所以先留着这 12 积分，等账单来。',
     'Choose Stop agent and take over this bill. Atlas can no longer spend here. The earlier order could still cost money, so keep the 12 credits on hold until the bill arrives.'],
    [[...review.available,'0'],[...review.held,'12'],[...review.balance,'256']]
  ],
  [
    [review.order+' · 核对账单','Check the bill · '+review.order],
    ['账单写着 0，预算怎么还没变？','The bill says zero. Why is the budget unchanged?'],
    ['点「模拟收到 0 积分账单」。先核对单号和金额，再点「确认没扣费，放回预算」。没收到账单时，别把费用当成 0。',
     'Select Simulate a zero bill. Check the order ID and amount, then choose Confirm no charge and restore budget. A missing bill does not mean the service was free.'],
    [['确认前的预算','Budget before confirmation','256'],[...review.charged,'0'],[...review.balance,'268']]
  ],
  [
    [review.order+' · 处理记录','Activity · '+review.order],
    ['这笔钱最后花了吗？','Did we spend those 12 credits?'],
    ['点 Atlas 旁的「查账」，看「处理记录」。你同意过这笔申请，后来停用了 Atlas，最后一分没扣。换人查账时，还要确认对方已接手、能查到原单。',
     'Select Check bill next to Atlas and look at Activity. You approved the request, then stopped Atlas. The final charge was zero. If someone else takes over, check that they accepted and can find the order.'],
    [['最初申请','Requested','12'],['放回预算','Returned to budget','12'],['仅用测试积分，没有真实付款','Test credits only. No real payment.']]
  ]
]


export function showDeck(root,standalone=false){
  let page=0
  const button=(id,label,off=false)=>`<button data-act="${id}" ${off?'disabled':''}>${label}</button>`
  const readPage=()=>/^#[1-6]$/.test(location.hash)?Number(location.hash.slice(1))-1:0
  function present(i){
    page=Math.min(slides.length-1,Math.max(0,i))
    const lang=new URLSearchParams(location.search).get('lang')
    const mode=lang==='en'?'en':lang==='zh'?'zh':'both'
    const pair=([zh,en])=>(mode!=='en'?'<span lang="zh-CN">'+zh+'</span>':'')+(mode!=='zh'?'<span lang="en-GB">'+en+'</span>':'')
    const words=(zh,en)=>mode==='en'?en:mode==='zh'?zh:zh+' · '+en
    const [label,title,caption,list]=slides[page]
    const target='#'+(page+1)
    if(location.hash!==target) history.replaceState(null,'',location.pathname+location.search+target)
    document.documentElement.lang=mode==='en'?'en-GB':'zh-CN'
    document.title='Gamma Exit · '+words('支出审核与交接','Spending and handover')+' '+(page+1)+'/6'
    root.className='presentation '+mode
    const languages=[['both','双语 / Both'],['zh','中文'],['en','English (UK)']]
    const picker=languages.map(([k,v])=>'<a href="'+(k==='both'?location.pathname:'?lang='+k)+target+'" '+(mode===k?'aria-current="true"':'')+'>'+v+'</a>').join('')
    const link=path=>(standalone?'http://127.0.0.1:4198':'')+path+(mode==='en'?(path.includes('?')?'&':'?')+'lang=en':'')
    const step=Math.min(page,2)
    const href=link(step===0?'/':step===1?'/?step=2':'/?step=3&order='+review.order)
    const jump=step===0?words('打开首页','Open app'):step===1?words('接入 Agent','Connect agent'):words('打开这笔订单','Open this order')
    root.innerHTML=`<header><a class="project-name" href="${link('/')}">Gamma Exit</a><nav aria-label="语言 / Language">${picker}</nav></header>
    <article aria-live="polite">
      <div class="path">${steps.map((item,n)=>`<div ${n===step?'aria-current="step"':''}><em>${n+1}</em>${mode==='both'?item.map(t=>'<span>'+t+'</span>').join(''):words(...item)}</div>`).join('<i></i>')}</div>
      <small>V17.0　/　BITTENSOR　 ·　${words(...label)}</small>
      <h1>${pair(title)}</h1>
      <p>${pair(caption)}</p>
      <section>${list.map(([zh,en,n])=>'<b>'+pair([zh,en])+(n?'<strong>'+n+'</strong>':'')+'</b>').join('')}</section>
      <footer><div>Eettsor　/　Ethan　 ·　0${page+1} / 06</div>
      <nav>${page<5?`<a class="jump" href="${href}" target="_blank" rel="noopener">${jump} ↗</a>`:''}${button('prev',words('上一页','Previous'),!page)}${page<5?button('next',words('下一页','Next')):'<a href="'+href+'" target="_blank" rel="noopener" class="open">'+jump+' →</a>'}</nav></footer>
    </article>
    ${standalone?'<small>'+words('现场演练请先启动本机 4198 服务','For live exercises, start the local server on port 4198')+'</small>':''}
    <nav class="tools">
      <a href="${link('/')}">${words('费用审核','Spending')} ↗</a>
      <a href="${link('/workspace?approval=1&view=team')}">${words('企业接入','Business setup')}</a>
      <a href="${link('/workspace?example=1')}">${words('检查示例旧单','Inspect a sample order')}</a>
      <a href="${link('/?handover=1')}">${words('交接演练','Handover')}</a>
      <a href="${link('/audit')}">${words('签名演练','Signature demo')}</a>
    </nav>`
    window.scrollTo(0,0)
  }
  root.onclick=e=>{
    const action=e.target.dataset.act
    if(action==='next'||action==='prev')present(page+(action==='next'?1:-1))
  }
  window.onhashchange=()=>present(readPage())
  document.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight')present(page+(e.key==='ArrowRight'?1:-1))}
  present(readPage())
}
