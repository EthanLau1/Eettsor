// No signing or transaction APIs. Keep the selected public address in this tab only.
export function wallets(host) {
  const options=[]
  for(const [name,provider] of Object.entries(host.injectedWeb3??{})) {
    if(typeof provider?.enable!=='function')continue
    options.push({name:'Substrate · '+name,async open(){
      const {accounts}=await provider.enable('Gamma Exit')
      const list=values=>values.map(a=>a.address).filter(isSubstrate)
      return {addresses:list(await accounts.get()),watch(address,disconnect){
        return accounts.subscribe?.(values=>{
          if(!list(values).includes(address))disconnect()
        })
      }}
    }})
  }
  const eth=host.ethereum
  if(typeof eth?.request==='function')options.push({name:'EVM',async open(){
    const addresses=(await eth.request({method:'eth_requestAccounts'})).filter(isEvm)
    const chain=await eth.request({method:'eth_chainId'})
    if(!/^0x[0-9a-f]+$/i.test(chain))throw Error('CHAIN')
    return {addresses,chain:BigInt(chain).toString(),watch(address,disconnect){
      const listeners=['accountsChanged','chainChanged','disconnect']
      for(const event of listeners)eth.on?.(event,disconnect)
      return ()=>{for(const event of listeners)eth.removeListener?.(event,disconnect)}
    }}
  }})
  return options
}

const isEvm=value=>typeof value==='string' && /^0x[0-9a-f]{40}$/i.test(value)
// Format check only. No claim about key ownership, address checksum or network membership.
const isSubstrate=value=>typeof value==='string' && /^[1-9A-HJ-NP-Za-km-z]{46,49}$/.test(value)
export const publicAddress=value=>isEvm(value)||isSubstrate(value)
export function sameAddress(a,b) {
  return isEvm(a)&&isEvm(b)?a.toLowerCase()===b.toLowerCase():Boolean(a)&&a===b
}
