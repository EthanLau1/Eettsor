// Same-origin JSON only. Downloads stay in the browser.
// 仅使用本站接口，导出文件留在本地。
export async function request(url,body,headers={}) {
  const res=await fetch(url,body===undefined?{}:{
    method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)
  })
  const result=await res.json()
  if(!res.ok)throw Error(result.error)
  return result
}

export function save(name,data,indent=2){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,indent)],{type:'application/json'}))
  a.download=name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
