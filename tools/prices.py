# usage: prices.py <arfigyelo-stat/data> <data.json> <prices.json>
import csv,gzip,glob,json,re,sys
S,D,O=sys.argv[1:4]; F=sorted(glob.glob(S+'/raw/*/*/*.csv.gz'))[-1]
P={r['ean']:r['name'] for r in csv.DictReader(open(S+'/products.csv',encoding='utf-8'))}
I=json.load(open(D,encoding='utf-8'))['ing']; C=['Aldi','Auchan','Lidl','Penny','Spar','Tesco']; B={}
for r in csv.DictReader(gzip.open(F,'rt',encoding='utf-8')):
    if r['chain'] in C: B.setdefault(int(r['category_id']),[]).append(r)
out={}
for k,d in I.items():
    for r in [x for c in d['c'] for x in B.get(c,[])]:
        n=' '.join(P.get(r['ean'],'').split()); n=n.strip(' ,*')
        if d.get('inc') and not re.search(d['inc'],n,re.I) or d.get('exc') and re.search(d['exc'],n,re.I): continue
        try: a=float(r['normal_unit'] or 0); b=float(r['discounted_unit'] or 0); q=float(r['packaging'])
        except ValueError: continue
        u=min([z for z in(a,b) if z>0] or [0])
        if not u or q<=0: continue
        if r['unit']=='db':
            if not d.get('pc'): continue
            g=q*d['pc']
        elif k=='egg': continue
        else: g=q*1000*(.92 if k in('oil','olive') else 1)
        loose=int(bool(d.get('fresh')) and r['unit']=='kg' and q==1 and not re.search(r'\b1\s?kg|1000\s?g',n,re.I))
        out.setdefault(k,{}).setdefault(r['chain'],[]).append([round(g,1),round(u*q),n[:60],int(0<b<a),loose])
for k in out:
    for c,L in out[k].items():
        L.sort(key=lambda x:(x[0],x[1])); K=[]
        for x in L:
            if not K or x[1]/x[0]<min(y[1]/y[0] for y in K)*.999: K.append(x)
        out[k][c]=[K[0]]+K[1:][-4:]
need=[k for k,d in I.items() if d['c'] and len(out.get(k,{}))<1]
assert not need and sum(map(len,out.values()))>180,('too little data',need)
json.dump({'date':re.search(r'\d{4}-\d\d-\d\d',F.split('/')[-1])[0],'p':out},open(O,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('ok',F,len(out),{k:len(v) for k,v in out.items() if len(v)<5})
