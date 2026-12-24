import sys; from playwright.sync_api import sync_playwright; from PIL import Image
A=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']
def run(steps,size=(390,844),ratio=2,out='/tmp/w.png',touch=True,file='/tmp/p.html',lang='en-GB'):
    with sync_playwright() as p:
        b=p.chromium.launch(args=A); c=b.new_context(viewport={'width':size[0],'height':size[1]},has_touch=touch,is_mobile=touch,device_scale_factor=ratio,locale=lang); g=c.new_page(); g.set_default_timeout(30000)
        g.on('pageerror',lambda e:print('ERR',str(e)[:500],str(getattr(e,'stack',''))[:300])); g.on('console',lambda m:print('LOG',m.text[:400]) if m.type in('error','warning') else None)
        g.goto('file://'+file); g.wait_for_function('window.lab'); g.wait_for_timeout(1500); ims=[]
        for s,w in steps:
            if callable(s): s(g)
            elif s: g.evaluate(s)
            g.wait_for_timeout(w)
            if w>0: g.screenshot(path='/tmp/_.png'); ims.append(Image.open('/tmp/_.png').convert('RGB').resize(size,Image.LANCZOS))
        S=Image.new('RGB',(size[0]*len(ims),size[1])); [S.paste(m,(i*size[0],0)) for i,m in enumerate(ims)]; S.save(out); b.close()
