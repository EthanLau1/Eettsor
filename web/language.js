let en = new URL(location.href).searchParams.get('lang') === 'en'
export const tr = (zh,gb) => en ? gb : zh
export const route = path => path + (en ? '?lang=en' : '')
export function languageButton(redraw) {
  document.documentElement.lang = tr('zh-CN','en-GB')
  if (!location.pathname.startsWith('/deck')) document.title = 'Gamma Exit · ' + (document.querySelector('h1')?.textContent || tr('Agent 权限交接','Agent handover'))
  document.querySelector('meta[name="description"]').content = document.getElementById('spending')
    ? tr('接入钱包或账单，审核 Agent 支出，追溯申请与回执。','Connect a wallet or import bills to review agent spending and trace receipts.')
    : tr('在 Bittensor SN34 演练 Agent 撤权、在途请求核对与责任交接。','Practise revoking agent access, checking outstanding requests and handing over responsibility on Bittensor SN34.')
  document.querySelectorAll('a[href^="/"]:not([download])').forEach(a=>{
    if (!['/','/deck','/workspace','/audit'].includes(a.pathname)) return
    const target=new URL(a.href)
    if(target.origin!==location.origin)return
    if(en) target.searchParams.set('lang','en')
    else target.searchParams.delete('lang')
    // Keep the link relative so the next switch can find it again.
    a.href=target.pathname+target.search+target.hash
  })
  const nav = document.querySelector('header nav')
  if (!nav) return
  const btn = document.getElementById('lang') || document.createElement('button')
  btn.id='lang'
  btn.type='button'
  btn.lang=tr('en-GB','zh-CN')
  btn.textContent=tr('English (UK)','中文')
  if (!btn.isConnected) nav.append(btn)
  btn.onclick = e=>{
    e.stopPropagation()
    const url = new URL(location.href)
    en = !en
    url.searchParams.set('lang',tr('zh','en'))
    history.replaceState(history.state,'',url)
    redraw()
    document.getElementById('lang')?.focus({preventScroll:true})
  }
}
