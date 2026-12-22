"""build_pilot.py v1.0 - sculpts the pilot from signed distance fields -> public/data/pilot.bin
One skeleton, parts tagged by outfit: 0 head (always), 1 suit, 2 spacesuit, 3 first-person right hand (suit), 4 first-person hand (glove). Faces +z, y up, metres."""
import numpy as np, struct, json, sys
from concurrent.futures import ProcessPoolExecutor
A = lambda *v: np.array(v, float)
J = dict(hips=A(0,.95,0), spine=A(0,1.08,0), chest=A(0,1.26,0), neck=A(0,1.49,-.005), head=A(0,1.57,.0))
for s, n in ((1,'L'),(-1,'R')):
    J['arm'+n]=A(.19*s,1.435,-.01); J['fore'+n]=A(.352*s,1.19,-.01); J['hand'+n]=A(.492*s,.975,.012)
    J['thigh'+n]=A(.098*s,.92,0); J['shin'+n]=A(.122*s,.50,.008); J['foot'+n]=A(.138*s,.085,-.012)
BN = ['hips','spine','chest','neck','head','armL','foreL','handL','armR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR']
PAR = [-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15]
def ln(p): return np.sqrt((p*p).sum(-1))
def ell(p,c,r): r=A(*r); q=(p-A(*c)); k0=ln(q/r); k1=ln(q/(r*r)); return k0*(k0-1)/np.maximum(k1,1e-9)
def cone(p,a,b,ra,rb):
    a=A(*a);b=A(*b);ba=b-a; h=np.clip(((p-a)@ba)/(ba@ba),0,1); return ln(p-a-h[...,None]*ba)-(ra+(rb-ra)*h)
def box(p,c,h,r=.0,R=None):
    q=p-A(*c); q = q@R if R is not None else q; q=np.abs(q)-(A(*h)-r); return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def cyl(p,a,b,r,rd=.002):
    a=A(*a);b=A(*b);ba=b-a;L=np.sqrt(ba@ba);u=ba/L;q=p-a;t=q@u;rr=ln(q-t[...,None]*u); d=np.stack([rr-r+rd,np.abs(t-L/2)-L/2+rd],-1); return ln(np.maximum(d,0))+np.minimum(d.max(-1),0)-rd
def torus(p,c,ax,R,r): q=p-A(*c); ax=A(*ax)/np.linalg.norm(ax); t=q@ax; rr=ln(q-t[...,None]*ax); return np.sqrt((rr-R)**2+t*t)-r
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)                          # a minus b
def rot(ax,deg):
    t=np.radians(deg);c,s=np.cos(t),np.sin(t); return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def nz(p,f,s=0): return (np.sin(p[...,0]*f+s)*np.sin(p[...,1]*f*1.13+1.7+s)*np.sin(p[...,2]*f*.91+.6+s)+.5*np.sin(p[...,0]*f*2.1+p[...,1]*f*1.7+s)*np.sin(p[...,2]*f*2.3+s))
