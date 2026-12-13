import { actorReference, inspectHandover } from '../app/handover-inspection.js'
import { dimensions, wording } from '../app/handover-text.js'
import { tr } from './language.js'

// Keep the source and report together. Polls replace the page snapshot, never this capture.
export function capture(snapshot,loadedAt,selector,at) {
  const report=inspectHandover({source:'workspace-v16',snapshot,...selector,at})
  const serialised=JSON.stringify(snapshot)
  const names=new Map(snapshot.agents.map(a=>[actorReference(a.id),a.name]))
  return {report,loadedAt,selector,names,changed:next=>JSON.stringify(next)!==serialised}
}

function download(report,filename) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
  a.download=filename??('handover-'+report.snapshotId.slice(0,12)+'.json')
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

export function inspectionPanel(box,add,example=false) {
  let snapshot,loadedAt,current
  const label=key=>tr(...wording[key])
  function open(selector) {
    try {
      current=capture(snapshot,loadedAt,selector,new Date().toISOString())
    } catch {
      current={selector}
    }
    paint()
    if (!example) {
      box.focus({preventScroll:true})
      box.scrollIntoView({block:'start'})
    }
  }
  function paint() {
    box.replaceChildren()
    box.hidden=!current
    if (!current) return
    const {report,selector}=current
    const head=add(box,'nav')
    add(head,'b',tr('交接检查 · 只读','Handover check · Read only'))
    if (!example) add(head,'button',tr('关闭','Close')).onclick=()=>{ current=null; paint() }
    if (!report) {
      add(box,'p',tr('无法检查，请核对快照格式和敏感字段。','Check the snapshot format and sensitive fields.'))
      return
    }
    const stale=add(box,'p',tr('已有更新，重新检查','Records changed. Inspect again.'),'stale')
    stale.setAttribute('role','status')
    stale.hidden=!current.changed(snapshot)
    add(box,'small',tr('载入快照','Snapshot loaded')+' · '+current.loadedAt)
    add(box,'small',tr('检查时间','Checked')+' · '+report.at)
    if (!report.items.length) add(box,'p',tr('快照中没有匹配订单','No matching orders in this snapshot'))
    for (const item of report.items) {
      add(box,'p',(item.netuid==null?'Legacy':'SN'+item.netuid)+' · '+selector.order+' · #'+item.ref.slice(0,12))
      add(box,'strong',tr('下一步','Next')+' · '+label(item.next))
      const list=add(box,'dl')
      function field(name,value) {
        add(list,'dt',name)
        add(list,'dd',value??label('unknown'))
      }
      const name=ref=>ref===actorReference('owner')?tr('企业','Organisation'):current.names.get(ref)??ref
      field(tr('原发起者','Origin'),name(item.origin))
      field(tr('指定处理人','Handler'),name(item.handler))
      for (const [key,zh,en] of dimensions) field(tr(zh,en),label(item[key]))
      field(tr('最后记录','Last record'),item.lastObserved?.replace('T',' '))
      add(box,'p',label(item.coverage)+' · '+item.reasons.map(label).join(' / '))
    }
    const actions=add(box,'div','','actions')
    if (example) add(actions,'button',tr('导出示例快照','Export sample snapshot')).onclick=()=>download(snapshot,'sample-workspace.json')
    add(actions,'button',tr('重新检查','Inspect again')).onclick=()=>open(selector)
    add(actions,'button',tr('导出双语报告','Export bilingual report')).onclick=()=>download(report)
  }
  return {
    open,
    update(next,at) {
      snapshot=next
      loadedAt=at
      const stale=box.querySelector('.stale')
      if (stale) stale.hidden=!current.changed(snapshot)
    },
    paint
  }
}
