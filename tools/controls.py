"""A SDK, B receipt fields, C independent SQL / SDK、原生回执字段和独立 SQL 对照。"""
import json, hashlib, sqlite3, sys, time, platform
from pathlib import Path
import bittensor as bt
from bittensor.sp_core import Keypair, CRYPTO_SR25519

def measure(folder):
    plan=json.loads((folder/'plan.json').read_text())
    raw=(folder/'inputs.ndjson').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==plan['inputHash']
    inputs=[json.loads(line) for line in raw.splitlines()]
    result={'agents':plan['agents'],'orders':len(inputs),'sha256':plan['inputHash']}
    # A: real SDK with development identities and no network. Never persist private material.
    signer=Keypair.create_from_uri('//Dave',CRYPTO_SR25519)
    receiver=Keypair.create_from_uri('//Bob',CRYPTO_SR25519).ss58_address
    start=time.perf_counter()
    for i,agent,*_ in inputs:
        body=json.dumps([i,agent,1]).encode()
        headers=bt.http_auth.sign(signer,method='POST',path='/offline',body=body,receiver_ss58=receiver)
        caller=bt.http_auth.verify(headers,body,method='POST',path='/offline',self_hotkey_ss58=receiver,
            expected_crypto_type=CRYPTO_SR25519,nonce_store=bt.http_auth.InMemoryNonceStore())
        if caller.hotkey_ss58!=signer.ss58_address: raise ValueError(i)
    result['A']={'sdk':bt.__version__,'verified':len(inputs),'handover':None,'seconds':time.perf_counter()-start}
    # B: local projection of the SN34 receipt fields. No access to the operator console.
    from bittensor import services
    ops={}
    spec=json.loads((Path(__file__).resolve().parents[1]/'evidence/lookup.json').read_text())
    services._operations(services._Spec(spec),'https://api.yugos.ai/v1/gamma/openapi.json',False,ops)
    lookup=ops['lookupReceipt']
    start=time.perf_counter()
    counts={'missing':0,'conflict':0,'zero':0,'paid':0}
    for i,agent,lost,delayed,bills in inputs:
        method,_,path,headers,_=lookup.prepare({'protocol':'chat_completions','idempotency-key':'r'+str(i)})
        if method!='GET' or headers['idempotency-key']!='r'+str(i) or path!='/v1/receipts/lookup?protocol=chat_completions':
            raise ValueError('lookupReceipt')
        fields=[dict(settlement_revision=v,charge_microusd=str(c),billing_status='finalized') for v,c in bills]
        if not fields: counts['missing']+=1; continue
        latest=max(r['settlement_revision'] for r in fields)
        amounts={int(r['charge_microusd']) for r in fields if r['settlement_revision']==latest}
        counts['conflict' if len(amounts)!=1 else 'zero' if amounts=={0} else 'paid']+=1
    result['B']={'prepared':len(inputs),'offlineFieldProjection':counts,'nativeTool':None,'handover':None,'seconds':time.perf_counter()-start}
    # C: standalone SQL reference, same grants, transfers, 1-credit holds and evidence.
    start=time.perf_counter()
    db=sqlite3.connect(folder/'control.sqlite')
    db.executescript('''
      CREATE TABLE agents(id INTEGER PRIMARY KEY,parent INTEGER,cap INTEGER,off INTEGER DEFAULT 0);
      CREATE TABLE orders(id INTEGER PRIMARY KEY,origin INTEGER,handler INTEGER);
      CREATE TABLE evidence(id INTEGER,revision INTEGER,amount INTEGER);
      CREATE INDEX lookup ON evidence(id,revision);
    ''')
    db.executemany('INSERT INTO agents(id,parent,cap) VALUES(?,?,?)',((a,a-a%10,100 if a%10 else 1000) for a in range(plan['agents'])))
    db.executemany('INSERT INTO orders VALUES(?,?,?)',((i,a,a) for i,a,*_ in inputs))
    db.execute('UPDATE agents SET cap=cap-(SELECT count(*) FROM orders JOIN agents AS child ON child.id=origin WHERE child.id=agents.id OR child.parent=agents.id)')
    assert db.execute('SELECT min(cap),max(cap) FROM agents').fetchone()==(0,0)
    heirs=plan['exits']
    db.executemany('UPDATE agents SET off=1 WHERE id=? OR parent=?',((a,a) for a in heirs[:-1]))
    db.execute('UPDATE orders SET handler=? WHERE origin IN (SELECT id FROM agents WHERE off=1)',(heirs[-1],))
    db.execute('UPDATE agents SET off=1 WHERE id=? OR parent=?',(heirs[-1],heirs[-1]))
    db.execute('UPDATE orders SET handler=-1 WHERE handler IN (SELECT id FROM agents WHERE off=1)')
    db.commit()
    db.close()
    recovery=time.perf_counter()
    db=sqlite3.connect(folder/'control.sqlite')
    assert db.execute('SELECT count(*) FROM orders').fetchone()[0]==len(inputs)
    recovered=time.perf_counter()-recovery
    db.executemany('INSERT INTO evidence VALUES (?,?,?)',((i,v,c) for i,_,_,_,bills in inputs for v,c in bills))
    db.commit()
    rows=db.execute('''WITH latest AS (SELECT id,max(revision) revision FROM evidence GROUP BY id)
      SELECT o.id,o.handler,CASE WHEN count(e.amount)=0 THEN 'missing'
        WHEN min(e.amount)!=max(e.amount) THEN 'conflict'
        WHEN min(e.amount)=0 THEN 'zero' ELSE 'paid' END
      FROM orders o LEFT JOIN latest l ON o.id=l.id LEFT JOIN evidence e ON e.id=l.id AND e.revision=l.revision
      GROUP BY o.id ORDER BY o.id''').fetchall()
    seconds=time.perf_counter()-start
    db.close()
    truth=[json.loads(x) for x in (folder/'truth.ndjson').read_text().splitlines()]
    expected={a for a in range(plan['agents']) if a in heirs or a-a%10 in heirs}
    failures=[(i,owner,kind) for (i,owner,kind),(j,label) in zip(rows,truth,strict=True)
              if (i,kind)!=(j,label) or owner!=(-1 if i%plan['agents'] in expected else i%plan['agents'])]
    result['C']={'sqlite':sqlite3.sqlite_version,'python':platform.python_version(),'checked':len(rows),
        'errors':len(failures),'examples':failures[:5],'seconds':seconds,'reopenSeconds':recovered,
        'dbBytes':(folder/'control.sqlite').stat().st_size}
    (folder/'comparison.json').write_text(json.dumps(result,indent=2))
    print(json.dumps(result),flush=True)
    if failures: raise ValueError('SQL reference mismatch / SQL 对照不一致')

if __name__=='__main__':
    for n in [100,500,1000]:measure(Path(sys.argv[1])/str(n))
