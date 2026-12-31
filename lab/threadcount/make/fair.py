import sys,collections as C
d=C.defaultdict(list)
for l in sys.stdin:
    q=l.split()
    if q and q[0] in '12' and len(q)>2:d[int(q[1])].append(list(map(int,q[2:])))
    elif q: print(l.strip()[:100])
for x in sorted(d):
    b=[max(o) for o in d[x]];w=[min(o) for o in d[x]];print('x%d'%x,'games',len(b),'worst offer',min(w),'typical best',sorted(b)[len(b)//2],'top',max(b))
