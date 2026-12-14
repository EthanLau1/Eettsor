// The app and slides use the same names for steps, buttons and amounts.
export const steps=[
  ['连接钱包','Connect wallet'],
  ['接入 Agent','Connect agent'],
  ['审批和查账','Review spending']
]
export const review={
  wallet:['连接钱包','Connect wallet'],
  import:['导入账单','Import bills'],
  rule:['每笔都要我同意','Ask me every time'],
  open:['审核','Review'],
  trace:['查账','Check bill'],
  log:['处理记录','Activity'],
  held:['已留出','On hold'],
  balance:['预算还剩','Budget left'],
  available:['Agent 还能花','Agent can spend'],
  charged:['实际扣费','Final charge'],
  zero:['模拟收到 0 积分账单','Simulate a zero bill'],
  release:['确认没扣费，放回预算','Confirm no charge and restore budget'],
  stop:['停用 Agent，旧单我来查','Stop agent and take over this bill'],
  approve:n=>['同意，先留出 '+n+' 积分','Approve and set aside '+n+' credits'],
  order:'GX-P-103'
}
