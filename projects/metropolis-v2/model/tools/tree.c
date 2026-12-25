// Leaf-by-leaf trees, seen from the map camera. Output: a.ppm (detail, sky light, depth) b.ppm (nx, ny, alpha)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define C 192
#define SS 4
#define N (C*SS)
#define V 56
static float R(){return rand()/(float)RAND_MAX;} static float G(){return (R()+R()+R()+R()-2)*1.0f;}
typedef struct{float x,y,z;}v3;
static v3 nrm(v3 a){float l=sqrtf(a.x*a.x+a.y*a.y+a.z*a.z)+1e-9f;return (v3){a.x/l,a.y/l,a.z/l};}
static v3 dir(){v3 d;do{d=(v3){2*R()-1,2*R()-1,2*R()-1};}while(d.x*d.x+d.y*d.y+d.z*d.z>1);return nrm(d);}
typedef struct{v3 p,n;float r,br;int wood;}leaf;
static leaf L[200000];static int n;
static void add(v3 p,v3 nn,float r,float br,int w){if(n<200000)L[n++]=(leaf){p,nrm(nn),r,br,w};}
static void trunk(float h,float r){for(int i=0;i<900;i++){float a=R()*6.283f,y=R()*h;add((v3){cosf(a)*r,y,sinf(a)*r},(v3){cosf(a),0.1f,sinf(a)},r*.45f,.5f+.3f*R(),1);}}
// clumps of leaves on an ellipsoid. c: centre height, rx, ry
static void crown(float cy,float rx,float ry,int clumps,int per,float cr,float lr,float flat){
 for(int i=0;i<clumps;i++){v3 d=dir();float k=.52f+.42f*sqrtf(R());if(d.y<-.55f)d.y=-d.y*.5f;
  v3 c={d.x*rx*k,cy+d.y*ry*k,d.z*rx*k};float q=cr*(.65f+.7f*R());float hue=.78f+.44f*R();
  for(int j=0;j<per;j++){v3 e=dir();float s=q*(.75f+.3f*R());v3 p={c.x+e.x*s,c.y+e.y*s*flat,c.z+e.z*s};
   v3 m={e.x*.62f+d.x*.55f+G()*.33f,e.y*.62f+d.y*.55f+.18f+G()*.33f,e.z*.62f+d.z*.55f+G()*.33f};
   add(p,m,lr*(.6f+.8f*R()),hue*(.72f+.56f*R()),0);}}}
