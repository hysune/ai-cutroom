import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discovery } from './geo.mjs';
import { marked } from './vendor/marked.mjs';

const dir=path.dirname(fileURLToPath(import.meta.url)), root=path.dirname(dir);
const cfg=JSON.parse(fs.readFileSync(path.join(dir,'site.json'),'utf8'));
const site=(process.env.SITE_URL||cfg.url||'').trim().replace(/\/+$/,'');
if (site && !/^https?:\/\/[\w.:-]+(\/[\w.~-]+)*$/.test(site)) throw Error('Invalid SITE_URL');
const output=path.resolve(root,process.env.BUILD_DIR||'dist');
if(!path.basename(output).match(/^dist(?:-[a-z0-9]+)?$/)||path.dirname(output)!==root) throw Error('Unsafe build folder');
const previous=path.join(output,'.frame-index-build');
if(fs.existsSync(output) && !fs.existsSync(previous) && fs.readdirSync(output).length) throw Error('Output directory is not owned by the blog builder');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const plain=x=>x.replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim();
const topics=['Guides','Comparisons','Reviews','Research'];
const topicLink=t=>t.toLowerCase()+'.html';
const slugify=t=>t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
const postUrl=p=>p.slug+'.html';
const fmt=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const catalog=Object.keys(cfg.catalog);
const pages=new Map();
const icons={
 search:'<circle cx="10.8" cy="10.8" r="7.7"/><path d="m16.5 16.5 5 5"/>',
 bookmark:'<path d="M5 4a1.5 1.5 0 0 1 1.5-1.5h11A1.5 1.5 0 0 1 19 4v17l-7-4.5L5 21z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx=".7"/><rect x="14" y="3" width="7" height="7" rx=".7"/><rect x="3" y="14" width="7" height="7" rx=".7"/><rect x="14" y="14" width="7" height="7" rx=".7"/>',
 list:'<path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3.8 2.4"/>',
 copy:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.6 1.6M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.6-1.6"/>',
 menu:'<path d="M2 6h20M2 12h20M2 18h20"/>',close:'<path d="m5 5 14 14M5 19 19 5"/>',
 splice:'<path stroke="none" fill="currentColor" d="M7 3h6L6 21H0zm10 0h6l-7 18h-6z"/>'
};
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+icons[id]+'</svg>';

