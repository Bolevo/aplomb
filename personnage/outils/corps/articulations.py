# Joints of the source mesh, named like the skeleton of the app.
import numpy as np, json
import os
ICI=os.path.dirname(os.path.abspath(__file__)); K=json.load(open(ICI+'/squelette-origine.json'))
N=K['noms']; PAR=K['parent']; T=np.array(K['tete'],float)
def source():
    J={}
    sp=lambda t:.835+(t-.845)*(1.300-.835)/(1.356-.845)
    zc={'root':-.045,'spine05':.012,'spine04':-.012,'spine03':-.002,'spine02':.008,'spine01':.004,'neck01':-.008,'neck02':.004,'neck03':.012,'head':.02}
    for n in ['root','spine05','spine04','spine03','spine02','spine01','neck01']: J[n]=[0,sp(T[N.index(n)][1]),zc[n]]
    J['neck02']=[0,1.330,.004]; J['neck03']=[0,1.356,.012]; J['head']=[0,1.385,.02]
    J['clavicle.L']=[.020,1.245,.004]; J['shoulder01.L']=[.075,1.258,-.010]; sh=np.array([.123,1.226,-.012]); el=np.array([.237,1.0608,-.0176]); wr=np.array([.3275,.888,.0155])
    J['upperarm01.L']=sh; J['upperarm02.L']=sh+(el-sh)*.35; J['lowerarm01.L']=el; J['lowerarm02.L']=(el+wr)/2; J['wrist.L']=wr
    J['finger1-1.L']=[.3265,.868,.031]; J['finger1-2.L']=[.3242,.8375,.0571]; J['finger1-3.L']=[.3182,.8094,.0675]
    for k,a,b,c in [(2,[.3448,.7948,.042],[.3436,.7655,.046],[.3356,.742,.0461]),(3,[.3475,.7936,.0226],[.3476,.7603,.0231],[.3393,.7339,.0224]),(4,[.3468,.7976,.0024],[.3477,.7665,-.0016],[.342,.7415,-.0048]),(5,[.3464,.8041,-.0153],[.3429,.7816,-.0209],[.3383,.7624,-.0238])]:
        a=np.array(a); J[f'finger{k}-1.L']=a+(wr-a)/np.linalg.norm(wr-a)*.013; J[f'finger{k}-2.L']=b; J[f'finger{k}-3.L']=c
    hip=np.array([.076,.8324,.004]); kn=np.array([.0769,.4835,.018]); an=np.array([.0695,.072,.006])
    J['upperleg01.L']=hip; J['upperleg02.L']=hip+(kn-hip)*.2; J['lowerleg01.L']=kn; J['lowerleg02.L']=(kn+an)/2; J['foot.L']=an; J['toes.L']=[.103,.020,.115]
    out=np.zeros((len(N),3))
    for i,n in enumerate(N):
        if n.endswith('.R'): p=np.array(J[n[:-1]+'L'],float)*[-1,1,1]
        else: p=np.array(J[n],float)
        out[i]=p
    return out
def ends(P):
    """End of each bone: its main child, or a bit further for the last ones."""
    E=np.zeros_like(P)
    main={'root':'spine05','spine01':'neck01','head':None,'wrist':'finger3-1'}
    for i,n in enumerate(N):
        b,s=(n[:-2],n[-2:]) if n[-2:] in('.L','.R') else (n,'')
        ch=[j for j,p in enumerate(PAR) if p==i]
        if b in main and main[b]: ch=[N.index(main[b]+s)]
        if b=='head': E[i]=P[i]+[0,.17,.01]
        elif b=='toes': E[i]=P[i]+[.012*(1 if s=='.L' else -1),-.008,.05]
        elif ch: E[i]=P[ch[0]]
        else: pr=PAR[i]; d=P[i]-P[pr]; E[i]=P[i]+d/np.linalg.norm(d)*.02
    return E
