'use strict';
(() => {
 const $=(selector,base=document)=>base.querySelector(selector);
 const all=selector=>[...document.querySelectorAll(selector)];
 const posts=window.framePosts;
 const notice=$('#announce');let timer;
 function tell(msg){clearTimeout(timer);notice.textContent=msg;timer=setTimeout(()=>notice.textContent='',2500)}
 const menu=$('.menu');
 function nav(open){menu.setAttribute('aria-expanded',String(open));$('#nav').classList.toggle('open',open)}
 menu.onclick=()=>nav(menu.getAttribute('aria-expanded')==='false');
 document.addEventListener('click',e=>{if(!e.target.closest('.headbar'))nav(false)});
 const search=$('#search'),input=$('input',search),results=$('#results');
 function openSearch(){nav(false);input.value='';showResults();search.showModal();input.focus()}
 $('.search-button').onclick=openSearch;
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')nav(false);
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!$('dialog[open]')&&!e.target.matches('input,textarea,[contenteditable]')){e.preventDefault();openSearch()}
 });
 const make=(tag,s)=>{const el=document.createElement(tag);el.textContent=s;return el};
 function showResults(){
  const terms=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const found=posts.map(p=>{
   let score=0;
   for(const q of terms){
    const title=p.title.toLowerCase(),keywords=(p.topic+' '+(p.category||'')+' '+p.summary).toLowerCase();
    if(title.includes(q))score+=5;
    else if(keywords.includes(q))score+=3;
    else if(p.text.includes(q))score++;
    else return null
   }
   return {p,score}
  }).filter(Boolean).sort((a,b)=>b.score-a.score);
  results.replaceChildren(make('p',!terms.length?'Explore articles':found.length?found.length+(found.length===1?' article':' articles'):'No matches. Try a product name or a shorter phrase.'));
  for(const {p} of found){
   const link=document.createElement('a');link.href=p.slug+'.html';
   const image=document.createElement('img');image.alt='';image.src='cover-'+p.cover;
   const copy=document.createElement('div');
   copy.append(make('small',(p.category||p.topic)+' · '+p.minutes+' min read'),make('strong',p.title));link.append(image,copy);results.append(link);
  }
 }
 input.addEventListener('input',showResults);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();const first=$('a',results);if(first)e.key==='Enter'?first.click():first.focus()}});
 results.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const el=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;if(el?.matches('a'))el.focus();else if(e.key==='ArrowUp')input.focus()}};
 for(const d of all('dialog'))d.onclick=e=>{if(e.target===d)d.close()};
 const key='frame-index:saved',viewKey='frame-index:view';
 const get=(key,def)=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
 const set=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}};
 function savedItems(){const s=get(key,[]);return new Set(Array.isArray(s)?s:[])}
 let saved=savedItems();
 function sync(){
  for(const b of all('[data-save]')){
   const on=saved.has(b.dataset.save);b.setAttribute('aria-pressed',String(on));b.title=on?'Remove from saved':'Save article';b.setAttribute('aria-label',b.title);
  }
  if($('#empty')){
   const cards=all('.card');for(const c of cards)c.hidden=!saved.has(c.dataset.id);
   $('#empty').hidden=cards.some(c=>!c.hidden);$('.cards').classList.add('ready');
  }
 }
 all('[data-save]').forEach(b=>b.onclick=()=>{
  const slug=b.dataset.save;
  if(saved.has(slug))saved.delete(slug);else saved.add(slug);
  if(!set(key,[...saved])){saved=savedItems();tell('Allow browser storage to save articles.');return}
  tell(saved.has(slug)?'Article saved':'Removed from saved');sync()
 });
 window.addEventListener('pageshow',()=>{saved=savedItems();sync();search.close()});
 window.addEventListener('storage',()=>{saved=savedItems();sync()});sync();
 function applyView(mode){$('.views')?.closest('section').classList.toggle('is-list',mode==='list');for(const b of all('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===mode))}
 applyView(get(viewKey,'grid'));
 for(const b of all('[data-view]'))b.onclick=()=>{set(viewKey,b.dataset.view);applyView(b.dataset.view)};
 const copy=$('.copy');
 if(copy)copy.onclick=async()=>{
  const link=location.href.split('#')[0];try{await navigator.clipboard.writeText(link);tell('Article link copied')}catch{window.prompt('Copy the article link',link)}
 };
 const chart=$('#chart');
 for(const a of all('.prose a[href$=".svg#full"]'))a.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||!chart.showModal)return;
  e.preventDefault();const img=$('img',chart);img.src=a.href;img.alt=$('img',a)?.alt||$('img',a.closest('p').previousElementSibling)?.alt||'Article chart';
  chart.showModal();$('.chart-inner',chart).scrollTo(0,0)
 };
 if($('.read')){
  const nodes=all('.prose h2'),links=all('.side nav a'),progress=$('.progress'),end=$('.prose');
  const update=()=>{
   let current=0;
   nodes.forEach((h,i)=>{if(h.getBoundingClientRect().top<110)current=i});
   links.forEach((a,i)=>a.classList.toggle('current',i===current));
   const length=end.getBoundingClientRect().bottom+scrollY-innerHeight;
   progress.style.transform='scaleX('+Math.min(1,scrollY/Math.max(length,1))+')'
  };
  update();window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
  for(const a of all('.mobile-toc a'))a.onclick=e=>{
   e.preventDefault();
   const target=document.getElementById(decodeURIComponent(a.hash.slice(1)));
   $('.mobile-toc').open=false;
   if(target){
    if(location.hash!==a.hash)location.hash=a.hash;
    target.scrollIntoView({block:'start'});
    target.tabIndex=-1;target.focus({preventScroll:true});
   }
  };
 }
})();
