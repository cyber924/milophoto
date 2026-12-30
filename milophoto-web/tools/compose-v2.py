"""Native PhotoCraft 0.25.0 V2 compositor. Pillow is used only to measure source dimensions/alpha geometry, not to edit or render. All image changes, masks, adjustment layers and PSD outputs are official engine commands."""
import argparse, hashlib, json, math, subprocess, sys
from pathlib import Path
from PIL import Image

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def cli_run(cli,source,cmds,out=None,quality=None,new=None):
    args=[str(cli),'run']+(['--new',json.dumps(new)] if new else [str(source)])+['--no-gpu']
    for cmd,params in cmds: args+=['--cmd',cmd,'--params',json.dumps(params,ensure_ascii=False,separators=(',',':'))]
    if out: args+=['--out',str(out)]
    if quality: args+=['--quality',str(quality)]
    r=subprocess.run(args,capture_output=True,text=True)
    if r.returncode: raise RuntimeError(f'{r.stderr}\n{r.stdout[-5000:]}')
    return r.stdout
def info(cli,p): return json.loads(subprocess.check_output([str(cli),'info',str(p)],text=True))
def alpha_geometry(p):
    with Image.open(p) as src:
        if 'A' not in src.getbands(): raise ValueError('Foreground must be a transparent PNG')
        a=src.getchannel('A'); bounds=a.point(lambda v:255 if v>=128 else 0).getbbox()
        if bounds is None: raise ValueError('Empty foreground')
        l,t,r,b=bounds
        # Foot/chair contact spans are measured only; no image output here.
        y0=max(t,b-round((b-t)*.055)); pix=a.load()
        xs=[x for x in range(l,r) if any(pix[x,y]>=128 for y in range(y0,b))]
        spans=[]
        for x in xs:
            if not spans or x>spans[-1][-1]+3: spans.append([x,x])
            else: spans[-1][1]=x
        spans=[s for s in spans if s[1]-s[0]>=max(2,(r-l)*.025)]
        return src.size,bounds,spans
def ellipse(rect,color,opacity,blur,name):
    return [('shape.create',{'kind':'ellipse','rect':rect,'fill':color,'name':name}),('shape.rasterize',{}),('filter.blur.gaussianBlur',{'radius':blur}),('layer.setProps',{'opacity':opacity,'blend':'Multiply'})]
