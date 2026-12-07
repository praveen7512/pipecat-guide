/* Pipecat Visual Guide - tiny runtime: highlighting, line notes, animations, progress. No network needed. */
(function(){
"use strict";
var NS="http://www.w3.org/2000/svg";
function el(t,a,p){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
function fit(t,max){try{t.removeAttribute('textLength');t.removeAttribute('lengthAdjust');var L=t.getComputedTextLength();if(L>max&&max>0){t.setAttribute('textLength',max);t.setAttribute('lengthAdjust','spacingAndGlyphs');}}catch(e){}}
function clamp(x){return x<0?0:x>1?1:x;}
function ease(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}

/* ---------- syntax highlighting ---------- */
function highlight(){
  if(!window.hljs) return;
  document.querySelectorAll("pre.code code").forEach(function(c){ try{hljs.highlightElement(c);}catch(e){} });
}

/* ---------- code line notes ---------- */
function setupNotes(){
  document.querySelectorAll(".cb").forEach(function(cb){
    var wrap=cb.querySelector(".codewrap"); if(!wrap) return;
    var ov=wrap.querySelector(".hl-overlay");
    var spans=[].slice.call(wrap.querySelectorAll(".gut span"));
    function show(li){
      var first=li.getAttribute("data-idx"); if(first===null||first==="") {ov.style.display="none";return;}
      var i=+first, n=+(li.getAttribute("data-n")||1);
      var s=spans[i], e=spans[Math.min(spans.length-1,i+n-1)]; if(!s) return;
      ov.style.top=(s.offsetTop)+"px"; ov.style.height=(e.offsetTop+e.offsetHeight-s.offsetTop)+"px"; ov.style.display="block";
      return s;
    }
    cb.querySelectorAll(".notes li").forEach(function(li){
      li.addEventListener("mouseenter",function(){show(li);});
      li.addEventListener("mouseleave",function(){ var on=cb.querySelector(".notes li.on"); if(on) show(on); else ov.style.display="none";});
      li.addEventListener("click",function(){
        cb.querySelectorAll(".notes li.on").forEach(function(x){if(x!==li)x.classList.remove("on");});
        li.classList.toggle("on"); var s=show(li);
        if(s && li.classList.contains("on")) wrap.scrollTo({top:Math.max(0,s.offsetTop-60),behavior:"smooth"});
      });
    });
  });
}

/* ---------- on-this-page TOC ---------- */
function toc(){
  var t=document.getElementById("toc"); if(!t) return;
  var hs=document.querySelectorAll("main h2"); if(!hs.length){t.remove();return;}
  var h="<b>ON THIS PAGE</b><br>";
  hs.forEach(function(x,i){ if(!x.id) x.id="s"+i; h+='<a href="#'+x.id+'">'+x.textContent+'</a>'; });
  t.innerHTML=h;
}

/* ---------- progress (localStorage; optional) ---------- */
function progress(){
  var key="pipecat-guide-done", done=[];
  try{done=JSON.parse(localStorage.getItem(key)||"[]");}catch(e){}
  function paint(){
    document.querySelectorAll("nav.side a[data-id]").forEach(function(a){a.classList.toggle("done",done.indexOf(a.getAttribute("data-id"))>=0);});
    var total=document.querySelectorAll("nav.side a[data-id]").length;
    var p=document.getElementById("prog"); if(p) p.textContent="✅ "+done.length+"/"+total+" pages done";
    var b=document.getElementById("donebtn"); if(b){var me=b.getAttribute("data-id"),is=done.indexOf(me)>=0;b.textContent=is?"✔ Marked as read (click to undo)":"✅ Mark this page as read";b.classList.toggle("is",is);}
  }
  var b=document.getElementById("donebtn");
  if(b) b.addEventListener("click",function(){var me=b.getAttribute("data-id"),i=done.indexOf(me);if(i>=0)done.splice(i,1);else done.push(me);try{localStorage.setItem(key,JSON.stringify(done));}catch(e){}paint();});
  paint();
  var bg=document.querySelector(".burger"); if(bg) bg.addEventListener("click",function(){document.body.classList.toggle("navopen");});
}

/* ---------- animation engine ---------- */
function Anim(root,spec){
  this.root=root; this.spec=spec; this.i=0; this.p=0; this.playing=false; this.speed=1;
  var W=spec.w||900,H=spec.h||320;
  var svg=el("svg",{viewBox:"0 0 "+W+" "+H,role:"img","aria-label":spec.title||"animation"});
  root.querySelector(".stage").appendChild(svg);
  var defs=el("defs",{},svg);
  var m=el("marker",{id:"ah-"+spec.id,viewBox:"0 0 10 10",refX:"9",refY:"5",markerWidth:"7",markerHeight:"7",orient:"auto-start-reverse"},defs);
  el("path",{d:"M0,0 L10,5 L0,10 z",fill:"#7f8ac7"},m);
  this.nodes={}; var self=this;
  (spec.labels||[]).forEach(function(l){var t=el("text",{x:l.x,y:l.y,"class":"lbl"},svg);t.textContent=l.t;if(l.color)t.setAttribute("fill",l.color);if(l.size)t.setAttribute("font-size",l.size);});
  (spec.boxes||[]).forEach(function(b){el("rect",{x:b.x,y:b.y,width:b.w,height:b.h,rx:16,fill:b.fill||"rgba(177,151,252,.07)",stroke:b.stroke||"#6a5acd","stroke-dasharray":"6 5","stroke-width":1.5},svg);var t=el("text",{x:b.x+12,y:b.y+18,"class":"lbl"},svg);t.textContent=b.t||"";if(b.color)t.setAttribute("fill",b.color);});
  var eg=el("g",{},svg);
  spec.nodes.forEach(function(n){ self.nodes[n.id]=n; n.w=n.w||130; n.h=n.h||52; });
  (spec.edges||[]).forEach(function(e){
    var a=self.nodes[e[0]],b=self.nodes[e[1]],o=e[2]||{};
    var p=self.edgePts(a,b,o.off||0);
    var ln=el("line",{x1:p[0],y1:p[1],x2:p[2],y2:p[3],"class":"edge"+(o.up?" up":""),"marker-end":"url(#ah-"+spec.id+")"},eg);
    if(o.label){var t=el("text",{x:(p[0]+p[2])/2,y:(p[1]+p[3])/2-8,"class":"lbl","text-anchor":"middle"},eg);t.textContent=o.label;}
  });
  var ng=el("g",{},svg);
  spec.nodes.forEach(function(n){
    var g=el("g",{"class":"node"},ng);
    el("rect",{x:n.x-n.w/2,y:n.y-n.h/2,width:n.w,height:n.h,fill:n.color||"#3b5bdb",stroke:n.stroke||"rgba(255,255,255,.25)"},g);
    var t=el("text",{x:n.x,y:n.y-(n.sub?7:0)},g); t.textContent=n.label;
    var s=el("text",{x:n.x,y:n.y+12,"class":"sub"},g); s.textContent=n.sub||"";
    n.g=g; n.s=s; n.base=n.sub||"";
  });
  this.tg=el("g",{},svg);
  this.cap=root.querySelector(".cap"); this.bar=root.querySelector(".bar i");
  var q=function(s){return root.querySelector(s);};
  this.btn=q(".play");
  this.btn.addEventListener("click",function(){self.playing?self.pause():self.play();});
  q(".next").addEventListener("click",function(){self.pause();self.go(self.i+1);});
  q(".prev").addEventListener("click",function(){self.pause();self.go(self.i-1);});
  q(".restart").addEventListener("click",function(){self.go(0);self.play();});
  q(".speed").addEventListener("change",function(e){self.speed=+e.target.value;});
  this.render(0,1);
}
Anim.prototype.edgePts=function(a,b,off){
  var dx=b.x-a.x,dy=b.y-a.y,L=Math.sqrt(dx*dx+dy*dy)||1,ux=dx/L,uy=dy/L,nx=-uy*off,ny=ux*off;
  function cut(n,dir){var hw=n.w/2+4,hh=n.h/2+4;var tx=Math.abs(ux)>1e-6?hw/Math.abs(ux):1e9,ty=Math.abs(uy)>1e-6?hh/Math.abs(uy):1e9;var t=Math.min(tx,ty);return [n.x+dir*ux*t+nx,n.y+dir*uy*t+ny];}
  var s=cut(a,1),e=cut(b,-1);return [s[0],s[1],e[0],e[1]];
};
Anim.prototype.render=function(i,p){
  var spec=this.spec,self=this; this.i=i; this.p=p;
  var st=spec.steps[i]||{};
  // cumulative "set" for sub labels
  var subs={}; for(var k=0;k<=i;k++){var s=spec.steps[k].set||{};for(var id in s)subs[id]=s[id];}
  var act=st.active||[], focus=st.focus;
  spec.nodes.forEach(function(n){
    n.s.textContent=(n.id in subs)?subs[n.id]:n.base;
    n.g.classList.toggle("act",act.indexOf(n.id)>=0);
    n.g.classList.toggle("dim",!!focus&&focus.indexOf(n.id)<0&&act.indexOf(n.id)<0);
  });
  while(this.tg.firstChild) this.tg.removeChild(this.tg.firstChild);
  (st.moves||[]).forEach(function(mv){
    var a=self.nodes[mv.from],b=self.nodes[mv.to]; if(!a||!b) return;
    var d=mv.d||0,du=mv.dur||(1-d),t=ease(clamp((p-d)/du));
    if(p<d && !mv.show) return;
    var off=mv.up?16:(mv.off||0);
    var x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t + (mv.up?off:(mv.lane||0));
    var w=Math.max(44,mv.label.length*7.6+18);
    var g=el("g",{"class":"tok",transform:"translate("+x+","+y+")"},self.tg);
    el("rect",{x:-w/2,y:-12,width:w,height:24,fill:mv.color||"#ff9f43",stroke:"#fff","stroke-width":1.5},g);
    var tx=el("text",{x:0,y:1},g); tx.textContent=(mv.up?"↑ ":"")+mv.label;
  });
  spec.nodes.forEach(function(n){ fit(n.s,n.w-12); fit(n.g.querySelector('text'),n.w-10); });
  this.cap.innerHTML='<span class="sn">STEP '+(i+1)+'/'+spec.steps.length+'</span>'+(st.caption||"");
  this.bar.style.width=(((i+(p>=1?1:p))/spec.steps.length)*100)+"%";
};
Anim.prototype.go=function(i){ if(i<0)i=0; if(i>=this.spec.steps.length)i=this.spec.steps.length-1; this.t0=performance.now(); this.render(i,this.playing?0:1); };
Anim.prototype.play=function(){
  var self=this; if(this.i>=this.spec.steps.length-1&&this.p>=1) this.i=0;
  this.playing=true; this.btn.textContent="⏸ Pause"; this.t0=performance.now(); this.render(this.i,0);
  var stepMs=this.spec.stepMs||2600;
  function tick(now){
    if(!self.playing) return;
    var el_=(now-self.t0)*self.speed, moveMs=stepMs*0.62, p=el_/moveMs;
    self.render(self.i,Math.min(1,p));
    if(el_>=stepMs){ if(self.i<self.spec.steps.length-1){self.i++;self.t0=now;} else {self.pause();return;} }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
};
Anim.prototype.pause=function(){ this.playing=false; this.btn.textContent="▶ Play"; };

function anims(){
  window.__anims={};
  document.querySelectorAll(".anim").forEach(function(root){
    var data=root.querySelector("script[type='application/json']"); if(!data) return;
    var spec=JSON.parse(data.textContent); var a=new Anim(root,spec); window.__anims[spec.id]=a;
  });
}

document.addEventListener("DOMContentLoaded",function(){highlight();setupNotes();toc();progress();anims();document.documentElement.setAttribute("data-ready","1");});
})();
