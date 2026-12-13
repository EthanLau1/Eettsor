import { readFileSync } from 'node:fs'
import { inspectHandover } from '../app/handover-inspection.js'

function options(args) {
  const allowed=['--source','--file','--at','--order','--netuid','--publisher']
  const values=new Map()
  for (let i=0;i<args.length;i+=2) {
    const key=args[i],value=args[i+1]
    if (!allowed.includes(key) || values.has(key) || !value || value.startsWith('--')) throw Error('USAGE')
    values.set(key,value)
  }
  if (!allowed.slice(0,3).every(k=>values.has(k))) throw Error('USAGE')
  const subnet=values.get('--netuid')
  if (subnet && !/^(0|[1-9][0-9]*)$/.test(subnet)) throw Error('USAGE')
  return {source:values.get('--source'),at:values.get('--at'),order:values.get('--order'),
    serviceHotkey:values.get('--publisher'),netuid:subnet===undefined?undefined:Number(subnet),
    snapshot:JSON.parse(readFileSync(values.get('--file'),'utf8'))}
}

try {
  const report=inspectHandover(options(process.argv.slice(2)))
  const s=report.summary
  console.error('交接检查 / Handover inspection ·',report.source,report.at)
  console.error('总项 / Orders',s.total,'· 待接受 / Awaiting acceptance',s.awaitingAcceptance,
    '· 查权缺口 / Lookup gaps',s.unclearAccess,'· 争议 / Disputes',s.disputed,'· 未覆盖 / Incomplete',s.uncovered)
  for (const item of report.items) {
    console.error(item.ref.slice(0,12),item.readable.zh,'\n',item.readable['en-GB'])
  }
  console.log(JSON.stringify(report,null,2))
} catch (error) {
  // Do not echo parser messages, filenames or field values.
  const safe=['SENSITIVE_INPUT','INVALID_INPUT','UTC_REQUIRED','AMBIGUOUS_IDENTITY','USE /audit','USE tests/verify-export.mjs']
  console.error('无法检查 / Inspection failed ·',safe.includes(error.message)?error.message:'Check input / 请检查输入')
  console.error('--source workspace-v16|history-v1 --file FILE --at UTC [--order ID] [--netuid N] [--publisher ID]')
  process.exitCode=1
}
