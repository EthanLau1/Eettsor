// Pinned sandbox identities, not a live routing table. One account per workspace.
export const services = [
  {netuid:34, provider:'Yugos', serviceHotkey:'5HjBSeeoz52CLfvDWDkzupqrYLHz1oToDPHjdmJjc4TF68LQ'},
  {netuid:64, provider:'Chutes', serviceHotkey:'5CS3g6nVJM6ouns8n9buN9CzFf2C1YDHVcVGRcxoirKs2xbV'},
  {netuid:51, provider:'Lium', serviceHotkey:'5FTVrwEpjvpNeKwczFtYjs62GHKKLHLCdqCThtj2unZouKg1'},
]
// Never relabel an old unscoped hold as a verified publisher.
export function serviceFor({netuid, provider, serviceHotkey}) {
  if (netuid === undefined && provider === undefined && serviceHotkey === undefined)
    return {provider:'Legacy'}
  return services.find(s => s.netuid === netuid &&
    (provider === undefined || s.provider === provider) &&
    (serviceHotkey === undefined || s.serviceHotkey === serviceHotkey))
}

// Both the gateway and the statement viewer use the full, original service identity.
// 网关和查账页共用完整的原单身份，旧单保留空字段。
const prefixes = new Map(services.map(({netuid,provider,serviceHotkey})=>
  [netuid,{provider,serviceHotkey,prefix:JSON.stringify([netuid,provider,serviceHotkey]).slice(0,-1)+','}]))
export function identity({netuid,provider,serviceHotkey,order}) {
  const service=prefixes.get(netuid)
  if(service && service.provider===provider && service.serviceHotkey===serviceHotkey && typeof order==='string')
    return service.prefix+JSON.stringify(order)+']'
  return JSON.stringify([netuid,provider,serviceHotkey,order])
}
export const validReceipt = (r,key,limit=2000) => r.key===key && !!r.rid &&
  Number.isSafeInteger(r.charge) && r.charge>=0 && r.charge<=limit