def render(cli,fg,bg,recipe,work,output):
    work=Path(work); output=Path(output); work.mkdir(parents=True,exist_ok=True);output.mkdir(parents=True,exist_ok=True)
    w,h=recipe.get('width',600),recipe.get('height',800)
    horizon=recipe['horizonY']; foot=recipe['groundY']; x=recipe['centerX']
    # Pinhole estimate for level camera; scene calibration is supplied, not inferred automatically.
    height=(foot-horizon)*recipe['subjectHeightM']/recipe['cameraHeightM']
    if 'heightOverride' in recipe: height=recipe['heightOverride']
    if not 0<height<h or not 0<foot<h: raise ValueError('Invalid camera calibration')
    size,(l,t,r,b),spans=alpha_geometry(fg);sw,sh=size; scale=height/(b-t)
    left=x-(r-l)*scale/2;right=x+(r-l)*scale/2;top=foot-height
    center=[x+scale*(sw/2-(l+r)/2),foot-scale*(b-sh/2)]
    source={'path':str(fg),'smartObject':True,'fit':False,'scale':round(scale*100,7),'center':center}
    with Image.open(bg) as im: bw,bh=im.size
    bscale=100*max(w/bw,h/bh)
    base=[('file.placeEmbedded',{'path':str(bg),'smartObject':True,'fit':False,'scale':bscale,'center':[w/2,h/2]}),('layer.setProps',{'name':'Background / protected source'})]
    config={'width':w,'height':h,'background':'#e7e1d9'}
    name='Subject / protected original'
    contact=[]
    contacts=recipe.get('contactPoints') or [[a,z,b] for a,z in (spans or [[l,r]])]
    for i,(a,z,sy) in enumerate(contacts):
        xl=left+(a-l)*scale; xr=left+(z-l)*scale; yy=foot+(sy-b)*scale
        # Measured or art-directed support anchors, including chair feet and planted shoes.
        contact+=ellipse([xl-3,yy-3,max(9,xr-xl+6),8],recipe['shadowColor'],.57,2.2,f'Contact / support {i+1}')
    simple=base+ellipse([left-8,foot-7,right-left+16,15],recipe['shadowColor'],.25,6,'V1 generic shadow')+[
        ('file.placeEmbedded',source),('layer.setProps',{'name':name}),('select.loadSelection',{'channel':'transparency'}),
        ('select.modify.contract',{'radius':1}),('select.modify.feather',{'radius':.7}),('layer.layerMask.revealSelection',{}),('select.deselect',{})]
    cli_run(cli,None,simple,output/(recipe['id']+'-before.webp'),88,new=config)
    pins=[{'x':.18,'y':.08,'blur':recipe.get('farBlur',3.8)},{'x':.82,'y':.13,'blur':recipe.get('farBlur',3.8)},
        {'x':.50,'y':horizon/h,'blur':recipe.get('middleBlur',2.0)},{'x':x/w,'y':foot/h,'blur':.22},
        {'x':.15,'y':.90,'blur':.45},{'x':.85,'y':.95,'blur':.65}]
    # Retain an untouched embedded source below a separate blurred raster copy.
    # Field Blur smart-filter records do not reliably survive this engine's PSD export.
    cmds=base+[('layer.duplicate',{'name':'Depth / calibrated Field Blur'}),('layer.rasterize.smartObject',{}),('filter.blurGallery.fieldBlur',{'pinSpace':'canvas','pins':pins})]
    # Actual subject alpha is filled on a disposable raster copy and projected onto the ground.
    dx=recipe['shadowDxRatio']*height; dy=recipe['shadowDyRatio']*height
    quad=[[left+dx,foot+dy],[right+dx,foot+dy],[right,foot],[left,foot]]
    cmds += [('file.placeEmbedded',source),('layer.rasterize.smartObject',{}),
             ('layer.setProps',{'name':'Cast shadow / projected actual silhouette'}),
             ('edit.fill',{'contents':'color','color':recipe['shadowColor'],'preserveTransparency':True}),
             ('edit.transform',{'rect':[left,top,right,foot],'quad':quad,'interpolation':'bicubic'}),
             ('filter.blur.gaussianBlur',{'radius':recipe.get('shadowBlur',4.4)}),
             ('layer.setProps',{'blend':'Multiply','opacity':recipe.get('shadowOpacity',.23)}),
             ('layer.layerMask.revealAll',{}),
             ('paint.gradient',{'from':[x,foot],'to':[x+dx,foot+dy],'colors':['#ffffff','#d8d8d8','#777777'],'target':'mask'}),
             ('channel.target',{'channel':'composite'})]
    if recipe.get('floorReflection'):
        reflect=height*.18
        cmds += [('file.placeEmbedded',source),('layer.rasterize.smartObject',{}),
            ('layer.setProps',{'name':'Floor / subtle optical reflection'}),
            ('edit.transform',{'rect':[left,top,right,foot],'quad':[[left,foot+reflect],[right,foot+reflect],[right,foot],[left,foot]],'interpolation':'bicubic'}),
            ('filter.blur.gaussianBlur',{'radius':6.0}),('layer.setProps',{'opacity':.13}),
            ('layer.layerMask.revealAll',{}),
            ('paint.gradient',{'from':[x,foot],'to':[x,foot+reflect],'colors':['#ffffff','#555555','#000000'],'target':'mask'}),
            ('channel.target',{'channel':'composite'})]
    cmds += contact + [('file.placeEmbedded',source),('layer.setProps',{'name':name}),
        ('select.loadSelection',{'channel':'transparency'}),
        ('select.refineEdge',{'radius':0,'smartRadius':False,'smooth':0,'feather':.40,'contrast':0,'shiftEdge':-3,'output':'selection'}),
        ('layer.layerMask.revealSelection',{}),('select.deselect',{})]
    # Non-destructive tone matching. Model RGB surface is unchanged.
    cmds += [('layer.newAdjustmentLayer.curves',{'points':recipe.get('curve',[[0,0],[55,51],[128,128],[210,215],[255,255]]),'clipToPrevious':True,'name':'Illumination / clipped tone curve','opacity':.70}),
        ('layer.newAdjustmentLayer.colorBalance',{'shadows':recipe.get('shadows',[2,0,-3]),'midtones':recipe.get('midtones',[2,0,-3]),'highlights':recipe.get('highlights',[1,0,-2]),'preserveLuminosity':True,'clipToPrevious':True,'name':'Color / clipped scene balance','opacity':.65}),
        ('layer.new.layer',{'name':'Directional light / clipped bounce','clipToPrevious':True,'mode':'Multiply','opacity':.10}),
        ('paint.gradient',{'from':[left,top],'to':[right,top],'colors':['#ffffff',recipe.get('bounceColor','#c2b4a1')]}),
        ('layer.newAdjustmentLayer.grain',{'amount':8,'size':8,'roughness':55,'seed':67,'name':'Unified photographic grain','opacity':.35})]
    psd=work/(recipe['id']+'.psd'); cli_run(cli,None,cmds,psd,new=config)
    di=info(cli,psd); path=output/(recipe['id']+'.webp')
    extracted=work/(recipe['id']+'-subject.png'); ebg=work/(recipe['id']+'-background.png')
    cli_run(cli,psd,[('layer.select',{'name':name}),('layer.smartObjects.exportContents',{'path':str(extracted)}),('layer.select',{'name':'Background / protected source'}),('layer.smartObjects.exportContents',{'path':str(ebg)})],path,88)
    # Measure the cast-shadow contribution using a native export with only that layer hidden.
    hidden=work/(recipe['id']+'-no-cast.webp')
    cli_run(cli,psd,[('layer.select',{'name':'Cast shadow / projected actual silhouette'}),('layer.setProps',{'visible':False})],hidden,88)
    with Image.open(path) as final,Image.open(hidden) as no_cast:
        import numpy as np
        difference=np.abs(np.asarray(final.convert('RGB'),dtype=np.int16)-np.asarray(no_cast.convert('RGB'),dtype=np.int16))
        changed=int(np.count_nonzero(np.max(difference,axis=2)>=6))
    assert changed>100,'Cast shadow has no visible effect'
    depth_hidden=work/(recipe['id']+'-no-depth.webp')
    cli_run(cli,psd,[('layer.select',{'name':'Depth / calibrated Field Blur'}),('layer.setProps',{'visible':False})],depth_hidden,88)
    with Image.open(path) as final,Image.open(depth_hidden) as no_depth:
        diff=np.abs(np.asarray(final.convert('RGB'),dtype=np.int16)-np.asarray(no_depth.convert('RGB'),dtype=np.int16))
        depth_changed=int(np.count_nonzero(np.max(diff,axis=2)>=6))
    assert depth_changed>100,'Field Blur has no visible effect'
    sm=next(z for z in di['layers'] if z['name']==name);bm=next(z for z in di['layers'] if z['name']=='Background / protected source')
    assert sha(fg)==sha(extracted),'subject bytes changed'
    assert sha(bg)==sha(ebg),'background bytes changed'
    assert sm['kind']=='Smart Object' and sm['hasMask']
    assert bm['kind']=='Smart Object'
    assert di['width']==w and di['height']==h
    def clean(cmd,p): return {'command':cmd,'params':{**p,**({'path':Path(p['path']).name} if 'path'in p else {})}}
    proof={'id':recipe['id'],'engineVersion':'PhotoCraft CLI 0.25.0','reopenedPSD':True,'dimensions':[w,h],
        'calibration':{**recipe,'derivedHeightPx':height,'subjectBounds':[left,top,right,foot],'contactSpans':spans,'supportAnchors':contacts,'focusPins':pins,'shadowQuad':quad},
        'originalAssetSHA256':sha(fg),'extractedSourceSHA256':sha(extracted),'backgroundOriginalSHA256':sha(bg),'backgroundExtractedSHA256':sha(ebg),'sourceBytesIdentical':True,
        'castShadowVisibleChangedPixels':changed,'depthVisibleChangedPixels':depth_changed,'publishedImageSHA256':sha(path),'beforeSHA256':sha(output/(recipe['id']+'-before.webp')),'projectFileSHA256':sha(psd),'layerCount':len(di['layers']),'layers':di['layers'],
        'commands':[clean(c,p) for c,p in cmds],'note':'All composites are native PhotoCraft CPU exports from the reopened PSD; camera calibration is manually set for sample assets. Embedded source bytes verified for both subject and background. V1 preview uses same sources and placement, with only generic shadow and mask.'}
    (output/(recipe['id']+'.json')).write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
    print(recipe['id'], 'PSD restored:',len(di['layers']),'layers; subject/background SHA exact',flush=True)
    return proof

def main():
    p=argparse.ArgumentParser();p.add_argument('--cli',required=True);p.add_argument('--recipe',required=True);p.add_argument('--foreground',required=True);p.add_argument('--background',required=True);p.add_argument('--work',required=True);p.add_argument('--output',required=True)
    a=p.parse_args();render(a.cli,a.foreground,a.background,json.loads(Path(a.recipe).read_text()),a.work,a.output)
if __name__=='__main__': main()