static unsigned char A[C*4*C*8*3],B[C*4*C*8*3];
static float zb[N*N],bd[N*N][5];static float dn[V][V][V];
int main(){
 const float se=.64f,ce=.768f;
 for(int id=0;id<32;id++){srand(900+id*77);n=0;
  // the cell is 1 wide; the foot stands at (.5,.08)
  float rx=.345f+.03f*R();const float foot=id>=24&&id<28?.27f:.08f;
  if(id<10){trunk(.34f,.018f);crown(.46f+.04f*R(),rx,.27f+.07f*R(),46+rand()%22,520,.12f,.0125f,.8f);}
  else if(id<14){rx=.25f;trunk(.4f,.016f);crown(.56f,rx,.42f,48,480,.10f,.0125f,.95f);}
  else if(id<17){trunk(.62f,.02f);crown(.70f,.36f,.115f,58,480,.10f,.0105f,.55f);}
  else if(id<20){trunk(.2f,.013f);for(int i=0;i<30000;i++){float y=R();float w=.085f*powf(sinf(3.1416f*powf(.03f+.95f*y,.72f)),.8f);float a=R()*6.283f;float bump=1+.22f*sinf(a*4+y*31)+.14f*G();
     add((v3){cosf(a)*w*bump,.03f+y*1.02f,sinf(a)*w*bump},(v3){cosf(a)+G()*.4f,.35f+G()*.4f,sinf(a)+G()*.4f},.0075f*(.6f+.8f*R()),.7f+.6f*R(),0);}}
  else if(id<22){trunk(.9f,.015f);for(int l=0;l<13;l++){float y=.16f+l*.065f,w=.30f*(1-powf(l/13.5f,1.15f));for(int b=0;b<11;b++){float a=R()*6.283f;for(int j=0;j<260;j++){float t=sqrtf(R())*w*(.85f+.2f*R()),s=G()*.045f;
     add((v3){cosf(a)*t-sinf(a)*s,y-.11f*t+G()*.012f+.02f,sinf(a)*t+cosf(a)*s},(v3){cosf(a)*.5f+G()*.4f,.9f,sinf(a)*.5f+G()*.4f},.0095f,.65f+.7f*R(),0);}}}}
  else if(id<24){trunk(.62f,.022f);for(int b=0;b<34;b++){float a=R()*6.283f,up=.05f+.75f*R(),len=.24f+.08f*R();for(int j=0;j<420;j++){float t=R();float w=(1-t)*.034f*G()*2;float x=t*len;float y=.64f+up*x-2.4f*x*x*(1.f+.4f*up);
     add((v3){cosf(a)*x-sinf(a)*w,y-fabsf(w)*.4f,sinf(a)*x+cosf(a)*w},(v3){-cosf(a)*up*.3f+G()*.3f,1,-sinf(a)*up*.3f+G()*.3f},.0075f,.65f+.7f*R(),0);}}}
  else if(id<28){crown(.15f,.32f,.2f,34,560,.12f,.0125f,.8f);}
  else {trunk(.36f,.014f);crown(.46f,.34f,.26f,30,230,.115f,.0105f,.8f);}
  // Light from the sky: how much foliage is above each leaf
  memset(dn,0,sizeof dn);
  #define VX(p) int vx=(int)((p.x+.6f)/1.2f*V),vy=(int)(p.y/1.15f*V),vz=(int)((p.z+.6f)/1.2f*V);
  for(int i=0;i<n;i++){VX(L[i].p) if(vx>=0&&vy>=0&&vz>=0&&vx<V&&vy<V&&vz<V)dn[vx][vy][vz]+=L[i].r*L[i].r*3.f*V*V/1.3f;}
  for(int i=0;i<N*N;i++)zb[i]=-9;
  memset(bd,0,sizeof bd);
  for(int i=0;i<n;i++){leaf*l=L+i;
   float sum=0,wt=0;for(int k=0;k<14;k++){float a=k*2.39996f,yy=.25f+.75f*(k+.5f)/14,rr=sqrtf(1-yy*yy);float t=0;for(int s=1;s<10;s++){v3 q={l->p.x+l->n.x*.02f+cosf(a)*rr*s*.026f,l->p.y+l->n.y*.02f+yy*s*.026f,l->p.z+l->n.z*.02f+sinf(a)*rr*s*.026f};VX(q) if(vx>=0&&vy>=0&&vz>=0&&vx<V&&vy<V&&vz<V)t+=dn[vx][vy][vz];}
     sum+=expf(-t*.26f)*yy;wt+=yy;}
   float ao=sum/wt;
   float sx=.5f+l->p.x,sy=foot+l->p.y*ce-l->p.z*se,d=l->p.z*ce+l->p.y*se;
   v3 m=l->n;float nx=m.x,ny=m.y*ce-m.z*se,nz=m.z*ce+m.y*se;if(nz<0){nx=-nx*.4f;ny=ny*.6f;nz=-nz;}
   // a leaf: an ellipse with a random turn
   float a=R()*6.283f,ca=cosf(a),sa=sinf(a),r=l->r,q=l->wood?1:.55f;
   int x0=(sx-r)*N,x1=(sx+r)*N+1,y0=(sy-r)*N,y1=(sy+r)*N+1;
   for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){if(x<8||y<4||x>=N-8||y>=N-8)continue;float u=(x+.5f)/N-sx,v=(y+.5f)/N-sy;float s=(u*ca+v*sa)/r,t=(-u*sa+v*ca)/(r*q);float e=s*s+t*t;if(e>1)continue;
    int k=y*N+x;if(d<=zb[k])continue;zb[k]=d;float vein=l->wood?1:.93f+.14f*(1-fabsf(t));bd[k][0]=l->br*vein*(l->wood?.0f:1);bd[k][1]=ao;bd[k][2]=nx;bd[k][3]=ny;bd[k][4]=1;}
  }
  int cx=(id%8)*C,cy=(id/8)*C;
  for(int y=0;y<C;y++)for(int x=0;x<C;x++){float s[6]={0},al=0;for(int j=0;j<SS;j++)for(int i=0;i<SS;i++){int k=(y*SS+j)*N+x*SS+i;if(bd[k][4]>0){al++;s[0]+=bd[k][0];s[1]+=bd[k][1];s[2]+=bd[k][2];s[3]+=bd[k][3];s[4]+=zb[k];}}
   if(al<1)continue;float f=1/al;int o=((cy+C-1-y)*C*8+cx+x)*3;
   #define P(v) (unsigned char)fminf(255,fmaxf(0,(v)*255+.5f))
   A[o]=P(s[0]*f/1.6f);A[o+1]=P(s[1]*f);A[o+2]=P((s[4]*f+.4f)/1.5f);B[o]=P(s[2]*f*.5f+.5f);B[o+1]=P(s[3]*f*.5f+.5f);B[o+2]=P(al/(SS*SS));}
 }
 // Spread colours past the outline so that filtering does not darken it
 for(int pass=0;pass<4;pass++){int W=C*8,H=C*4;static unsigned char A2[sizeof A],B2[sizeof B];memcpy(A2,A,sizeof A);memcpy(B2,B,sizeof B);
  for(int y=1;y<H-1;y++)for(int x=1;x<W-1;x++){int o=(y*W+x)*3;if(A2[o+2])continue;int c=0,s[5]={0};for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){int p=o+(j*W+i)*3;if(A2[p+2]){c++;for(int k=0;k<3;k++)s[k]+=A2[p+k];s[3]+=B2[p];s[4]+=B2[p+1];}}
   if(c){for(int k=0;k<3;k++)A[o+k]=s[k]/c;B[o]=s[3]/c;B[o+1]=s[4]/c;}}}
 for(int f=0;f<2;f++){FILE*o=fopen(f?"b.ppm":"a.ppm","wb");fprintf(o,"P6 %d %d 255\n",C*8,C*4);fwrite(f?B:A,1,sizeof A,o);fclose(o);}
}
