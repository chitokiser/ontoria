import os, sys
from PIL import Image
RAW='/tmp/rcr/ride5/raw'; CROP=(77,16,363,308); CW,CH=196,200
def sheet(name):
  S=Image.new('RGBA',(CW*9,CH*5),(0,0,0,0))
  for r in range(5):
    for c in range(9):
      src=name+'S' if (name.endswith('_spear') and r==3) else name
      im=Image.open(f'{RAW}/{src}__{r}_{c}.png').crop(CROP).resize((CW,CH),Image.LANCZOS)
      S.alpha_composite(im,(c*CW,r*CH))
  return S
if __name__=='__main__':
  out=sys.argv[1]; os.makedirs(out,exist_ok=True)
  names=sorted({f.split('__')[0] for f in os.listdir(RAW)})
  only=sys.argv[2:] if len(sys.argv)>2 else None
  for n in names:
    if n.endswith('spearS') or (only and n not in only): continue
    s=sheet(n)
    if n.startswith('held_'):
      _,b,k=n.split('_',2); os.makedirs(out+'/held',exist_ok=True); s.save(f'{out}/held/{b}_{k}.webp',quality=88,method=6)
    else: s.save(f'{out}/{n}.webp',quality=88,method=6)
  print(len(names))
