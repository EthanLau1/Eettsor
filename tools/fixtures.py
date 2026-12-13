"""Generate once, share with all four arms / 四组共用固定随机种子与原始输入。"""
import json, random, sys, hashlib
from pathlib import Path

def generate(folder,n,seed):
    rng=random.Random(seed)
    m=n*100
    group=list(range(n))
    rng.shuffle(group)
    exits=group[:n*3//10]
    # A successor is one of the last random exits / 继任者也是随机退出者之一。
    successor=next(i for i in reversed(exits) if i%10==0 or i-i%10 not in exits)
    exits.remove(successor)
    exits.append(successor)
    ranks=list(range(m))
    rng.shuffle(ranks)
    dropped=set(rng.sample(range(m),m//10))
    source=folder/'inputs.ndjson'
    labels=folder/'truth.ndjson'
    with source.open('w') as f,labels.open('w') as truth:
        for i,r in enumerate(ranks):
            kind='missing' if r<m//200 else 'conflict' if r<m*7//1000 else 'zero' if r<m*107//1000 else 'paid'
            charge=int(kind!='zero')
            receipts=[] if kind=='missing' else [[2,charge]]
            if kind=='conflict': receipts.append([2,0])
            if kind in ('paid','zero') and i%7==0: receipts.extend([[1,1-charge],[2,charge]])
            rng.shuffle(receipts)
            row=[i,i%n,i in dropped,m*107//1000<=r<m*127//1000,receipts]
            f.write(json.dumps(row,separators=(',',':'))+'\n')
            truth.write(json.dumps([i,kind])+'\n')
    meta={'seed':seed,'agents':n,'orders':m,'exits':exits,'observationMs':30000,
          'inputHash':hashlib.sha256(source.read_bytes()).hexdigest()}
    (folder/'plan.json').write_text(json.dumps(meta))
    print(n,m,meta['inputHash'])

if __name__=='__main__':
    for n in [100,500,1000]:
        folder=Path(sys.argv[1])/str(n)
        folder.mkdir(parents=True,exist_ok=True)
        generate(folder,n,int(sys.argv[2]) if len(sys.argv)>2 else 161213)