// Front matter uses one scalar per line. Body content is trusted editorial Markdown.
function parsePost(file){
 const source=fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 if(!source.startsWith('---\n'))return;
 const end=source.indexOf('\n---\n',4);
 if(end<0)throw Error('Missing front matter delimiter in '+file);
 const meta={};
 for(const line of source.slice(4,end).split('\n')){
  if(!line.trim()||line.trim().startsWith('#'))continue;
  const m=line.match(/^([\w-]+):\s*(.*?)\s*$/);
  if(!m)throw Error(file+' has invalid front matter: '+line);
  meta[m[1]]=m[2].startsWith('"')?JSON.parse(m[2]):m[2].replace(/^'(.*)'$/,'$1');
 }
 if(meta.draft==='true'||meta.published==='false'||!meta.title)return;
 const slug=file.slice(0,-3), original=cfg.catalog[slug];
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)||['index','saved','about','404',...topics.map(x=>x.toLowerCase())].includes(slug))throw Error('Use a unique lowercase English slug: '+file);
 if(!meta.description||!/^\d{4}-\d\d-\d\d$/.test(meta.date)||new Date(meta.date).toISOString().slice(0,10)!==meta.date)throw Error('Check description and ISO date for '+file);
 const topic=meta.topic||original?.topic||'Guides';
 if(!topics.includes(topic))throw Error('Unknown topic in '+file);
 const cover=meta.cover||original?.cover||({Guides:'casting.webp',Comparisons:'dialogue.webp',Reviews:'mic-studio.webp',Research:'speech-model.webp'})[topic];
 if(!/^[\w.-]+\.(?:webp|png|jpe?g|svg)$/i.test(cover)||!fs.existsSync(path.join(dir,'static/covers',cover)))throw Error('Missing cover: '+cover);
 const body=source.slice(end+5).trim().replace(/^# [^\n]+\n+/,'').replace(/^\*[^*\n]+ · [A-Z][a-z]+ \d{1,2}, \d{4}\*\s*\n+/,'');
 const toc=[],used=new Set();
 const html=marked.parse(body,{gfm:true})
 .replace(/href="(?:\.\/)?([a-z0-9-]+)\.md(?=["#])/g,'href="$1.html')
 .replace(/<h([23])>(.*?)<\/h\1>/g,(_,level,inner)=>{
   const text=plain(inner),base=slugify(text);let id=base,k=2;
   while(used.has(id))id=base+'-'+k++;used.add(id);if(level==='2')toc.push({id,text});
   return `<h${level} id="${id}">${inner}</h${level}>`;
 })
 .replaceAll('<table>','<div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable comparison"><table>').replaceAll('</table>','</table></div>')
 .replace(/<p><em>Disclosure — (.*?)<\/em><\/p>/g,'<aside class="disclosure"><strong>Disclosure</strong> $1</aside>')
 .replace(/<p><a href="(assets\/charts\/[^"]+#full)">View full-size chart<\/a><\/p>/g,'<p class="full-link"><a href="$1">View full-size chart</a></p>');
 return {...meta,body,slug,topic,cover,html,toc,minutes:Math.max(1,Math.ceil(plain(html).split(/\s+/).length/210))};
}
const rank=p=>catalog.includes(p.slug)?catalog.indexOf(p.slug): -1;
const posts=fs.readdirSync(root).filter(x=>x.endsWith('.md')).map(parsePost).filter(Boolean)
.sort((a,b)=>b.date.localeCompare(a.date)||rank(a)-rank(b)||a.slug.localeCompare(b.slug));
const featured=posts.find(p=>p.featured==='true')||posts.find(p=>p.slug===cfg.featured)||posts[0];
if(!featured)throw Error('No published articles');
const brand=`<a class="brand" href="index.html"><img src="mark.svg" alt="" width="36" height="36">${esc(cfg.name)}</a>`;
const nav=[['Home','index.html'],...topics.map(t=>[t,topicLink(t)]),['About','about.html']];
function header(active){
 return `<a class="skip" href="#content">Skip to content</a><header class="mast"><div class="wrap headbar">
 ${brand}<nav id="nav" aria-label="Main">${nav.map(([t,url])=>`<a href="${url}" ${active===t?'aria-current="page"':''}>${t}</a>`).join('')}</nav>
 <div class="tools"><button class="search-button" aria-label="Search articles" aria-haspopup="dialog" title="Search articles (/)">${icon('search')}</button>
 <a href="saved.html" class="saved" aria-label="Saved articles" ${active==='Saved'?'aria-current="page"':''}>${icon('bookmark')}<span>Saved</span></a>
 <button class="menu" aria-expanded="false" aria-controls="nav" aria-label="Menu">${icon('menu')}${icon('close')}</button></div></div></header>`
}
const footer=`<footer><div class="wrap foot">${brand}<div class="footlinks"><a href="about.html">About &amp; methodology</a>${site?'<a href="feed.xml">RSS feed</a>':''}<a href="#top">Back to top</a></div></div></footer>
<dialog id="search" aria-label="Search articles"><form method="dialog">${icon('search')}<input type="search" autocomplete="off" aria-label="Search articles" placeholder="Search articles, products, topics…" autofocus><button aria-label="Close search">${icon('close')}</button></form><div id="results" aria-live="polite"></div></dialog>
<dialog id="chart" aria-label="Full-size chart"><form method="dialog"><button aria-label="Close chart">${icon('close')}</button></form><div class="chart-inner" tabindex="0"><img alt=""></div></dialog>
<div role="status" id="announce"></div>`;
const {schema,markdown,finish,dates,base}=discovery({cfg,site,posts,topics,dir,root,output,pages,postUrl,topicLink,esc});
function render(file,active,title,desc,main,post){
 const url=site+'/'+(file==='index.html'?'':file);
 const seo=site?`<link rel="canonical" href="${url}"><link rel="alternate" type="application/rss+xml" href="${site}/feed.xml" title="${esc(cfg.name)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site}/covers/${post?.cover||featured.cover}">`:'';
 const structured=schema(file,title,desc,url,post,main);
 pages.set(file,`<!doctype html>
<html lang="en" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · ${esc(cfg.name)}</title>
<meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#ffffff">
<meta property="og:site_name" content="${esc(cfg.name)}"><meta name="twitter:card" content="summary_large_image">
<meta property="og:type" content="${post?'article':'website'}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${file==='saved.html'?'<meta name="robots" content="noindex, follow">':'<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">'}${seo}
${structured?'<script type="application/ld+json">'+JSON.stringify(structured).replaceAll('<','\\u003c')+'</script>':''}
<link rel="icon" href="mark.svg" type="image/svg+xml"><link rel="stylesheet" href="style.css"><script defer src="search-index.js"></script><script defer src="app.js"></script></head>
<body data-page="${active}" data-kind="${post?"article":"section"}">${header(active)}<main id="content" class="wrap">${main}</main>${footer}</body></html>`);
}

const art=(p,priority=false)=>`<img class="art" src="covers/${p.cover}" alt="" ${priority?'fetchpriority="high"':'loading="lazy"'}>`;
const time=p=>`<span class="time"><time datetime="${p.date}">${fmt(p.date)}</time><span>${p.minutes} min read</span></span>`;
const save=p=>`<button class="save" data-save="${p.slug}" aria-pressed="false" aria-label="Save article" title="Save article">${icon('bookmark')}</button>`;
const label=p=>`<span class="cat">${esc(p.category||p.topic)}</span>`;
function card(p){return `<article class="card" data-topic="${p.topic}" data-id="${p.slug}"><a href="${postUrl(p)}" class="entry">${art(p)}<div class="card-copy">${label(p)}<h3>${esc(p.title)}</h3><p>${esc(p.description)}</p>${time(p)}</div></a>${save(p)}</article>`}
const grid=arr=>`<div class="cards">${arr.map(card).join('')}</div>`;
const view=`<div class="views" role="group" aria-label="Display format"><button aria-label="Grid view" title="Grid" data-view="grid" aria-pressed="true">${icon('grid')}</button><button aria-label="List view" title="List" data-view="list" aria-pressed="false">${icon('list')}</button></div>`;
function home(p){
 const picks=(cfg.picks||[]).map(id=>posts.find(q=>q.slug===id)).filter(q=>q&&q!==p).slice(0,3);
 const others=posts.filter(q=>q!==p&&!picks.includes(q));
 const focus=picks.length ? `<aside class="focus" aria-labelledby="focus-title">
 <h2 id="focus-title">In focus</h2><div class="spotlights">${picks.map(q=>`<article class="spot" data-topic="${q.topic}">
 <a href="${postUrl(q)}">${art(q,true)}<div>${label(q)}<h3>${esc(q.title)}</h3><span class="duration">${q.minutes} min read</span></div></a>
 </article>`).join('')}</div></aside>`:'';
 return `<section class="lead">
 <article class="cover"><a class="hero-art" aria-label="${esc(p.title)}" href="${postUrl(p)}">${art(p,true)}</a>
 <div class="hero-copy"><div class="eyebrow">${icon('splice')} Featured ${esc((p.category||'article').toLowerCase())}</div>
 <h1><a href="${postUrl(p)}">${esc(p.title)}</a></h1>${time(p)}</div>
 <div class="hero-actions">${save(p)}</div></article>${focus}</section>
 ${others.length?`<section class="feed"><div class="section-head"><h2>Latest articles</h2>${view}</div>${grid(others)}</section>`:''}`
}
render('index.html','Home','AI video guides, comparisons and research',cfg.description,home(featured));
const intros={
 Guides:'Plan a product demo, choose a presenter or take a campaign into a new language.',
 Comparisons:'Compare similar tools on the same brief, including the cost of switching.',
 Reviews:'A closer look at plans, creative controls and the limits that matter before buying.',
 Research:'Published benchmarks, production budgets and the mechanics behind a talking face.',
 Saved:'Articles you bookmarked on this browser. Your reading list stays on this device.'
};
for(const topic of [...topics,'Saved']){
 const saved=topic==='Saved',arr=posts.filter(p=>saved||p.topic===topic);
 const title=saved?'Saved articles':topic;
 render(topicLink(topic),topic,title,intros[topic],`<section class="collection"><div class="section-head"><div><h1>${title}</h1><p>${esc(intros[topic])}</p></div>${view}</div>
 ${saved?'<div id="empty" hidden><h2>No saved articles yet</h2><p>Select the bookmark on an article to keep it here.</p><a class="primary" href="index.html">Browse articles</a></div>':''}
 ${grid(arr)}${saved?'<noscript>Enable JavaScript to use browser bookmarks.</noscript>':''}</section>`)
}
render('about.html','About','About '+cfg.name,cfg.description,`<article class="about"><h1>About ${esc(cfg.name)}</h1>
<p class="intro">${esc(cfg.description)}</p>
<h2>What goes into a recommendation?</h2>
<p>Each guide starts with a production decision. Can a trainer update one sentence without redoing a lesson? Can a product team reuse a presenter across a catalog? We compare the work that needs doing, the cost of a correction and the final delivery format.</p>
<p>Product capabilities and restrictions come from linked vendor documentation. Pricing examples use the plans, dates and workloads stated in each article. The actual quote in your account may differ. A hypothetical brief illustrates a decision. Only measured results are described as tests.</p>
<h2>Research and authorship</h2>
<p>Articles are published without individual bylines. These launch articles were drafted with AI assistance. The ${posts.some(p=>p.slug==='ai-avatar-lip-sync-benchmark')?'<a href="ai-avatar-lip-sync-benchmark.html">lip-sync analysis</a>':'lip-sync analysis'} uses a published study and distinguishes its findings from the suggested reader exercise. The covers use AI-generated illustrations and photographic scenes. They illustrate the topics covered in each article.</p>
<h2>Project disclosure</h2>
<p>The first ten articles were developed as part of a content project for Wizstar. Articles covering Wizstar identify that relationship in the text. Recommendations describe fit for a task, and inclusion in a guide does not imply an independent laboratory rating.</p>
<h2>Reading and privacy</h2>
<p>Search runs in your browser. Saved articles and the grid or list preference use local browser storage. Clearing site data clears those selections. This blog uses no third-party analytics, embedded advertising or account sign-in.</p>
<p>Explore the <a href="guides.html">guides</a> or review the <a href="research.html">research and cost models</a>.</p></article>`);
for(const p of posts){
 const linked=posts.filter(q=>p.html.includes('href="'+postUrl(q)+'"'));
 const related=[...new Set([...linked,...posts.filter(q=>q.topic===p.topic),...posts])].filter(q=>q!==p).slice(0,3);
 markdown(p,related);
 const toc=`<ol>${p.toc.map(s=>`<li><a href="#${s.id}">${esc(s.text)}</a></li>`).join('')}</ol>`;
 render(postUrl(p),p.topic,p.title,p.description,`<div class="progress" aria-hidden="true"></div><article class="read">
 <header class="article-head"><a class="cat" href="${topicLink(p.topic)}">${esc(p.category||p.topic)}</a><h1>${esc(p.title)}</h1>
 <div class="byline">${time(p)}<div class="article-tools">${save(p)}<button class="copy" aria-label="Copy link" title="Copy link">${icon('copy')}</button></div></div></header>
 <div class="read-grid">
 <aside class="side">${art(p,true)}${p.toc.length?`<nav aria-label="Contents"><strong>On this page</strong>${toc}</nav>`:''}</aside>
 <div class="prose">${p.toc.length?`<details class="mobile-toc"><summary>On this page</summary>${toc}</details>`:''}${p.html}</div>
 </div></article>
 <section class="feed"><div class="section-head"><h2>Related articles</h2></div>${grid(related)}</section>`,p);
}
const index=posts.map(p=>({title:p.title,topic:p.topic,category:p.category,slug:p.slug,cover:p.cover,text:plain(p.html).toLowerCase(),summary:p.description,minutes:p.minutes}));
pages.set('search-index.js','window.framePosts='+JSON.stringify(index).replaceAll('<','\\u003c')+';');
pages.set('.nojekyll','');
pages.set('robots.txt','User-agent: *\nAllow: /\n'+(site?'Sitemap: '+site+'/sitemap.xml\n':''));
pages.set('404.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex, follow"><title>Page not found · ${esc(cfg.name)}</title><style>body{margin:16vh auto;padding:1rem;max-width:36rem;font:1.25rem/1.5 Georgia;color:#172c24}a{color:#07644b}</style><strong>${esc(cfg.name)}</strong><h1>Page not found</h1><a href="${site?site+'/':'index.html'}">Browse all articles</a></html>`);
if(site){
 const urls=[...pages.keys()].filter(f=>f.endsWith('.html')&&!['404.html','saved.html'].includes(f));
 pages.set('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(file=>'<url><loc>'+site+'/'+(file==='index.html'?'':file)+'</loc><lastmod>'+dates[file]+'</lastmod></url>').join('\n')}</urlset>`);
 pages.set('feed.xml',`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(cfg.name)}</title><link>${site}/</link><description>${esc(cfg.description)}</description>${posts.map(p=>`<item><title>${esc(p.title)}</title><link>${site}/${postUrl(p)}</link><guid>${site}/${postUrl(p)}</guid><pubDate>${new Date(p.date+'T00:00:00Z').toUTCString()}</pubDate><description>${esc(p.description)}</description></item>`).join('')}</channel></rss>`)
}
finish();
const media=new Set();
for(const [file,html] of pages){
 if(!file.endsWith('.html'))continue;
 for(const [,ref] of html.matchAll(/\s(?:src|href)="([^"]+)"/g)){
  const url=ref.split('#')[0];
  if(!url||url===base||url==='./'||/^(?:https?:|mailto:)/.test(url)||pages.has(url))continue;
  if(!/^[A-Za-z0-9._/-]+$/.test(url)||url.startsWith('/')||url.includes('..'))throw Error('Invalid asset: '+ref);
  if(url.startsWith('assets/')){
   if(!/\.(?:svg|png|webp|gif|jpe?g|avif|pdf)$/i.test(url)||!fs.existsSync(path.join(root,url)))throw Error('Missing or unsupported attachment '+ref);
   media.add(url);
  }else if(!fs.existsSync(path.join(dir,'static',url)))throw Error(file+' links to missing file '+ref);
 }
}
fs.mkdirSync(output,{recursive:true});
const manifest=[];
// The browser-based Pages release uses one directory for all public assets.
const flat=path.basename(output)==='dist-pages';
function write(name,data){
 if(flat){
  const flatten=value=>value.replaceAll('assets/charts/','chart-').replaceAll('covers/','cover-');
  name=flatten(name);
  if(/\.(?:html|js|md|txt)$/.test(name))data=flatten(data.toString());
  if(manifest.includes(name))throw Error('Duplicate release file '+name);
 }
 const target=path.join(output,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,data);manifest.push(name)}
function copyFolder(p,base=''){
 for(const f of fs.readdirSync(p,{withFileTypes:true})){
   if(f.name.startsWith('.'))continue;
   const x=path.join(p,f.name);
   if(f.isDirectory())copyFolder(x,base+f.name+'/');
   if(f.isFile() && (base!=="covers/" || posts.some(p=>p.cover===f.name)))write(base+f.name,fs.readFileSync(x));
 }
}
copyFolder(path.join(dir,'static'));
for(const name of media)write(name,fs.readFileSync(path.join(root,name)));
for(const [name,data] of pages)write(name,data);
if(fs.existsSync(previous))for(const f of JSON.parse(fs.readFileSync(previous,'utf8'))){
 if(!manifest.includes(f)&&/^[\w./-]+$/.test(f)&&!f.includes('..')&&!f.startsWith('/'))fs.rmSync(path.join(output,f),{force:true})
}
fs.writeFileSync(previous,JSON.stringify(manifest));
console.log(cfg.name+': '+posts.length+' posts, '+media.size+' attachments, '+manifest.length+' files in '+output);
