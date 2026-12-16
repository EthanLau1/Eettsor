// One route table and security policy for the local server and the hosted Worker.
export const webFiles=['index.html','app.js','scale.js','base.css','styles.css','wallet.jpg',
  'audit.js','audit.css','workspace.js','workspace.css']

export function assets(files){
  const photo=files['/wallet.jpg']
  if(typeof photo==='string')files['/wallet.jpg']=Uint8Array.from(atob(photo),c=>c.charCodeAt(0))
  return request=>asset(request,files)
}

export function asset(request, files) {
  const url = new URL(request.url)
  const path = url.pathname
  const pages = ['/', '/index.html', '/deck', '/deck/', '/audit', '/workspace']
  const page = pages.includes(path)
  const file = page ? '/index.html' : path
  if (!Object.hasOwn(files, file)) return new Response('Not found', {status:404})
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed', {status:405})
  let body = files[file]
  const nonce = crypto.randomUUID().replaceAll('-', '')
  if (page) {
    const app = path === '/audit' || url.searchParams.has('stage') && (path === '/workspace' || path === '/')
      ? 'audit' : path === '/workspace' ? 'workspace' : 'app'
    if (app !== 'app') body = body.replace('/app.js','/'+app+'.js').replace('/styles.css','/'+app+'.css')
    body = body.replace('<script defer', '<script nonce="'+nonce+'" defer')
  }
  const type = page ? 'text/html' : file.endsWith('.css') ? 'text/css' : 'text/javascript'
  return new Response(request.method==='HEAD' ? null : body, {headers:{
    'Content-Type': file==='/wallet.jpg'?'image/jpeg':type+'; charset=utf-8',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'nonce-"+nonce+"'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    'Cache-Control':'no-cache', 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'
  }})
}
