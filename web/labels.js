import {tr} from './language.js'
const messages = {
  STARTED:["新演练已就绪，A 的旧单超时","New exercise ready. A’s order timed out."],
  RESERVED:["已预留本次请求额度","Credits reserved for this request"],
  TIMEOUT:["Agent A 请求超时，保留原单","Agent A timed out. Original order retained."],
  REVOKED:["已撤销 A 的签名权限","A’s signing rights revoked"],
  A_DENIED:["已在签名前拒绝 A 的新请求","A’s new request blocked before signing"],
  ACCEPTED:["B 已接收待办，尚未获准支出","B accepted the task without spending rights"],
  DECLINED:["B 拒绝接收，待办由负责人保管","B declined. The owner retains the task."],
  GRANTED:["负责人已授予 B 限定额度","The owner granted B a spending limit"],
  B_SETTLED:["B 新单签名成功，已核账","B’s new order signed and reconciled"],
  SETTLED:["原单已结算，释放 $0.000800","Original order settled. $0.000800 released."],
  DUPLICATE:["回执已去重，没有重复扣费","Duplicate receipt ignored. No second charge."],
  MISSING:["未查到回执，保留原账","No receipt found. Ledger unchanged."],
  CONFLICT:["同版金额冲突，保留争议额度","Conflicting amounts for the same revision. Disputed funds held."],
  CORRECTED:["采用第 3 版回执，累计 $0.001500","Revision 3 applied. Total $0.001500."],
  STALE:["旧版回执已忽略","Earlier receipt ignored"],
  MISMATCH:["服务余额不符，已冻结新支出","Service balance mismatch. New spending frozen."],
  PENDING:["尚未结算，保留原账","Settlement pending. Ledger unchanged."],
  KEY_EXPOSED:["原钥存在副本，无法确认全面停权","A key copy exists. Full revocation cannot be confirmed."],
  BOUNDARY:["已验证三个授权边界","Three authorisation limits tested"],
  INTERRUPTED:["签名中断，保留未决金额并冻结","Signing interrupted. Pending funds held and spending frozen."],
  OMITTED:["漏报旧单，拒绝新积分","Order omitted. No further points."],
  FALSE_CLEAR:["未按账本披露，拒绝新积分","Ledger mismatch. No further points."],
  SELF_REVIEW:["提交人不能自审","Submitters cannot review their own work"],
  SUBMITTED:["已按实披露，提交方获得 5 分","Accurate disclosure. Submitter earns 5 points."],
  VERIFIED:["复核一致，复核方获得 5 分","Review matches. Reviewer earns 5 points."],
  ALREADY_SUBMITTED:["已经提交，不重复得分","Already submitted. No extra points."],
  ALREADY_VERIFIED:["已经复核，不重复得分","Already reviewed. No extra points."],
  NO_SUBMISSION:["请先提交清单","Submit the record first"],
  STALE_REVIEW:["责任状态变动，请重新提交","Obligations changed. Submit again."],
  NOT_READY:["请先由 B 接收","B must accept first"],
  IN_FLIGHT:["正在处理另一操作，请稍后刷新","Another operation is running. Refresh shortly."],
  RESET_REQUIRED:["本轮操作已达上限，请导出后重置","Operation limit reached. Export and reset."],
  BUDGET:["额度不足或授额超出可用范围","Insufficient funds or limit exceeds balance"],
  DUPLICATE_ORDER:["已处理此业务号","Order ID already processed"],
  FROZEN:["风险未解除，暂停新支出","Unresolved risk. Spending paused."],
  NO_SESSION:["本次演练已过期，请重置","Exercise expired. Reset to continue."],
  SERVICE_ERROR:["服务暂时不可用，请重新加载","Service unavailable. Reload the page."],
  STALE_SESSION:["其他窗口已重置，请刷新页面","Reset in another window. Refresh the page."],
  RETRY:["状态已变化，请刷新后核对","State changed. Refresh to check."],
  GRANT_FIRST:["请先由负责人授额","The owner must approve a limit first"],
  REVOKE_FIRST:["请先撤销旧权限","Revoke the old permissions first"],
  ACCEPT_FIRST:["请先接收旧单","Accept the original order first"],
  ALREADY_REVOKED:["原权限已撤销","Access already revoked"],
  GRANTED_ALREADY:["已经授额","Limit already approved"],
  ALREADY_ACCEPTED:["B 已经接收","B has already accepted"],
  OP_CONFLICT:["同一操作编号不得改变内容","The same operation ID must keep the same request"],
}
const label = (table,key) => Object.hasOwn(table,key) ? tr(...table[key]) : undefined
export const message = code => label(messages,code)
export const scenarios = {
  normal:["正常","Normal"],
  duplicate:["重复","Duplicate"],
  missing:["缺失","Missing"],
  conflict:["冲突","Conflict"],
  pending:["仍在途","In progress"],
  corrected:["修订版","Revised"],
  mismatch:["余额不符","Balance mismatch"],
}
const statuses = { settled:["已结算","Settled"], pending:["待核","Pending"], missing:["缺回执","No receipt"], conflict:["争议","Disputed"] }
export const money = (value) => '$' + (value / 1000000).toFixed(6)
export const when = (at) => new Date(at).toLocaleTimeString(document.documentElement.lang, { hour12: false })
export const names = {A:'Agent A',B:'Agent B',get owner(){return tr("负责人","Owner")},get reviewer(){return tr("复核方","Reviewer")}}
export const status = code => label(statuses,code)

