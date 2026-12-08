import math, os, sys, time, json
from ride1 import run
from variants import opts_for
from PIL import Image
OUT='/tmp/rcr/ride5'; os.makedirs(OUT+'/raw',exist_ok=True)
ROWS=[('E',math.pi/2),('SE',math.pi/4),('NE',3*math.pi/4),('S',0.0),('N',math.pi)]
def shots():
  s=[]
  for r,(rn,y) in enumerate(ROWS):
    s.append((f'{r}_0',y,0,0))
    for i in range(8): s.append((f'{r}_{i+1}',y,8,i/8))
  return s
def job(name, o): return (name,o,shots())
HELD={'spear':{'main':{'item':'spear','model':'weapons/spear.glb','rot':[0,0,65]}},
      'spearS':{'main':{'item':'spear','model':'weapons/spear.glb','rot':[0,0,40]}},
      'sword':{'main':{'item':'steel_longsword','model':'weapons/steel_longsword.glb'}},
      'bow':{'main':{'item':'bow','model':'weapons/bow.glb'}},
      'wooden':{'off':{'model':'armor/shield_wooden.glb'}},
      'raven':{'off':{'model':'armor/shield_raven.glb'}},
      'mirror':{'off':{'model':'armor/mirror_shield.glb'}}}
BODY={'m':'male_knight_crop','f':'female_knight_bob','v':'female_valkyrie_long'}
def held_jobs():
  out=[]
  for b,n in BODY.items():
    for k,h in HELD.items():
      o=opts_for(n); o.pop('main',None); o.update(h); o['mask']=True
      out.append(job(f'held_{b}_{k}',o))
  return out
if __name__=='__main__':
  names=sys.argv[1:]
  jobs=[]
  for n in names:
    if n=='HELD': jobs+=held_jobs()
    elif n=='SPEAR': jobs+=[j for j in held_jobs() if 'spear' in j[0]]
    else: jobs.append(job(n,opts_for(n)))
  B=8
  for i in range(0,len(jobs),B):
    t=time.time()
    res,logs=run(jobs[i:i+B],"")
    for (n,k),im in res.items(): im.save(f'{OUT}/raw/{n}__{k}.png')
    print(i,len(jobs),round(time.time()-t,1),[l for l in logs if 'rror' in l][:3],flush=True)