def S(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q  # mirror
# ---- head -------------------------------------------------------------------------------------------------
HC=A(0,1.665,.012)
def head(p):
    q=S(p); d=ell(q,(0,1.69,-.005),(.083,.105,.102)); d=su(d,ell(q,(0,1.632,.03),(.062,.075,.068)),.03); d=su(d,ell(q,(0,1.585,.055),(.036,.024,.034)),.03)
    d=su(d,cone(q,(0,1.715,.093),(.045,1.71,.078),.012,.011),.018)                     # brow
    d=su(d,ell(q,(.043,1.648,.068),(.024,.02,.02)),.022)                                # cheeks
    d=ss(d,ell(q,(.034,1.69,.104),(.021,.013,.016)),.012)                               # sockets
    nose=su(cone(q,(0,1.698,.095),(0,1.655,.121),.009,.0135),ell(q,(.0125,1.65,.105),(.010,.009,.012)),.008); d=su(d,nose,.012)
    d=su(d,ell(q,(0,1.622,.093),(.025,.0055,.010)),.006); d=su(d,ell(q,(0,1.612,.091),(.021,.006,.010)),.006)
    ear=ss(ell(q,(.088,1.672,-.005),(.011,.032,.021)),ell(q,(.099,1.675,.002),(.007,.02,.012)),.006); d=su(d,ear,.008)
    lid=ell(q,(.034,1.6985,.0895),(.0185,.0105,.0140)); d=su(d,lid,.004)
    return su(d,cone(q,(0,1.60,-.012),(0,1.46,-.018),.054,.060),.03)
def eye(p): return ell(S(p),(.034,1.6885,.087),(.0135,.0135,.0135))
def hair(p):
    q=S(p); d=ell(q,(0,1.708,-.012),(.096,.107,.115)); d=su(d,ell(q,(.066,1.68,-.03),(.034,.062,.056)),.03); d=su(d,ell(q,(0,1.63,-.074),(.068,.06,.042)),.03)
    # fringe swept from his right parting to his left
    bang=ell(p,(-.006,1.757,.078),(.078,.034,.040),); bang=su(bang,ell(p,(.052,1.742,.066),(.034,.036,.036)),.02); bang=su(bang,ell(p,(-.056,1.742,.06),(.03,.034,.032)),.02); d=su(d,bang,.02)
    face=np.maximum(ell(q,(0,1.655,.115),(.071,.078,.09)),-(1.0*(p[...,1]-1.735+.16*p[...,0]))*-1); d=np.maximum(d,-face)
    st=np.sin((p[...,0]*.75+p[...,1]*.45)*330+np.sin(p[...,2]*38+p[...,1]*30)*2.2)*.0016+np.sin((p[...,0]*.9-p[...,2]*.5+p[...,1]*.3)*170+1)*.002+nz(p,60)*.0014
    return np.maximum(d+st,-(p[...,1]-1.60-.02*np.sin(p[...,0]*150)*.3))
def beard(p):
    q=S(p); d=ell(q,(0,1.592,.052),(.061,.046,.052)); d=su(d,cone(q,(.074,1.665,.012),(.055,1.60,.045),.0135,.018),.018); d=su(d,ell(q,(0,1.561,.062),(.038,.026,.036)),.02)
    mus=cone(q,(.004,1.6365,.106),(.032,1.623,.092),.0075,.0065); d=su(d,mus,.010)
    d=np.maximum(d,-ell(q,(0,1.6175,.104),(.0195,.0068,.022)))
    d=np.maximum(d,q[...,1]-(1.632+.9*np.maximum(q[...,0]-.04,0)+ (q[...,0]<.036)*.018))
    return d+np.sin((p[...,1]*.9+p[...,0]*.4)*300+np.sin(p[...,0]*90)*2)*.0011+nz(p,150)*.0011
def brows(p): q=S(p); return cone(q,(.016,1.712,.1035),(.053,1.7175,.0855),.0052,.0034)+np.sin(p[...,0]*700)*.0004
# ---- suit ------------------------------------------------------------------------------------------------
def hand(p,s):
    n='L' if s>0 else 'R'; w=J['hand'+n]; d0=(w-J['fore'+n]); d0/=np.linalg.norm(d0); f=A(0,0,1); side=np.cross(d0,f)*s
    P0=w+d0*.012; d=su(cone(p,w-d0*.03,P0,.024,.026),box(p,w+d0*.055,(.016,.040,.036),.014,np.stack([side,d0,f],1)),.02)
    for i,(o,l) in enumerate(((.029,.078),(.0105,.088),(-.009,.082),(-.027,.064))):
        a=w+d0*.088+f*o; m=a+d0*l*.55-side*.006*0-side*.004; b=m+d0*l*.45-side*.010; d=su(d,np.minimum(cone(p,a,m,.0098,.0088),cone(p,m,b,.0088,.0076)),.007)
    a=w+d0*.03+f*.030; m=a+d0*.035+f*.022; b=m+d0*.032+f*.004; return su(d,np.minimum(cone(p,a,m,.0125,.011),cone(p,m,b,.011,.009)),.012)
def shirt(p):
    q=S(p); d=ell(q,(0,1.26,.0),(.126,.24,.098)); d=su(d,ell(q,(0,1.0,.0),(.122,.12,.098)),.05); return su(d,cone(q,(0,1.42,-.01),(0,1.47,-.012),.075,.066),.04)
def collar(p):
    q=S(p); R=rot('z',-24)@rot('x',-28); d=box(q,(.036,1.475,.062),(.020,.034,.0035),.003,R); ring=np.maximum(np.abs(cone(p,(0,1.44,-.012),(0,1.515,-.014),.072,.066))-.003,np.maximum(p[...,1]-1.515,1.455-p[...,1])); return np.minimum(d,ring)
def cuffs(p,s):
    n='L' if s>0 else 'R'; w=J['hand'+n]; d0=(w-J['fore'+n]); d0/=np.linalg.norm(d0); return np.maximum(np.abs(cone(p,w-d0*.07,w-d0*.002,.0385,.0385))-.003,np.abs((p-w)@d0+.03)-.035)
def tiew(y): return np.interp(y,[.985,1.03,1.10,1.40,1.44],[.002,.037,.041,.021,.016])
def shirtz(y): return np.interp(y,[.95,1.05,1.15,1.26,1.35,1.42,1.47],[.098,.0965,.096,.100,.094,.078,.066])
def tie(p):
    y=p[...,1]; z=p[...,2]-(shirtz(y)+.008-(p[...,0]**2)*2.5); d=np.maximum(np.maximum(np.abs(p[...,0])-tiew(np.clip(y,.985,1.44)),np.abs(z)-.004),np.maximum(y-1.445,.985-y))*.9
    return np.minimum(su(d,cone(p,(0,1.462,.080),(0,1.436,.090),.020,.0135),.006),1)
def jbody(p):
    q=S(p); d=ell(q,(0,1.27,-.004),(.182,.27,.124)); d=su(d,cone(q,(.03,1.445,-.012),(.172,1.425,-.012),.066,.060),.05); d=su(d,box(q,(0,.99,-.002),(.172,.19,.122),.105),.07); d=su(d,box(q,(0,.86,-.002),(.182,.10,.130),.10),.05); return d
def opening(p):                                              # front gap, curved away at the hem
    y=p[...,1]; w=np.interp(y,[.74,.78,.83,.92,1.02,1.2,1.38,1.46,1.52],[.150,.112,.086,.070,.064,.070,.066,.055,.050]); return np.maximum(np.abs(p[...,0])-w,-(p[...,2]-.0))
def jacket(p):
    d=jbody(p); d=np.maximum(d,-(d+.013)); d=np.maximum(d,.765-p[...,1]+.0*p[...,0]); d=np.maximum(d,-opening(p)); d=np.maximum(d,p[...,1]-1.50-.03*(p[...,2]<0))
    for s in (1,-1):
        n='L' if s>0 else 'R'; a,b,c=J['arm'+n],J['fore'+n],J['hand'+n]; u=(c-b)/np.linalg.norm(c-b); e=c-u*.018
        sl=su(cone(p,a+A(-.012*s,-.008,0),b,.074,.058),cone(p,b,e,.058,.049),.03); fold=np.sin(((p-b)@u)*95+p[...,2]*30)*.0022*np.exp(-(((p-b)@u)/.10)**2)+np.sin(((p-e)@u)*70+p[...,0]*40)*.0014*np.exp(-(((p-e)@u+.09)/.07)**2)
        sl=sl+fold; sl=np.maximum(sl,(p-e)@u); sl=np.maximum(sl,-np.maximum(cone(p,b,e+u*.05,.047,.0375),-((p-e)@u+.06))); d=su(d,sl,.022)
    vent=np.maximum(np.abs(p[...,0])-.0025,np.maximum(p[...,2]+.05,p[...,1]-.96)); return np.maximum(d,-vent)+nz(p,26)*.0012
def lapel(p):
    q=S(p); y=q[...,1]; x=q[...,0]; inn=np.interp(y,[1.02,1.2,1.38,1.46,1.50],[.062,.068,.064,.053,.048]); out=np.interp(y,[1.02,1.10,1.30,1.352,1.372,1.376,1.40,1.43,1.50],[.064,.088,.128,.136,.120,.112,.128,.115,.085])
    b=jbody(p)-.006; sh=np.maximum(np.maximum(x-out,inn-x),np.maximum(1.025-y,y-1.495)); return np.maximum(np.maximum(np.abs(b)-.0055,sh*.8),-(q[...,2]-.0))
def pockets(p):
    q=S(p); b=np.abs(jbody(p)-.005)-.0055; f=np.maximum(np.abs(q[...,0]-.128)-.045,np.abs(q[...,1]-.955-.02*(q[...,0]-.128))-.021); w=np.maximum(np.abs(p[...,0]-.108)-.036,np.abs(p[...,1]-1.268-.12*(p[...,0]-.108))-.008); return np.maximum(b,np.maximum(np.minimum(f,w)*.8,-p[...,2]))
def buttons(p): return np.minimum(cyl(p,(-.075,1.045,.108),(-.078,1.045,.127),.0095,.003),cyl(p,(-.082,.935,.108),(-.085,.935,.130),.0095,.003))
def trousers(p):
    q=S(p); d=ell(q,(0,.94,-.004),(.158,.10,.112)); d=su(d,cone(q,(.09,.90,-.002),(.122,.50,.006),.094,.071),.04); d=su(d,cone(q,(.122,.50,.006),(.137,.075,-.008),.071,.062),.03)
    cr=np.exp(-((q[...,0]-np.interp(q[...,1],[.07,.5,.9],[.137,.122,.09]))/.006)**2)*.0035; d=d-cr+np.sin(q[...,1]*60+q[...,0]*30)*.0013*np.exp(-((q[...,1]-.13)/.09)**2)
    return np.maximum(np.maximum(d,.058-q[...,1]),q[...,1]-1.02)
def belt(p): return np.maximum(np.abs(trousers(p))-.004,np.abs(p[...,1]-.99)-.014)
def shoes(p):
    q=S(p)-A(.138,0,0); q=q@rot('y',7); d=ell(q,(0,.040,.075),(.047,.043,.088)); d=su(d,ell(q,(0,.055,-.03),(.040,.052,.052)),.04); d=su(d,cone(q,(0,.06,-.015),(0,.105,-.02),.042,.040),.03); cap=np.abs(q[...,2]-.105)<.0016; lac=np.sin(q[...,2]*420)*.0016*((q[...,2]>.0)&(q[...,2]<.06)&(np.abs(q[...,0])<.016)&(q[...,1]>.06)); return np.maximum(d-lac+cap*.0012,.018-q[...,1])
def soles(p):
    q=S(p)-A(.138,0,0); q=q@rot('y',7); d=su(ell(q,(0,.03,.075),(.052,.07,.094)),ell(q,(0,.03,-.03),(.045,.07,.057)),.04); return np.maximum(d,np.maximum(q[...,1]-.02,-q[...,1]))
# ---- spacesuit ------------------------------------------------------------------------------------------
def sbody(p):
    q=S(p); d=ell(q,(0,1.26,-.005),(.205,.25,.155)); d=su(d,ell(q,(0,1.0,-.0),(.185,.15,.145)),.07)
    for n in ('L',):
        a,b,c=J['armL'],J['foreL'],J['handL']; u=(c-b)/np.linalg.norm(c-b); v=(b-a)/np.linalg.norm(b-a); r=np.sin(((q-b)@u)*150)*.0028*np.exp(-(((q-b)@u)/.065)**2)+np.sin(((q-a)@v)*130)*.0026*np.exp(-(((q-a)@v-.05)/.06)**2)
        d=su(d,su(cone(q,a+A(-.01,-.01,0),b,.092,.075),cone(q,b,c-u*.03,.075,.062),.03)+r,.035)
    r=np.sin(q[...,1]*140)*.003*(np.exp(-((q[...,1]-.50)/.07)**2)+np.exp(-((q[...,1]-.80)/.05)**2)+np.exp(-((q[...,1]-.13)/.04)**2)*.7)
    d=su(d,su(cone(q,(.098,.90,0),(.124,.50,.008),.112,.090),cone(q,(.124,.50,.008),(.138,.12,-.01),.090,.078),.04)+r,.04); return np.maximum(d,.10-q[...,1])+nz(p,22)*.0016
def srings(p):
    q=S(p); c=J['handL'];b=J['foreL'];u=(c-b)/np.linalg.norm(c-b); d=cyl(q,c-u*.045,c-u*.012,.052,.005); d=np.minimum(d,torus(p,(0,1.478,.0),(0,1,.12),.125,.017)); d=np.minimum(d,torus(p,(0,1.10,0),(0,1,0),.0,.0)+9); return np.minimum(d,cyl(q,(.138,.155,-.01),(.138,.185,-.01),.086,.006))
def sboots(p):
    q=S(p)-A(.138,0,0); q=q@rot('y',7); d=ell(q,(0,.05,.065),(.064,.058,.112)); d=su(d,cone(q,(0,.07,-.015),(0,.155,-.012),.066,.074),.04); return np.maximum(d,-q[...,1])
def spack(p):
    d=box(p,(0,1.27,-.225),(.165,.255,.075),.035); d=np.minimum(d,box(p,(0,1.555,-.215),(.12,.045,.055),.02)); q=S(p); d=np.minimum(d,box(q,(.185,1.10,-.21),(.022,.075,.05),.01)); d=np.minimum(d,cyl(q,(.185,1.0,-.21),(.185,1.03,-.21),.016)); return d
def spanel(p):
    q=S(p); d=box(p,(0,1.265,.158),(.085,.055,.026),.009); d=np.minimum(d,cone(q,(.05,1.235,.17),(.12,1.12,.12),.011,.011)); return np.minimum(d,cone(q,(.12,1.12,.12),(.17,1.15,-.12),.011,.011))
def sknobs(p):
    d=np.full(p.shape[:-1],9.); 
    for i in range(4): d=np.minimum(d,cyl(p,(-.055+.036*i,1.285,.175),(-.055+.036*i,1.285,.194),.010,.003))
    return np.minimum(d,box(p,(0,1.245,.183),(.055,.012,.004),.002))
def sstripes(p):
    q=S(p); a,b=J['armL'],J['foreL']; v=(b-a)/np.linalg.norm(b-a); s=sbody(p); m=np.minimum(np.abs((q-a)@v-.155)-.014,np.abs(q[...,1]-.66)-.016); return np.maximum(np.abs(s)-.0035,np.maximum(m,-(q[...,0]-np.where(q[...,1]>1.,.19,.02))))
def sglove(p,s): return hand(p,s)-.0075
# ---- first-person hand: grips a vertical stick (radius 17 mm) at the origin, forearm runs back (-z = forward here) ---
def fp(p,g=0.):
    c,si=np.cos,np.sin; R=.030+g; d=box(p,(.040+g,.0,.004),(.016,.042,.032),.014)
    for i,y in enumerate((.034,.012,-.010,-.031)):
        an=np.radians([-28,-85,-150,-205-6*(i==3)]); r=[R+.008,R+.002,R-.003,R-.005]; P=[A(r[k]*c(an[k]),y+.002*k*(1 if i==0 else 0),r[k]*si(an[k])) for k in range(4)]
        P[0]=A(.044+g,y,-.022); f=np.minimum(np.minimum(cone(p,P[0],P[1],.0105,.0100),cone(p,P[1],P[2],.0100,.0092)),cone(p,P[2],P[3],.0092,.0080)); d=su(d,f,.0045)
    T=[A(.034+g,.030,.022),A(.006,.050+g*.5,.026+g*.6),A(-.020-g*.5,.054+g*.5,.004)]; d=su(d,np.minimum(cone(p,T[0],T[1],.0135,.0118),cone(p,T[1],T[2],.0118,.0098)),.010)
    return su(d,cone(p,(.044,-.004,.03),(.060,-.022,.105),.027,.026),.022)-g*.35
FA,FB=(.060,-.022,.105),(.135,-.13,.46)
def fpsleeve(p): u=A(*FB)-A(*FA); u/=np.linalg.norm(u); a=A(*FA)+u*.035; d=cone(p,a,FB,.043,.060)+np.sin(((p-a)@u)*62+p[...,1]*50)*.0018+nz(p,40)*.0008; return np.maximum(np.maximum(d,-(p-a)@u),-np.maximum(cone(p,A(*FA),FB,.0335,.045),((p-a)@u)-.05))
def fpcuff(p): u=A(*FB)-A(*FA); u/=np.linalg.norm(u); a=A(*FA)+u*.017; d=np.abs(cone(p,a,FB,.0365,.05))-.0022; return np.maximum(d,np.abs((p-a)@u-.02)-.021)
def fpssleeve(p): u=A(*FB)-A(*FA); u/=np.linalg.norm(u); a=A(*FA)+u*.02; t=(p-a)@u; d=cone(p,a,FB,.053,.074)+np.sin(t*120)*.0024*np.exp(-((t-.12)/.07)**2)+nz(p,40)*.001; return np.maximum(d,-t)
def fpsring(p): u=A(*FB)-A(*FA); u/=np.linalg.norm(u); a=A(*FA)+u*.004; return cyl(p,a,a+u*.03,.050,.005)

SK=(.80,.55,.43); HR=(.135,.088,.058); JC=(.64,.47,.29); SH=(.74,.77,.82); NV=(.085,.10,.165); WH=(.86,.87,.88)
def cskin(p,n):
    c=np.tile(A(*SK),(len(p),1)); q=S(p); red=np.exp(-((ln(q-A(.045,1.645,.075)))/.022)**2)+.8*np.exp(-(ln(q-A(0,1.655,.118))/.016)**2); c=c*(1-red[:,None]*A(.0,.16,.18)); lip=np.exp(-(((q[:,1]-1.617)/.0065)**2+((q[:,0])/.024)**4+((q[:,2]-.1)/.02)**2)); c=c*(1-lip[:,None]*A(.10,.32,.28))
    s=np.exp(-(ln((q-A(.034,1.69,.098))/A(1.6,1,1))/.013)**2); return c*(1-s[:,None]*.28)*(1+nz(p,300)[:,None]*.02)
def chair(p,n): t=np.sin((p[:,0]*.75+p[:,1]*.45)*330+np.sin(p[:,2]*38+p[:,1]*30)*2.2); c=A(*HR)*(1+.32*t[:,None]); return c+np.clip((p[:,1]-1.77)/.05,0,1)[:,None]*A(.05,.032,.018)
def cbeard(p,n): t=nz(p,190); g=np.exp(-(ln(S(p)-A(0,1.565,.09))/.03)**2); return A(.088,.060,.043)*(1+.3*t[:,None])+g[:,None]*A(.07,.062,.055)
def cjack(p,n): return A(*JC)*(1+.045*nz(p,420)[:,None]+.03*nz(p,55)[:,None])
def ctie(p,n): t=(p[:,1]*.62+p[:,0]*1.0)*1.0; m=(t%.052)/.052; c=np.tile(A(.07,.075,.125),(len(p),1)); c[(m>.42)&(m<.62)]=A(.36,.31,.28); c[(m>.655)&(m<.69)]=A(.70,.70,.72); return c
def ceye(p,n): q=S(p); r=ln((q-A(.0335,1.6885,.100))[:,:2]); c=np.tile(A(.86,.84,.80),(len(p),1)); c[r<.0076]=A(.20,.115,.06); c[r<.0037]=A(.015,.012,.012); return c
def flat(c,v=.0,f=80): return lambda p,n: A(*c)*(1+v*nz(p,f)[:,None])
L=1;R_=-1
PARTS=[ # name, sdf, bounds, res, colour, rough, metal, bones, outfit, target tris
 ('head',head,((-.13,1.44,-.13),(.13,1.82,.15)),.0024,cskin,.55,0,['head','neck'],0,9000),('eyes',eye,((-.06,1.66,.06),(.06,1.72,.11)),.0009,ceye,.12,0,['head'],0,9000),
 ('hair',hair,((-.13,1.57,-.15),(.13,1.84,.14)),.0024,chair,.5,0,['head'],0,9000),('beard',beard,((-.1,1.52,-.02),(.1,1.69,.13)),.0020,cbeard,.7,0,['head'],0,6000),('brows',brows,((-.07,1.7,.07),(.07,1.73,.12)),.0014,flat((.08,.052,.035)),.7,0,['head'],0,700),
 ('shirt',shirt,((-.18,.9,-.13),(.18,1.52,.13)),.005,flat(SH,.02,300),.8,0,['hips','spine','chest','neck'],1,2600),('collar',collar,((-.1,1.42,-.1),(.1,1.54,.11)),.0022,flat((.80,.83,.87)),.8,0,['chest','neck'],1,2600),
 ('tie',tie,((-.06,.97,.05),(.06,1.5,.13)),.0016,ctie,.5,0,['hips','spine','chest'],1,16000),('jacket',jacket,((-.55,.74,-.16),(.55,1.54,.17)),.0052,cjack,.92,0,['hips','spine','chest','armL','foreL','armR','foreR','thighL','thighR'],1,19000),
 ('lapel',lapel,((-.17,1.0,0),(.17,1.52,.16)),.0026,cjack,.92,0,['spine','chest'],1,5000),('pockets',pockets,((-.2,.9,.0),(.2,1.3,.17)),.0026,cjack,.92,0,['hips','spine','chest'],1,3000),('buttons',buttons,((-.1,.91,.1),(-.06,1.07,.14)),.0016,flat((.12,.065,.035)),.3,0,['hips','spine'],1,700),
 ('trousers',trousers,((-.24,.05,-.13),(.24,1.03,.13)),.005,flat(NV,.03,300),.85,0,['hips','thighL','shinL','thighR','shinR'],1,7000),('belt',belt,((-.18,.96,-.14),(.18,1.02,.14)),.004,flat((.10,.055,.03)),.4,0,['hips'],1,1500),
 ('shoes',shoes,((-.24,.0,-.12),(.24,.16,.2)),.003,flat((.26,.105,.045),.12,70),.32,0,['footL','footR'],1,6000),('soles',soles,((-.24,-.004,-.12),(.24,.03,.2)),.003,flat((.07,.04,.025)),.7,0,['footL','footR'],1,1600),
 ('handL',lambda p:hand(p,1),((.40,.74,-.08),(.68,1.03,.13)),.0026,flat(SK,.03,200),.55,0,['handL'],1,3600),('handR',lambda p:hand(p,-1),((-.68,.74,-.08),(-.40,1.03,.13)),.0026,flat(SK,.03,200),.55,0,['handR'],1,3600),
 ('cuffL',lambda p:cuffs(p,1),((.38,.92,-.07),(.56,1.06,.08)),.0026,flat(SH),.8,0,['foreL'],1,1100),('cuffR',lambda p:cuffs(p,-1),((-.56,.92,-.07),(-.38,1.06,.08)),.0026,flat(SH),.8,0,['foreR'],1,1100),
 ('sbody',sbody,((-.6,.08,-.19),(.6,1.54,.19)),.0062,flat(WH,.02,45),.85,0,['hips','spine','chest','armL','foreL','armR','foreR','thighL','shinL','thighR','shinR'],2,18000),('srings',srings,((-.56,.12,-.16),(.56,1.53,.17)),.0042,flat((.62,.64,.67)),.3,.9,['chest','foreL','foreR','shinL','shinR'],2,6000),
 ('sboots',sboots,((-.26,-.005,-.13),(.26,.24,.2)),.0036,flat((.50,.52,.55),.05),.8,0,['footL','footR'],2,5000),('spack',spack,((-.22,.96,-.32),(.22,1.62,-.13)),.005,flat((.80,.81,.83)),.7,0,['chest'],2,3500),('spanel',spanel,((-.2,1.08,-.16),(.2,1.34,.2)),.0036,flat((.34,.36,.40)),.55,.2,['chest'],2,4000),
 ('sknobs',sknobs,((-.08,1.22,.16),(.08,1.31,.2)),.0018,lambda p,n: np.where((p[:,1]<1.262)[:,None],A(.10,.75,.95),np.where((p[:,0]<-.03)[:,None],A(.9,.12,.08),A(.95,.72,.1))),.4,0,['chest'],2,1600),('sstripes',sstripes,((-.45,.6,-.16),(.45,1.42,.16)),.0042,flat((.86,.30,.06)),.8,0,['hips','spine','chest','armL','foreL','armR','foreR','thighL','shinL','thighR','shinR'],2,3000),
 ('sgloveL',lambda p:sglove(p,1),((.40,.72,-.09),(.70,1.03,.14)),.0032,flat((.42,.44,.47),.06),.85,0,['handL'],2,3200),('sgloveR',lambda p:sglove(p,-1),((-.70,.72,-.09),(-.40,1.03,.14)),.0032,flat((.42,.44,.47),.06),.85,0,['handR'],2,3200),
 ('fphand',fp,((-.06,-.09,-.07),(.12,.09,.13)),.0018,flat(SK,.035,170),.5,0,['hips'],3,9000),('fpsleeve',fpsleeve,((.0,-.21,.10),(.22,.06,.53)),.0036,cjack,.92,0,['hips'],3,5000),('fpcuff',fpcuff,((.0,-.1,.08),(.13,.05,.19)),.0024,flat(SH),.8,0,['hips'],3,2200),
 ('fpglove',lambda p:fp(p,.006),((-.075,-.1,-.085),(.14,.105,.14)),.0022,flat((.46,.48,.51),.06),.85,0,['hips'],4,7000),('fpssleeve',fpssleeve,((-.02,-.23,.08),(.24,.07,.55)),.004,flat(WH,.03,60),.85,0,['hips'],4,4500),('fpsring',fpsring,((.0,-.1,.07),(.14,.05,.17)),.0024,flat((.62,.64,.67)),.3,.9,['hips'],4,1600)]
SEG=dict(hips=('hips','spine'),spine=('spine','chest'),chest=('chest','neck'),neck=('neck','head'),head=('head',None),**{f'{a}{s}':(f'{a}{s}',f'{b}{s}' if b else None) for s in 'LR' for a,b in (('arm','fore'),('fore','hand'),('hand',None),('thigh','shin'),('shin','foot'),('foot',None))})
def run(i):
    import skimage.measure as sm, fast_simplification as fs
    name,f,(lo,hi),h,cf,ro,me,bones,out,tt=PARTS[i]; lo,hi=A(*lo),A(*hi); n=np.ceil((hi-lo)/h).astype(int)+1; ax=[lo[k]+np.arange(n[k])*h for k in range(3)]
    vol=np.empty(n,np.float32)
    for a in range(0,n[0],24): vol[a:a+24]=f(np.stack(np.meshgrid(ax[0][a:a+24],ax[1],ax[2],indexing='ij'),-1))
    v,t,_,_=sm.marching_cubes(vol,0.); v=v*h+lo; 
    if len(t)>tt: v,t=fs.simplify(v.astype(np.float32),t.astype(np.int64),target_reduction=1-tt/len(t),agg=4)
    v=v.astype(float); e=h*.6; g=np.stack([f(v+e*np.eye(3)[k])-f(v-e*np.eye(3)[k]) for k in range(3)],-1); nn=g/np.maximum(ln(g)[:,None],1e-9)
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (fn*nn[t[:,0]]).sum()<0: t=t[:,::-1]
    ao=np.clip(.5+f(v+nn*.03)/.03*.5,.35,1)*np.clip(.6+f(v+nn*.008)/.008*.4,.5,1); c=np.clip(cf(v,nn)*ao[:,None]**.7,0,1)
    W=np.zeros((len(v),len(bones)))
    for k,b in enumerate(bones):
        a,z=SEG[b]; a=J[a]; z=J[z] if z else a+(A(0,.1,0) if b=='head' else (a-J[b.replace('hand','fore')])*.4 if 'hand' in b else A(0,-.03,.06)); dd=np.maximum(cone(v,a,z,0,0),.004); W[:,k]=dd**-6.
        if b[-1] in 'LR' and len(b)>3 and b[:4]!='': W[:,k]*=np.where(v[:,0]*(1 if b[-1]=='L' else -1)>-.004,1,1e-9)
    if name in ('jacket','sbody','sstripes'):                      # keep the skirt of the coat with the hips and the chest off the arms
        for k,b in enumerate(bones):
            if b[:3]=='arm' : W[:,k]*=np.clip((np.abs(v[:,0])-.150-.30*np.clip(1.36-v[:,1],0,.1))/.045,1e-4,1)**2
            if b[:5]=='thigh' and name=='jacket': W[:,k]=np.where(v[:,0]*(1 if b[-1]=='L' else -1)>0,1,0)*np.clip((.93-v[:,1])/.16,0,1)*.75*W.max(1)*(v[:,2]>-.06)
            if b[:4]=='fore' or b[:4]=='hand': W[:,k]*=(np.abs(v[:,0])>.24)
    W/=W.sum(1,keepdims=True); o=np.argsort(-W,1)[:,:3]; w=np.take_along_axis(W,o,1); 
    if w.shape[1]<3: w=np.pad(w,((0,0),(0,3-w.shape[1]))); o=np.pad(o,((0,0),(0,3-o.shape[1])))
    w/=w.sum(1,keepdims=True); bi=np.array([BN.index(b) for b in bones])[np.minimum(o,len(bones)-1)]
    return name,out,ro,me,v.astype('<f4'),(nn*127).round().astype('i1'),(c**2.2*255).round().astype('u1'),bi.astype('u1'),(w*255).round().astype('u1'),t.astype('<u4')
if __name__=='__main__':
    with ProcessPoolExecutor(8) as ex: res=list(ex.map(run,range(len(PARTS))))
    hd=dict(v='1.0',bones=BN,parents=PAR,joints=[J[b].round(5).tolist() for b in BN],parts=[]); blob=b''
    for name,out,ro,me,v,n,c,bi,w,t in res:
        off=len(blob); pad=lambda b: b+b'\0'*(-len(b)%4); blob+=pad(v.tobytes())+pad(np.pad(n,((0,0),(0,1))).tobytes())+pad(np.pad(c,((0,0),(0,1)),constant_values=255).tobytes())+pad(np.pad(bi,((0,0),(0,1))).tobytes())+pad(np.pad(w,((0,0),(0,1))).tobytes())+pad(t.tobytes()); hd['parts'].append(dict(n=name,o=out,r=ro,m=me,off=off,nv=len(v),nt=len(t)))
    j=json.dumps(hd,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open('public/data/pilot.bin','wb').write(struct.pack('<I',len(j))+j+blob)
    for o in range(5): print('outfit',o,sum(p['nt'] for p in hd['parts'] if p['o']==o),'tris'); 
    print(round(len(blob)/1e6,2),'MB')