const workspace = {
  REVIEW_REQUIRED:['等待审批，尚未预留','Awaiting approval, no hold'],
  DENY_REJECTED:['申请已拒绝','Request rejected'],
  NOT_WAITING:['申请状态已变，请刷新','Request changed. Refresh the list.'],
  approve:['已同意','Approved'],reject:['已拒绝','Rejected'],
  DENY_SCOPE:['不在授权范围','Outside grant'],INACTIVE:['权限失效','Inactive grant'],
  INVALID_GRANT:['超出上级授权范围','Outside parent grant'],PAUSE:['暂停','Paused'],
  BATCH:['批量创建','Batch created'],RETIRE:['批量停用','Bulk revocation'],
  SUCCESSOR:['指定查账人','Successor set'],BUDGET:['预算已设置','Budget set'],
  WAIT:["待重查","Retry scheduled"],EXPIRED:["已过期","Expired"],conflict:["争议","Disputed"],DENY_FROZEN:["已冻结","Frozen"],
  SERVICE_REQUIRED:["该单号已有不同范围的记录，请核对子网或更换新单号","Check the subnet or use a new ID for a new order"],
  CREATE:["已授权","Authorised"], REVOKE:["已停用","Revoked"], ALLOW:["已留出","On hold"], DENY_REVOKED:["撤权拦截","Blocked after revocation"], DENY_LIMIT:["额度或订单数超限","Credit or order limit exceeded"],
  DENY_DUPLICATE:["订单冲突","Order conflict"], REPLAY:["重复请求，未新增预留","Repeat request, no further credits reserved"], transfer:["已指定处理人","Handler assigned"], released:["未扣费","No charge"], settled:["已扣费","Charged"],
  NAME_TAKEN:["名称已存在，请换一个名称","Name already in use. Choose another."], RETRY:["状态有变，请刷新重试","Records changed. Refresh and try again."], INVALID_AGENT:["请检查名称、额度，以及有效期","Check the name and limit. Check the lifetime."],
  receipt:["已生成模拟账单","Simulated receipt created"], SESSION_EXPIRED:["会话过期，请刷新页面","Session expired. Refresh the page."], pending:["待核对","Pending review"], INVALID_ORDER:["请检查单号与积分","Check the order ID and credits"]
}
export const workspaceLabel = code => typeof code==='string' ? label(workspace,code) ?? label(workspace,code.toUpperCase()) : undefined
