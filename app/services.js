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
