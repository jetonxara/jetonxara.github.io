# Renders -> small pictures without empty borders
from PIL import Image
import numpy as np, glob, os, json
A='a/'; meta={}; os.makedirs('../art',exist_ok=True); tot=0
for f in sorted(glob.glob(A+'*.png')):
    k=os.path.basename(f)[:-4]
    if k=='base': continue
    im=Image.open(f).convert('RGBA'); a=np.asarray(im).astype(float); al=np.clip((a[...,3]-9)*255/246,0,255); h,w=al.shape
    if k[:2]!='to':
        y,x=np.mgrid[0:h,0:w]; e=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y)); 
        if k[:3]=='pie' or k=='l_bunB' or k[:2]=='b_':
            # loose shadow must be gone before the picture ends
            f=np.clip(e/190,0,1); f=f*f*(3-2*f); al*=np.where(al<235,f,np.clip(e/6,0,1))
        if k in('l_mayo','l_mozzarella'): a[...,:3]=np.clip(a[...,:3]*np.array([1.12,1.06,.92]),0,255)
    if k[:3]=='pie' and k[4]=='0': a[...,:3]=np.clip(a[...,:3]*np.array([1.09,1.055,.985]),0,255)
    if k in('top0','top1'): s=w//7; a[:,s:2*s,:3]=np.clip(a[:,s:2*s,:3]*np.array([1.16,1.08,.96]),0,255)
    a[...,3]=al; im=Image.fromarray(a.astype('uint8'))
    if k[:2]!='to': b=Image.fromarray((al>2).astype('uint8')*255).getbbox(); meta[k]=dict(x=b[0],y=b[1],w=b[2]-b[0],h=b[3]-b[1],W=w); im=im.crop(b)
    im.save(f'../art/{k}.webp',quality=82,method=6,alpha_quality=88); tot+=os.path.getsize(f'../art/{k}.webp')
json.dump(meta,open('../art/meta.json','w')); ks=sorted(os.path.basename(f)[:-5] for f in glob.glob('../art/*.webp') if 'stone' not in f)
open('../art/files.gen.js','w').write('// made by pack.py\n'+''.join(f"import {k} from './{k}.webp'\n" for k in ks)+'export default { '+', '.join(ks)+' }\n'); print(len(ks),'pictures',tot//1024,'KB')
