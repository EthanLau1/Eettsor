// Shared wording for the offline report, CLI and both workspace languages.
export const wording={
  assigned:['已指定','Assigned'], unassigned:['未指定','Unassigned'],
  accepted:['已接受','Accepted'], declined:['拒绝接手','Declined'], unknown:['未知','Unknown'],
  observed:['曾查到原单','Lookup observed'], denied:['查询被拒或授权已撤','Lookup denied or grant withdrawn'],
  expired:['已到期','Expired'], pending:['待终账','Pending final bill'],
  reported_charge:['历史扣费','Historical charge'], reported_zero:['历史零元','Historical zero'],
  disputed:['账单争议','Bill disputed'], residual:['外部权限残留','Residual external access'],
  observed_revoked:['有外部撤权记录','External revocation observed'],
  remote_unknown:['外部撤权未核实','External revocation unverified'],
  billing_unknown:['费用未知','Bill unknown'], lookup_unknown:['查询权未核实','Lookup rights unverified'],
  acceptance_unknown:['尚无接受记录','Acceptance unconfirmed'],
  missing_amount:['终账金额或单位不全','Missing final amount or unit'],
  missing_origin:['发起者未知','Origin unknown'], missing_actor:['未找到指定人记录','Handler record missing'],
  no_match:['未匹配原单','No original order found'], timeout:['查询超时','Lookup timed out'],
  future:['已排除检查时刻之后的记录','Later observations excluded'],
  undated:['缺少可用观察时刻','No usable observation time'],
  authority_conflict:['查权证据不可比','Incomparable lookup evidence'],
  acceptance_conflict:['接受记录冲突','Acceptance records conflict'],
  remote_conflict:['外部撤权记录冲突','External access records conflict'],
  identity_mismatch:['原单身份或范围不符','Order identity or scope mismatch'],
  simulated:['仅沙盒记录','Sandbox only'], no_provider_evidence:['无服务商证据','No provider evidence'],
  legacy:['旧单来源不明','Legacy service unknown'],
  handler_inactive:['本地权限已停、过期或范围不符','Local grant inactive or out of scope'],
  stop_external:['请授权方先在外部停权','Ask the authority to revoke external access first'],
  isolate:['隔离并升级复核','Isolate and escalate for review'],
  identify:['补齐旧单来源','Identify the original provider'],
  reassign:['重新指定处理人','Assign another handler'],
  confirm_acceptance:['请指定人确认接手','Ask the handler to confirm acceptance'],
  check_authority:['请独立授权方核对查询权','Ask the independent authority to check lookup rights'],
  inspect_original:['继续核对原单','Check the original order'],
  review:['人工复核现有证据','Review the available evidence'],
  partial:['覆盖不全','Partial coverage'], provided_records_only:['仅限所给记录','Supplied records only']
}
export const dimensions=[
  ['assignment','指定','Assignment'],['acceptance','接受','Acceptance'],['lookup','原单查询','Order lookup'],
  ['billing','费用','Billing'],['remote','外部撤权','External revocation']
]

export function describe(item) {
  const line=i=>[
    ...dimensions.map(([key,...label])=>label[i]+' · '+wording[item[key]][i]),
    ...(item.amount==null?[]:[item.amount+' '+item.unit]),
    ...item.reasons.map(code=>wording[code][i]),
    ['下一步','Next'][i]+' · '+wording[item.next][i]
  ].join(' / ')
  return {zh:line(0),'en-GB':line(1)}
}
