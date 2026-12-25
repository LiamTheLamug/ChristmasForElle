/* For my Elle. Every letter gets its own position, velocity and destination. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  let canvas = byId('type');
  const night = byId('night'), bg = night.getContext('2d');
  const touch = byId('touch'), copy = document.querySelector('.story');
  const gesture=byId('gesture'), read=byId('read'), note=byId('note'), close=byId('return');
  const card=byId('stationery'), sealed=byId('sealed');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pi = Math.PI, tau = pi*2, sin = Math.sin, cos = Math.cos, abs = Math.abs;
  const clamp = a => Math.max(0,Math.min(1,a));
  const mix = (a,b,t) => a+(b-a)*t;
  function smooth(a,b,x) { const u=clamp((x-a)/(b-a));return u*u*(3-2*u); }
  let seed=25122026;
  const rnd = () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  let W=0,H=0,dpr=1,ox=0,oy=0,scale=1,mailW=0;
  let scene='rose',clock=0,last=performance.now(),now=last/1000,paused=reduced;
  let held=0,heart=0,heartTime=0,shift=0;
  let flight=0,open=0,drop=0,mailY=0,playhead=0,scroll=0;
  let pageWidth=0,pageTop=0,entrance=reduced?1:0;
  let points=[],pointers=new Map(),hover=null,trail=[];
  const endTime=3.68;
  function hint(){
    const show=heart>.69 && scene==='rose';
    if(document.body.classList.contains('holding')===show)return;
    document.body.classList.toggle('holding',show);
    gesture.setAttribute('aria-hidden',String(!show));
    if(show)gesture.textContent='I love you, my Elle.';
  }

  // The surface samples are actual 3D points from the Christmas film. Three
  // poses give the orbit and 11 key-light samples capture self-shadowing.
  const raw = Uint8Array.from(atob(ROSE),ch=>ch.charCodeAt(0));
  const records = new DataView(raw.buffer), N=raw.length/31;
  const bucket = new Float32Array(N*8);
  const cols=111, rows=Math.floor(N/cols);
  // Pair nearby clusters with the corresponding bands of the paper. This
  // lets each fold condense out of a flowing ribbon instead of a random cloud.
  const destinations=new Uint16Array(N);
  const sorted=Array.from({length:N},(_,i)=>{
    const base=31*i;
    return {i,x:records.getInt16(base+6,true)/16+(rnd()-.5)*160,
              y:-records.getInt16(base+8,true)/16+(rnd()-.5)*135};
  }).sort((a,b)=>a.y-b.y);
  for(let start=0; start<rows; start+=6){
    const height=Math.min(6,rows-start);
    const block=sorted.slice(start*cols,(start+height)*cols).sort((a,b)=>a.x-b.x);
    for(let x=0;x<cols;x++){
      const order=Array.from({length:height},(_,k)=>k);
      for(let k=height-1;k>0;k--){
        const n=Math.floor(rnd()*(k+1));[order[k],order[n]]=[order[n],order[k]];
      }
      for(let k=0;k<height;k++)destinations[block[x*height+k].i]=(order[k]+start)*cols+x;
    }
  }
  for(let i=cols*rows;i<N;i++)destinations[sorted[i].i]=i%cols+cols*(rows-1);
  // Each wedge of the heart has a different area. Sample by swept area
  // inside and by arc length on the rim to avoid a bright seam at the cleft.
  function outline(t) {
    return [16*sin(t)**3,13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)+1.8];
  }
  const wedges=1024, area=[0], arc=[0];
  let prev=outline(0);
  for(let i=1;i<=wedges;i++){
    const pt=outline(tau*i/wedges);
    area.push(area[i-1]+abs(prev[0]*pt[1]-prev[1]*pt[0]));
    arc.push(arc[i-1]+Math.hypot(pt[0]-prev[0],pt[1]-prev[1]));
    prev=pt;
  }
  function heartPoint(u,table){
    const v=u*table[wedges];
    let low=0,high=wedges;
    while(high-low>1) {
      const mid=(low+high)>>1;
      if(table[mid]<v)low=mid;else high=mid;
    }
    return outline(tau*(low+(v-table[low])/(table[high]-table[low]))/wedges);
  }
  for(let i=0;i<N;i++) {
    const base=i*31, coords=[];
    for(let k=0;k<9;k++)coords.push(records.getInt16(base+2*k,true)/16);
    const j=destinations[i];
    const u=(j%cols)/(cols-1)-.5, v=Math.floor(j/cols)/(rows-1)-.5;
    const edge=(.5-abs(u)), upper=-.5+1.23*edge, lower=.5-1.16*edge;
    const flap=v<upper, bottom=v>lower;
    let light=flap?1.03:bottom?.93:u<0?.75:.65;
    if(!flap)light*=1-.72*Math.exp(-(v-upper)*23);
    if(!flap && !bottom)light*=1-.67*Math.exp(-(lower-v)*30);
    light*=.91+rnd()*.16;
    const pos=rnd(),side=rnd()*2-1,density=rnd(),rim=density>.74;
    const [hx,hy]=heartPoint(pos,rim?arc:area);
    const radius=rim?1-.079*((density-.74)/.26)**2:Math.sqrt(density/.74);
    const depth=side*Math.sqrt(Math.max(0,1-radius*radius));
    const highlight=Math.exp(-((hx*radius+7)**2+(hy*radius-8)**2)/26);
    let spiral=tau*rnd(),stretch=250+500*rnd();
    points.push({x:coords[3],y:coords[4],z:coords[5],
      dx:(coords[6]-coords[0])*.5,dy:(coords[7]-coords[1])*.5,dz:(coords[8]-coords[2])*.5,
      tx:(coords[0]+coords[6])*.5-coords[3],ty:(coords[1]+coords[7])*.5-coords[4],tz:(coords[2]+coords[8])*.5-coords[5],
      tint:base+18,leaf:raw[base+29],key:raw[base+30],
      hx:hx*radius*26,hy:hy*radius*26,hz:depth*192,
      heartLight:.40+.12*radius+.13*(hy-hx)/16+.3*highlight+.23*rnd()+(rim?.21:0),
      u,v,flap,env:light,angle:spiral,radius:stretch,offset:rnd(),
      sx:0,sy:0,vx:0,vy:0,heat:0,random:rnd()
    });
  }

  // Build a high resolution atlas directly from the mono font. No image
  // resources are involved, including in the CPU renderer.
  const cell=64;
  function atlas() {
    let map=document.createElement('canvas');map.width=cell*TYPESET.length;map.height=cell;
    const p=map.getContext('2d');
    p.textAlign='center';p.textBaseline='alphabetic';
    p.font='44px Petal, monospace';p.fillStyle='white';
    p.shadowColor='rgba(255,255,255,.80)';p.shadowBlur=4.5;
    for(let i=0;i<TYPESET.length;i++) {
      const m=p.measureText(TYPESET[i]);
      let y=cell/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
      p.fillText(TYPESET[i],cell*i+cell/2,y);
    }
    return map;
  }
  function gpu(gl,map) {
    const vert=`
      attribute vec4 xykg;
      attribute vec4 rgb;
      uniform vec2 resolution;
      varying vec4 col;
      varying float glyph;
      void main(){
        vec2 xy=xykg.xy/resolution*2.-1.;
        gl_Position=vec4(xy.x,-xy.y,0.,1.);
        gl_PointSize=xykg.z;
        glyph=xykg.w;
        col=rgb;
      }`;
    const frag=`
      precision mediump float;
      uniform sampler2D font;
      varying vec4 col;
      varying float glyph;
      void main(){
        vec2 uv=gl_PointCoord;
        uv.x=(uv.x+glyph)/${TYPESET.length}.0;
        float mask=texture2D(font,uv).a;
        float a=min(1.,mask*1.23)*col.a;
        gl_FragColor=vec4(col.rgb*a,a);
      }`;
    const program=gl.createProgram();
    for(const [code,type] of [[vert,gl.VERTEX_SHADER],[frag,gl.FRAGMENT_SHADER]]) {
      const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attr=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,attr);
    gl.bufferData(gl.ARRAY_BUFFER,bucket.byteLength,gl.DYNAMIC_DRAW);
    ['xykg','rgb'].forEach((name,i)=>{
      let pos=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,4,gl.FLOAT,false,32,i*16);
    });
    // Power-of-two texture and mipmaps keep tiny strokes legible on phones.
    const pot=document.createElement('canvas');pot.width=1024;pot.height=64;
    pot.getContext('2d').drawImage(map,0,0,1024,64);
    let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pot);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR);
    const res=gl.getUniformLocation(program,'resolution');
    return count=>{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(res,canvas.width,canvas.height);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,bucket.subarray(0,8*count));
      gl.drawArrays(gl.POINTS,0,count);
    };
  }
  function software(map) {
    let c=canvas.getContext('2d');
    const palette=[[255,8,51],[255,42,73],[255,98,118],[255,160,162],
      [33,219,122],[86,239,166],[177,250,182],[255,202,124],[255,234,197],[255,244,222]];
    const texture=document.createElement('canvas');
    const w=30;
    texture.width=w*TYPESET.length;texture.height=w*palette.length;
    const a=texture.getContext('2d');a.imageSmoothingQuality='high';
    for(let i=0;i<palette.length;i++){
      a.globalCompositeOperation='source-over';a.drawImage(map,0,w*i,texture.width,w);
      a.globalCompositeOperation='source-atop';a.fillStyle='rgb('+palette[i].join(',')+')';
      a.fillRect(0,w*i,texture.width,w);
    }
    return count=>{
      c.clearRect(0,0,canvas.width,canvas.height);
      c.globalCompositeOperation='source-over';
      for(let i=0;i<8*count;i+=8) {
        const size=bucket[i+2],r=bucket[i+4],g=bucket[i+5],b=bucket[i+6];
        let row=g>r*1.2?(r<.22?4:r<.49?5:6):(g<.10?0:g<.26?1:g<.5?2:g<.72?3:b<.60?7:b<.81?8:9);
        c.globalAlpha=Math.min(1,bucket[i+7]*Math.max(r,g)*1.24);
        c.drawImage(texture,bucket[i+3]*w,row*w,w,w,bucket[i]-size/2,bucket[i+1]-size/2,size,size);
      }
    };
  }
  let draw;
  function installRenderer() {
    const map=atlas();
    const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
    if(gl){
      try { draw=gpu(gl,map);return; }
      catch(e){
        // Canvas context types are immutable. Use a fresh surface on older GPUs.
        const flat=canvas.cloneNode(false);
        canvas.replaceWith(flat);canvas=flat;
      }
    }
    draw=software(map);
  }
  canvas.addEventListener('webglcontextlost',ev=>ev.preventDefault());
  canvas.addEventListener('webglcontextrestored',()=>{installRenderer();request();});
  function layout() {
    const frame=touch.getBoundingClientRect();
    const outer=byId('gift').getBoundingClientRect();
    pageWidth=card.offsetWidth;pageTop=card.offsetTop;
    W=outer.width;H=outer.height;
    dpr=Math.min(2.8,Math.max(1.25,devicePixelRatio||1),Math.sqrt(4600000/(W*H)));
    const sky=Math.min(1.45,devicePixelRatio||1,dpr);
    for(let layer of [canvas,night]){
      const pixel=layer===night?sky:dpr;
      layer.width=Math.round(W*pixel);layer.height=Math.round(H*pixel);
    }
    bg.setTransform(sky,0,0,sky,0,0);
    scale=Math.min(frame.height/1375,frame.width/1030);
    ox=frame.x+frame.width*.5+13*scale;oy=frame.y+frame.height*.5-17*scale;
    mailW=Math.min(W*.828,H*.86,596);
    sealed.style.setProperty('--wax', Math.min(94,mailW*.16)+'px');
    gesture.style.top=Math.min(oy+scale*572,frame.bottom-34)+'px';
    request();
  }
  const dust=Array.from({length:157},()=>({x:rnd(),y:rnd(),r:rnd(),a:rnd(),t:tau*rnd()}));
  const petals=Array.from({length:16},(_,i)=>({x:rnd(),y:(i+rnd())/16,a:tau*rnd(),size:rnd(),turn:rnd(),k:rnd()}));
  // An asymmetric cup with a turned edge and two lobes. Use a small family
  // of soft-focus brush tips for the falling petals only.
  function petal(radius) {
    const el=document.createElement('canvas');el.width=el.height=128;
    const c=el.getContext('2d');c.translate(64,64);
    const light=c.createLinearGradient(-28,-19,34,34);
    for(let [t,col] of [[0,'#f14a62'],[.28,'#bc1237'],[.71,'#77011e'],[1,'#2f0014']])light.addColorStop(t,col);
    c.fillStyle=light;c.filter='blur('+radius+'px)';
    c.beginPath();c.moveTo(-5,35);c.bezierCurveTo(-9,20,-51,1,-35,-26);
    c.bezierCurveTo(-25,-41,-9,-31,3,-28);c.bezierCurveTo(24,-39,41,-19,33,1);
    c.bezierCurveTo(24,25,6,22,-5,35);c.fill();
    c.fillStyle='#ff6d7b6e';c.beginPath();c.moveTo(-32,-20);c.quadraticCurveTo(-24,-36,3,-26);c.quadraticCurveTo(-18,-30,-32,-20);c.fill();
    return el;
  }
  const brushes=[petal(.5),petal(4),petal(8)];
  function star(c,x,y,r) {
    c.beginPath();c.moveTo(x,y-r*1.5);c.quadraticCurveTo(x+.5,y-.5,x+r,y);
    c.quadraticCurveTo(x+.5,y+.5,x,y+r*1.5);c.quadraticCurveTo(x-.5,y+.5,x-r,y);
    c.quadraticCurveTo(x-.5,y-.5,x,y-r*1.5);c.fill();
  }
  function background(time){
    const c=bg;c.clearRect(0,0,W,H);
    const exp=Math.max(.6,Math.min(W,H)/900);
    for(let p of dust){
      let x=(p.x*(W+130)+26*sin(p.t+time*.14))-65;
      let y=((p.y*(H+90)+time*(2+6*p.a))%(H+90))-45;
      const intensity=.47+.41*sin(p.t+time*(.4+p.a));
      c.fillStyle='#ffdaa0';c.globalAlpha=(.16+.64*p.a)*intensity;
      c.beginPath();c.arc(x,y,(.56+p.r**4*1.75)*exp,0,tau);c.fill();
      if(p.r>.94){
        let size=(p.r>.968?6.5:4.6)*exp;
        c.fillStyle='#ffe8b7';star(c,x,y,size);
        let halo=c.createRadialGradient(x,y,0,x,y,3*size);halo.addColorStop(0,'#f4a74a61');halo.addColorStop(1,'#fa983000');
        c.fillStyle=halo;c.fillRect(x-3*size,y-3*size,6*size,6*size);
      }
    }
    for(let p of petals) {
      const a=time*(.25+p.k*.235)+p.a;
      let x=p.x*W+74*sin(a*.62)*exp;
      let y=(p.y*(H+150)+time*(10+18*p.size))%(H+150)-75;
      const sz=(19+50*p.size**1.5)*exp;
      const away=smooth(.46,1,abs(x-ox)/Math.max(1,scale*498));
      const dim=1-.80*(1-away)*smooth(.97,.87,y/H);
      const clearButton=1-.94*smooth(.79,.925,y/H)*smooth(150,91,abs(x-W/2));
      c.save();c.globalAlpha=(.28+.52*p.size)*clearButton*dim;
      c.translate(x,y);c.rotate(a*(p.turn>.5?1:-1));c.scale(.17+.83*abs(cos(a*1.4)),.91);
      c.drawImage(brushes[p.size>.92?2:p.size<.4?1:0],-sz*.5,-sz*.5,sz,sz);c.restore();
    }
    c.globalAlpha=1;
    // Cut the envelope silhouette out of the atmosphere so distant red
    // petals cannot shine through the perforations in the paper.
    if(flight>.80 && scene!=='reading' && drop<.95){
      c.save();
      c.globalAlpha=smooth(.80,.99,flight)*(1-smooth(.1,.82,drop));
      c.globalCompositeOperation='destination-out';
      c.fillStyle='#000';
      c.fillRect((W-mailW)/2,mailY-.315*mailW,mailW,.63*mailW);
      // The interior catches the light as the flap lifts away.
      if(open>.005){
        c.globalCompositeOperation='source-over';
        c.globalAlpha=.90*smooth(0,.6,open);
        const inside=c.createLinearGradient(0,mailY-.315*mailW,0,mailY+.09*mailW);
        inside.addColorStop(0,'#432c20');inside.addColorStop(1,'#140909');
        c.fillStyle=inside;
        c.beginPath();c.moveTo((W-mailW)/2,mailY-.315*mailW);
        c.lineTo((W+mailW)/2,mailY-.315*mailW);
        c.lineTo(W/2,mailY+.07245*mailW);c.closePath();c.fill();
      }
      c.restore();
    }
    // Flecks of gold lift off along the fingertip's path.
    if(trail.length){
      trail=trail.filter(p=>now-p.t<.6);
      for(const p of trail){
        const k=1-(now-p.t)/.6;
        c.fillStyle='rgba(255,213,152,'+(.9*k)+')';
        star(c,p.x+(1-k)*p.dx,p.y-(1-k)*p.dy,3*k);
      }
    }
    for(const p of pointers.values()){
      let halo=c.createRadialGradient(p.x,p.y,0,p.x,p.y,82);
      halo.addColorStop(0,'#ffc98550');halo.addColorStop(.32,'#ea5c5b20');halo.addColorStop(1,'#c7234b00');
      c.fillStyle=halo;c.fillRect(p.x-82,p.y-82,164,164);
    }
  }

  function render(dt) {
    const fingers=Array.from(pointers.values());
    if(!fingers.length && hover && !paused)fingers.push(hover);
    const strength=fingers.length && scene==='rose';
    const aim=(strength&&fingers.length===1)?clamp((fingers[0].x-ox)/Math.max(1,scale*820)+.5)*2-1:0;
    shift+=((paused?0:aim)-shift)*(1-Math.exp(-4*dt));
    let angle=sin(clock*.29)*.52+shift*.42;
    const q=(angle+1)*5,n=Math.floor(q),frac=q-n;
    const tilt=sin(clock*.67)*.0068,baseX=ox,baseY=oy+sin(clock*.74)*scale*6;
    let count=0;
    const interaction=Math.min(115,Math.max(54,scale*198));
    const heartScale=Math.min(1.21*scale,(W*.88)/990);
    const collecting=flight>0;
    let easeHeart=smooth(0,1,heart)*(1-smooth(0,.9,flight));
    const beat=clock%1.35;
    const twinkle=1+.044*Math.exp(-((beat-.21)**2)/.009)+.023*Math.exp(-((beat-.45)**2)/.007);
    const flapAngle=pi*open,ca=cos(flapAngle),sa=sin(flapAngle);
    const span=Math.min(W,H,860), narrow=smooth(1.06,.60,W/H);
    const flow=span*(.125-.025*narrow);
    for(let i=0;i<N;i++) {
      const p=points[i];
      let x=p.x+angle*(p.dx+angle*p.tx);
      let y=p.y+angle*(p.dy+angle*p.ty);
      let z=p.z+angle*(p.dz+angle*p.tz);
      const perspective=3500/(3500-z);
      let bx=baseX+(x*1.058+y*tilt)*scale*perspective,by=baseY-y*scale*perspective;
      let l=mix(raw[p.tint+n],raw[p.tint+n+1],frac)/255;
      let r,g,b,opacity=1;
      if(p.leaf) {
        r=.065+.47*l*l;g=.06+1.16*l;b=.04+.60*l;
      } else {
        r=.09+1.38*l;g=.01+.105*l+.26*l**3;b=.049+.25*l+.19*l*l;
      }
      opacity=smooth(.006,.079,l);
      let size=Math.max(4,scale*perspective*(p.leaf?18.7:20.65));
      if(easeHeart>0) {
        const turn=sin(clock*.96)*.22;
        const blend=heartScale*twinkle*3500/(3500-p.hz);
        const swirl=sin(easeHeart*pi)*.30;
        bx=mix(bx,ox+(cos(turn)*p.hx+sin(turn)*p.hz)*blend,easeHeart)+cos(p.angle)*p.radius*scale*swirl;
        by=mix(by,oy-p.hy*blend,easeHeart)+sin(p.angle)*p.radius*scale*swirl;
        r=mix(r,p.heartLight*1.28,easeHeart);
        g=mix(g,.036+.08*p.random+.21*p.heartLight**4,easeHeart);
        b=mix(b,.067+.27*p.heartLight+.115*p.heartLight**4,easeHeart);
        opacity=mix(opacity,.88,easeHeart);
      }
      if(entrance<1){
        const born=smooth(.10*(p.random+1-p.offset),.8+.2*p.random,entrance);
        const drift=(1-born)*scale;
        opacity*=born;
        bx+=cos(p.angle)*drift*68;
        by+=(44+sin(p.angle)*48)*drift;
      }
      if(collecting) {
        const delay=.09*(.5-p.v)+.105*p.offset;
        const t=smooth(delay,.805+delay,flight),curve=sin(t*pi);
        const px=p.u*mailW,py=p.v*mailW*.63;
        let ex=px,ey=py;
        let power=p.env;
        if(p.flap && open>0) {
          // Fold the triangle around its top edge, projecting its moving tip.
          const d=py+.315*mailW;
          const far=1/(1-d*sa/(mailW*2.8));
          ey=-mailW*.315+ca*d*far;ex*=far;
          power*=.14+.86*abs(ca)*(1-.37*open);
        }
        const endX=W/2+ex,endY=mailY+ey;
        const ribbon=3.35*t + p.y*.0041+p.x*.0015;
        const wave=p.angle+t*3.1;
        const scatter=(.22+.75*p.offset)*(.40+.6*p.random);
        const sx=flow*(.82*cos(ribbon)+scatter*cos(wave));
        const sy=flow*(.56*sin(ribbon)+.85*scatter*sin(wave));
        // Compress the arc, not the endpoints, to keep the outer letters in view.
        bx=W*.5+(mix(bx,endX,t)-W*.5)*(1-.197*narrow*curve)+curve*sx;
        by=mix(by,endY,t)+curve*sy;
        const c=smooth(.21,.94,t);
        r=mix(r,power*1.12,c);g=mix(g,power*.996,c);b=mix(b,power*.80,c);
        size=mix(size,mailW*.0217,t)*(1+.32*curve*p.random);
        opacity=mix(opacity,.94,t)*(1-.39*curve)*(1-smooth(.72,1,drop));
      }
      if(strength && easeHeart<.95 && opacity>.04) {
        for(let j=0;j<fingers.length;j++){
          const target=fingers[j];
          const dx=bx-target.x,dy=by-target.y;
          const R=interaction*(target.hover?.70:1.04);
          const d2=dx*dx+dy*dy;
          if(d2>R*R)continue;
          const dist=Math.sqrt(d2)+.01,weight=1-dist/R;
          const force=(target.hover?.26:1)*(1-easeHeart);
          const kick=weight*force*dt*(.2+1.28*p.random**1.7);
          const tx=dist>.9?dx/dist:cos(p.angle),ty=dist>.9?dy/dist:sin(p.angle);
          const tang=.22+.52*sin(now*2.5+p.angle);
          p.vx+=kick*(R*118*(tx-ty*tang)+target.vx*4.4);
          p.vy+=kick*(R*118*(ty+tx*tang)+target.vy*4.4);
          p.heat=Math.max(p.heat,Math.sqrt(weight)*force);
        }
      }
      if(p.sx||p.sy||p.vx||p.vy||p.heat) {
        // Semi-implicit integration of a damped spring around the moving surface.
        p.vx=(p.vx-p.sx*111*dt)*spring;p.vy=(p.vy-p.sy*111*dt)*spring;
        p.sx+=p.vx*dt;p.sy+=p.vy*dt;
        const amount=(1-easeHeart)*(1-smooth(0,.83,flight));
        bx+=p.sx*amount;by+=p.sy*amount;
        p.heat*=cool;
        let heat=Math.min(1,p.heat*1.05)*amount;
        const flare=p.random>.958;
        size*=1+heat*(flare?2.4:.86);
        opacity*=1-(flare?.12:.52)*heat;
        r=mix(r,1.06,heat);g=mix(g,.38+.32*p.random,heat);b=mix(b,.23+.17*p.random,heat);
        if(abs(p.sx)+abs(p.sy)+abs(p.vx)+abs(p.vy)<.09&&p.heat<.01)p.sx=p.sy=p.vx=p.vy=p.heat=0;
      }
      if(opacity<.015||bx<-size||by<-size||bx>W+size||by>H+size)continue;
      let k=count*8;
      bucket[k++]=bx*dpr;bucket[k++]=by*dpr;bucket[k++]=size*dpr;bucket[k++]=p.key;
      bucket[k++]=r;bucket[k++]=g;bucket[k++]=b;bucket[k]=opacity;
      count++;
    }
    for(const p of pointers.values()){
      const fade=Math.exp(-dt*14);p.vx*=fade;p.vy*=fade;
    }
    draw(count);
  }

  let activeFrame=0,spring=1,cool=1,sleepAt=3;
  function request() {
    if(!activeFrame && draw && !document.hidden)activeFrame=requestAnimationFrame(frame);
  }
  // A single reversible timeline controls the glyphs, wax, hinge and actual
  // HTML letter. The V-shaped clip coincides with the front pocket in 3D.
  function compose(){
    const t=playhead;
    flight=clamp(t/1.51);
    open=smooth(1.98,2.75,t);
    drop=smooth(2.57,3.59,t);
    mailY=H*.5+mailW*(-.022+.204*smooth(1.88,2.87,t))+drop*H*.90;
    const stamp=smooth(1.29,1.64,t);
    const leave=smooth(1.85,2.26,t);
    const alpha=stamp*(1-leave);
    if(alpha>0){
      sealed.style.display='block';
      sealed.style.opacity=alpha;
      const dy=mailY+mailW*(.056+.175*leave);
      sealed.style.transform='translate3d(0,'+dy+'px,0) rotate('+(-7+12*(1-stamp)+22*leave)+'deg) scale('+(1+.24*(1-stamp)+.25*leave)+')';
    } else sealed.style.display='none';
    if(t<=2.33){
      note.style.visibility='hidden';
      return;
    }
    note.style.visibility='visible';
    if(t>=endTime){
      note.style.clipPath='none';
      card.style.transform=scene==='returning'&&scroll?'translateY(-'+scroll+'px)':'none';
      close.style.opacity='1';
      return;
    }
    const reveal=smooth(2.33,3.61,t);
    const enlarge=smooth(2.69,3.61,t);
    const sc=mix(Math.min(.84,mailW*.854/pageWidth),1,enlarge);
    const start=H*.5+mailW*.149;
    const top=mix(start,pageTop-scroll,reveal)-mailW*.165*sin(pi*reveal)*(1-enlarge);
    card.style.transform='translate3d(0,'+(top-pageTop)+'px,0) scale('+sc+')';
    const mid=mailY+.07245*mailW,edge=mid-.38745*mailW;
    const clip='polygon(0 0,100% 0,100% '+edge+'px,'+((W+mailW)/2)+'px '+edge+'px,50% '+mid+'px,'+((W-mailW)/2)+'px '+edge+'px,0 '+edge+'px)';
    note.style.clipPath=clip;
    close.style.opacity=smooth(3.30,endTime,t);
  }
  function frame(t) {
    activeFrame=0;
    const frameTime=Math.max(0,(t-last)/1000);
    const elapsed=Math.min(.16,frameTime);
    const dt=Math.max(.001,Math.min(.036,elapsed));last=t;
    now=t/1000;spring=Math.exp(-11.3*dt);cool=Math.exp(-3.5*dt);
    if(!paused)clock+=elapsed;
    entrance=clamp(entrance+elapsed/.85);
    if(scene==='rose'){
      if(pointers.size){
        held=Math.max(0,now-pointers.values().next().value.start);
        if(held>.72)heartTime=now+1.55;
      } else held=0;
      const celebrating=(held>.72||now<heartTime);
      heart=clamp(heart+elapsed*(celebrating?1.55:-1.10));
      hint();
    } else if(scene!=='reading'){
      const forward=scene==='opening';
      const step=forward?1:(playhead>2.27?-1.56:playhead>1.37?-2.3:-1.28);
      playhead=reduced?(forward?endTime:0):Math.max(0,Math.min(endTime,playhead+step*Math.min(.30,frameTime)));
      compose();
      if(forward && playhead>=endTime){
        scene='reading';document.body.dataset.scene=scene;
        note.inert=false;note.focus({preventScroll:true});
        heart=0;heartTime=0;draw(0);
      }else if(!forward && playhead<=0){
        scene='rose';document.body.dataset.scene=scene;
        copy.inert=false;read.focus({preventScroll:true});
      }
    }
    const active=!paused||entrance<1||now<sleepAt||pointers.size||heart||scene==='opening'||scene==='returning';
    background(clock);
    if(scene!=='reading')render(dt);
    if(active)request();
  }
  function clearFingers(){
    pointers.clear();held=0;hover=null;trail=[];sleepAt=now+2.5;
  }
  function transition(next){
    clearFingers();
    scene=next;
    document.body.dataset.scene=scene;
    copy.inert=true;note.inert=true;
    scroll=next==='returning'?note.scrollTop:0;
    note.scrollTop=0;
    last=performance.now();hint();
    if(next==='returning')compose();
    request();
  }
  function returnToRose(){
    if(scene==='reading'||scene==='opening')transition('returning');
  }
  read.addEventListener('click',()=>{if(scene==='rose')transition('opening');});
  close.addEventListener('click',returnToRose);
  note.addEventListener('click',e=>{if(e.target===note)returnToRose();});
  function pulse(x,y,n=4) {
    for(let j=0;j<n;j++)trail.push({x:x+rnd()*9-4,y:y+rnd()*9-4,t:now,dx:(rnd()-.5)*58,dy:rnd()*62});
    if(trail.length>55)trail.splice(0,trail.length-55);
  }
  touch.addEventListener('pointerdown',e=>{
    if(e.button!==0||scene!=='rose')return;
    e.preventDefault();touch.setPointerCapture(e.pointerId);hover=null;
    if(!pointers.size){held=0;heartTime=0;}
    now=performance.now()/1000;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,anchorX:e.clientX,anchorY:e.clientY,start:now,vx:0,vy:0,t:e.timeStamp});
    pulse(e.clientX,e.clientY,8);request();
  });
  touch.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p) {
      if(e.pointerType==='mouse')hover={x:e.clientX,y:e.clientY,hover:true,vx:0,vy:0};
      return;
    }
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    const interval=Math.max(10,e.timeStamp-p.t)/1000;
    p.vx=Math.max(-1600,Math.min(1600,dx/interval));p.vy=Math.max(-1600,Math.min(1600,dy/interval));
    p.x=e.clientX;p.y=e.clientY;p.t=e.timeStamp;
    if(Math.hypot(p.x-p.anchorX,p.y-p.anchorY)>9 && heart<.15) {
      p.anchorX=p.x;p.anchorY=p.y;p.start=performance.now()/1000;held=0;
    }
    if(Math.hypot(dx,dy)>3)pulse(p.x,p.y,2);
    request();
  });
  function endPointer(e) {
    if(!pointers.has(e.pointerId))return;
    const p=pointers.get(e.pointerId);
    // A quick tap still delivers an impulse between animation frames.
    now=performance.now()/1000;
    if(e.type==='pointerup' && now-p.start>.72)heartTime=now+1.7;
    if(e.type==='pointerup' && now-p.start<.12 && heart<.1){
      for(const q of points){
        const dx=ox+scale*q.x-p.x,dy=oy-scale*q.y-p.y;
        const d=Math.hypot(dx,dy)+.01;
        if(d>95)continue;
        const power=655*(1-d/95)/d;
        q.vx+=power*dx;q.vy+=power*dy;q.heat=Math.max(q.heat,.6*(1-d/95));
      }
    }
    pointers.delete(e.pointerId);held=0;hover=null;sleepAt=now+3;request();
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])touch.addEventListener(name,endPointer);
  touch.addEventListener('pointerleave',()=>{hover=null;});
  touch.addEventListener('contextmenu',e=>e.preventDefault());
  touch.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();if(e.repeat)return;
      heartTime=performance.now()/1000+2.5;request();
    }
  });
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){returnToRose();return;}
    if(e.key==='Tab' && scene==='reading'){
      e.preventDefault();
      if(document.activeElement===close)note.focus();
      else close.focus();
    }
    if(e.key.toLowerCase()==='p' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat){
      paused=!paused;hover=null;sleepAt=now+1.2;request();
    }
  });
  window.addEventListener('blur',clearFingers);
  window.addEventListener('resize',layout);
  document.addEventListener('visibilitychange',()=>{clearFingers();last=performance.now();request();});
  (async()=>{
    await Promise.allSettled([document.fonts.load('44px Petal'),document.fonts.load('italic 60px Rosalind'),document.fonts.load('60px Rosalind'),document.fonts.load('16px Letter')]);
    installRenderer();layout();
    const resize=new ResizeObserver(layout);
    resize.observe(touch);resize.observe(card);
    last=performance.now();
    document.body.classList.add('ready');
  })();
})();

// for my elle.
// some things are worth every line of code.
