/* RONALL PROD · transición cinematográfica entre beats */
(() => {
  'use strict';
  const D=document, root=D.documentElement;
  const BASE=(root.dataset.root||'')+'assets/img/brand/';
  const CFG=Object.freeze({cover:440,hold:210,exit:480,skew:-6});
  const IN='cubic-bezier(.76,0,.18,1)', OUT='cubic-bezier(.16,1,.3,1)';
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const finished=a=>a.finished.catch(()=>{});
  const files=['logo-chrome.webp','tex-plastic.webp','tex-chains.webp','tex-halftone.webp','tex-scratch.webp','tex-streaks.webp','tex-plastic.webp'];
  const cache=new Map();
  const preload=file=>{
    if(cache.has(file))return cache.get(file);
    const p=new Promise(resolve=>{
      const img=new Image();img.decoding='async';img.onload=img.onerror=()=>resolve(img);img.src=BASE+file;
    });
    cache.set(file,p);return p;
  };
  let el=null,sheet=null,chain=null,dots=null,scratch=null,streak=null;
  let logo=null,nameEl=null,rule=null,subEl=null,flash=null,busy=false,queued=null;

  function build(){
    if(el)return;
    el=D.createElement('div');el.id='curtain';el.setAttribute('aria-hidden','true');
    el.innerHTML='<div class="cu-sheet"><div class="cu-body"><i class="cu-base"></i><i class="cu-chain"></i><i class="cu-dots"></i><i class="cu-scratch"></i><i class="cu-streak"></i><i class="cu-edge"></i></div></div><i class="cu-flash"></i><div class="cu-mark"><img class="cu-logo" alt="" decoding="async"><b class="cu-name"></b><i class="cu-rule"></i><small class="cu-sub"></small></div>';
    D.body.appendChild(el);
    const q=s=>el.querySelector(s);
    sheet=q('.cu-sheet');chain=q('.cu-chain');dots=q('.cu-dots');scratch=q('.cu-scratch');streak=q('.cu-streak');
    flash=q('.cu-flash');logo=q('.cu-logo');nameEl=q('.cu-name');rule=q('.cu-rule');subEl=q('.cu-sub');
    logo.src=BASE+'logo-chrome.webp';
  }
  function measure(){
    if(!el)return;
    const vw=innerWidth,vh=innerHeight;let left=0,top=0,bottom=vh;
    const rail=D.querySelector('.rail');
    if(rail){const r=rail.getBoundingClientRect();if(r.width>0&&r.height>0){if(r.height>vh*.5&&r.width<vw*.5)left=Math.round(r.right);else if(r.top<vh*.3)top=Math.round(r.bottom);}}
    for(const node of [D.querySelector('.mini'),D.getElementById('dock')]){
      if(!node)continue;const r=node.getBoundingClientRect();
      if(r.height>0&&r.top>vh*.4&&r.bottom>0&&getComputedStyle(node).display!=='none')bottom=Math.min(bottom,Math.round(r.top));
    }
    el.style.left=left+'px';el.style.top=top+'px';el.style.right='0';el.style.bottom=Math.max(0,vh-bottom)+'px';
  }
  function setMark(info,revealNow){
    const title=String(info&&info.name||'').trim().toUpperCase();
    nameEl.classList.toggle('long',title.length>22);nameEl.textContent='';
    for(const char of [...title]){
      const span=D.createElement('span');span.textContent=char===' '?'\u00a0':char;
      if(revealNow)span.style.opacity='1';
      nameEl.appendChild(span);
    }
    subEl.textContent=String(info&&info.sub||'').trim();
  }
  function startParallax(total,animate){
    const opt={duration:total,easing:'linear'};
    animate(chain,[{transform:'translate3d(15%,0,0)'},{transform:'translate3d(-15%,0,0)'}],opt);
    animate(dots,[{transform:'translate3d(-8%,0,0)'},{transform:'translate3d(8%,0,0)'}],opt);
    animate(scratch,[{transform:'translate3d(2%,-1%,0)'},{transform:'translate3d(-2%,1%,0)'}],opt);
    animate(streak,[{transform:'translate3d(-3%,0,0)'},{transform:'translate3d(3%,0,0)'}],opt);
  }
  async function play(info,swap){
    if(busy){queued={info,swap};return;}
    busy=true;const animations=[];let applied=false,cleaned=false;
    const animate=(node,frames,options)=>{
      const a=node.animate(frames,Object.assign({fill:'both'},options));animations.push(a);return a;
    };
    const cleanup=()=>{
      if(cleaned)return;cleaned=true;
      animations.forEach(a=>{try{a.cancel();}catch(e){}});
      if(el)el.classList.remove('on');root.classList.remove('cu-run');busy=false;
    };
    try{
      build();measure();setMark(info,false);el.classList.add('on');root.classList.add('cu-run');
      files.forEach(preload);
      if(info&&(info.cover||info.thumb)){const img=new Image();img.decoding='async';img.src=info.cover||info.thumb;if(img.decode)img.decode().catch(()=>{});}
      const skew='skewX('+CFG.skew+'deg)',at=x=>'translate3d('+x+'%,0,0) '+skew;
      const closed=at(0),total=CFG.cover+CFG.hold+CFG.exit;
      startParallax(total,animate);
      const cover=animate(sheet,[{transform:at(112)},{transform:closed}],{duration:CFG.cover,easing:IN});
      animate(logo,[{opacity:0,transform:'translate3d(0,8px,0) scale(.97)'},{opacity:1,transform:'translate3d(0,0,0) scale(1)'}],{duration:400,delay:120,easing:OUT});
      [...nameEl.children].forEach((span,i)=>animate(span,[{opacity:0,transform:'translate3d(0,.36em,0)'},{opacity:1,transform:'translate3d(0,0,0)'}],{duration:280,delay:210+i*12,easing:OUT}));
      animate(rule,[{opacity:0,transform:'scaleX(0)'},{opacity:1,transform:'scaleX(1)'}],{duration:340,delay:235,easing:OUT});
      animate(subEl,[{opacity:0},{opacity:.78}],{duration:300,delay:270,easing:OUT});
      animate(flash,[{opacity:0},{opacity:.38,offset:.35},{opacity:0}],{duration:330,delay:CFG.cover-105,easing:'ease-out'});
      await finished(cover);
      if(queued){info=queued.info;swap=queued.swap;queued=null;setMark(info,true);}
      applied=true;
      const value=swap();
      if(value&&typeof value.then==='function')await Promise.race([value.catch(()=>{}),wait(1100)]);
      await wait(CFG.hold);
      root.classList.remove('cu-run');
      animate(el.querySelector('.cu-mark'),[{opacity:1,transform:'translate3d(0,0,0)'},{opacity:0,transform:'translate3d(-2%,0,0)'}],{duration:300,easing:OUT});
      const opening=animate(sheet,[{transform:closed},{transform:at(-112)}],{duration:CFG.exit,easing:IN});
      await finished(opening);
    }catch(error){
      console.warn('[RONALL curtain] transición interrumpida:',error);
      if(!applied){try{applied=true;const value=swap();if(value&&typeof value.then==='function')await Promise.race([value.catch(()=>{}),wait(700)]);}catch(ignored){}}
    }finally{
      cleanup();const next=queued;queued=null;if(next)void play(next.info,next.swap);
    }
  }
  function ok(){return !!(D.body&&Element.prototype.animate&&!D.hidden&&!root.classList.contains('rm')&&!(window.FX&&FX.reduce));}
  window.CURT={play,ok,CFG};
  addEventListener('resize',()=>{if(busy)measure();},{passive:true});
  addEventListener('load',()=>{
    setTimeout(()=>{
      try{if(navigator.connection&&navigator.connection.saveData)return;}catch(e){}
      files.forEach(preload);
      try{if(D.fonts&&D.fonts.load)D.fonts.load('400 32px Kosmos').catch(()=>{});}catch(e){}
    },1200);
  },{once:true});
})();