// Zero-install local edition. The two optional integrations remain on the hosted site.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { session } from './app/session.js'

const db = new DatabaseSync(process.env.GE_DB || 'mvp.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS states (k TEXT PRIMARY KEY,v INTEGER,data TEXT,expires INTEGER)')
const store = {
  load: k => db.prepare('SELECT * FROM states WHERE k=?').get(k),
  create(k,data,expires) {
    db.prepare('DELETE FROM states WHERE expires<=?').run(Date.now())
    return db.prepare('INSERT OR IGNORE INTO states VALUES (?,0,?,?)').run(k,data,expires).changes
  },
  cas: (k,v,data) => db.prepare('UPDATE states SET data=?,v=v+1 WHERE k=? AND v=? AND expires>?').run(data,k,v,Date.now()).changes
}
const port = Number(process.env.PORT || 4178), origin = 'http://127.0.0.1:'+port
const files = new Map([['/app.js',['stage.js','text/javascript']],['/styles.css',['stage.css','text/css']]])
files.set('/scale.js',['scale.js','text/javascript'])
for (const module of ['replay','authority','obligations','services','flow','review','ledger','reconciliation'])
  files.set('/app/'+module+'.js',['../app/'+module+'.js','text/javascript'])
for (const path of ['/','/deck','/deck/']) files.set(path,['index.html','text/html'])
createServer(async (req,res)=>{
  const end = (code,body='') => {res.statusCode=code;res.end(body)}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'")
  if ('http://'+req.headers.host!==origin || (req.headers.origin && req.headers.origin!==origin)) return end(403)
  try {
    const {pathname:path,searchParams} = new URL(req.url,origin)
    if (req.method==='GET' && ['/workspace','/audit'].includes(path)) {
      const hosted=new URL(path,'https://gamma-exit-eettsor.right-coati-3274.chatgpt.site')
      if(searchParams.get('lang')==='en') hosted.searchParams.set('lang','en')
      if(path==='/workspace' && searchParams.get('example')==='1') hosted.searchParams.set('example','1')
      res.setHeader('Location',hosted.href)
      return end(302)
    }
    if (req.method==='GET' && files.has(path)) {
      const [name,type] = files.get(path)
      res.setHeader('Content-Type',type+'; charset=utf-8')
      const read=file=>readFileSync(new URL('./web/'+file,import.meta.url),'utf8')
      return end(200,(name==='stage.js'?read('language.js').replace(/^export /gm,'')+'\n':'')+read(name))
    }
    if (path!=='/api/exit' || !['GET','POST'].includes(req.method)) return end(404)
    let body=''
    if (req.method==='POST') {
      if (req.headers['content-type']!=='application/json') return end(415)
      for await (const chunk of req) { body+=chunk; if(body.length>2048) return end(413) }
    }
    const input=JSON.parse(body||'{}')
    if (!input || Object.getPrototypeOf(input)!==Object.prototype) return end(400)
    const request=new Request(origin+path,{method:req.method,headers:req.headers})
    const result=await session(request,store,input,(data,status,headers)=>Response.json(data,{status,headers}))
    result.headers.forEach((v,k)=>res.setHeader(k,v))
    end(result.status,await result.text())
  } catch(e) { end(e instanceof SyntaxError ? 400 : 500) }
}).listen(port,'127.0.0.1',()=>console.log(origin))
