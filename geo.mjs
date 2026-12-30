import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const hash=x=>createHash('sha256').update(x).digest('hex');
const ref=id=>({'@id':id});
const text=s=>s.replace(/<[^>]+>/g,'').replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"').replaceAll('&lt;','<').replaceAll('&gt;','>').trim();
function size(b){
 const tag=b.toString('ascii',12,16);
 if(tag==='VP8 ')return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
 if(tag==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
 if(tag==='VP8L'){const v=b.readUInt32LE(21);return [(v&16383)+1,((v>>>14)&16383)+1]}
 if(b.toString('ascii',1,4)==='PNG')return [b.readUInt32BE(16),b.readUInt32BE(20)];
 if(b[0]===255&&b[1]===216)for(let i=2;i<b.length-9;){
   if([192,193,194,195].includes(b[i+1]))return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];
   i+=2+b.readUInt16BE(i+2);
 }
 const m=b.toString('utf8',0,800).match(/viewBox=["']0 0 ([\d.]+) ([\d.]+)/);
 if(m)return m.slice(1).map(Number);
 throw Error('Cannot read cover dimensions');
}

export function discovery({cfg,site,posts,topics,dir,root,output,pages,postUrl,topicLink,esc}){
 const home=site+'/', base=new URL(home).pathname, state={}, dates={};
 const prev=process.env.PREVIOUS_STATE||path.join(output,'publication.json');
 const old=fs.existsSync(prev)?JSON.parse(fs.readFileSync(prev,'utf8')):{};
 const now=new Date().toISOString().replace(/\.\d{3}Z$/,'Z');
 const today=process.env.RELEASE_DATE||now.slice(0,10);
 function timestamp(day,known){
  const value=known||(day===today?now:day+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/.test(value)||value.slice(0,10)!==day||!Number.isFinite(Date.parse(value)))throw Error('Check ISO timestamp '+value);
  return value;
 }
 const url=f=>home+(f==='index.html'?'':f);
 function record(f,content,initial,explicit){
  const digest=hash(JSON.stringify(content)), prior=old[f];
  const date=prior?.digest===digest?prior.date:explicit||(!prior&&!Object.keys(old).length?initial:today);
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||new Date(date).toISOString().slice(0,10)!==date||date>today||date<initial||date<(prior?.date||''))throw Error('Check published and modified dates for '+f);
  state[f]={date,digest};dates[f]=date;return date;
 }
 for(const p of posts){
  const cover=fs.readFileSync(path.join(dir,'static/covers',p.cover));
  p.size=size(cover);
  const charts=[...new Set([...p.body.matchAll(/\]\((assets\/charts\/[\w.-]+\.svg)/g)].map(m=>m[1]))];
  const data=charts.map(f=>fs.readFileSync(path.join(root,f),'utf8'));
  p.chartText=data.map(svg=>[...svg.split('<g class="compact"')[0].matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m=>text(m[1])).join(' · ')).filter(Boolean);
  p.modified=record(postUrl(p),[p.title,p.description,p.date,p.topic,p.category,p.cover,hash(cover),p.body,data.map(hash),p.updated,p.author],p.date,p.updated);
  const file=postUrl(p),prior=old[file],entry=state[file];
  const unchanged=prior?.digest===entry.digest;
  const initial=cfg.catalog[p.slug]&&p.date===cfg.launch?cfg.launchTime:undefined;
  p.publishedAt=entry.publishedAt=timestamp(p.date,p.publishedAt||prior?.publishedAt||initial);
  const sameDayStart=p.modified===p.date&&(!prior||unchanged)?p.publishedAt:undefined;
  p.modifiedAt=entry.modifiedAt=timestamp(p.modified,p.modifiedAt||(unchanged&&prior.modifiedAt)||sameDayStart);
  if(Date.parse(p.modifiedAt)<Date.parse(p.publishedAt))throw Error('Article modified before publication: '+file);

 }
 const publisher={'@type':'Organization','@id':home+'#publisher',name:cfg.name,url:home,logo:{'@type':'ImageObject','@id':home+'#logo',url:home+'mark.svg',width:48,height:48}};
 const website={'@type':'WebSite','@id':home+'#website',name:cfg.name,url:home,inLanguage:'en',publisher:ref(publisher['@id'])};
 const blog={'@type':'Blog','@id':home+'#blog',name:cfg.name,url:home,description:cfg.description,inLanguage:'en',isPartOf:ref(website['@id']),publisher:ref(publisher['@id'])};
 const author=p=>p.author?{'@type':'Person',name:p.author}:undefined;
 const crumb=(link,parts)=>({'@type':'BreadcrumbList','@id':link+'#breadcrumb',itemListElement:[[cfg.name,home],...parts].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))});
 const list=(id,items)=>({'@type':'ItemList','@id':id,numberOfItems:items.length,itemListElement:items.map(([name,url],i)=>({'@type':'ListItem',position:i+1,name,url}))});
 function schema(file,title,desc,link,p,main){
  if(file==='saved.html')return null;
  const topic=topics.find(t=>topicLink(t)===file);
  const graph=[publisher,website];
  const page={'@type':topic?'CollectionPage':file==='about.html'?'AboutPage':'WebPage','@id':link+'#webpage',name:title,url:link,description:desc,inLanguage:'en',isPartOf:ref(website['@id'])};
  if(!p){
   page.dateModified=record(file,[title,desc,main],cfg.launch);
   if(file==='index.html'){
    graph.push({...blog,blogPost:posts.map(q=>({'@type':'BlogPosting','@id':url(postUrl(q))+'#article',url:url(postUrl(q)),headline:q.title}))});
    page.mainEntity=ref(blog['@id']);
   }else if(topic){
    page.breadcrumb=crumb(link,[[topic,link]]);
    page.mainEntity=list(link+'#items',posts.filter(q=>q.topic===topic).map(q=>[q.title,url(postUrl(q))]));
   }else page.about=ref(publisher['@id']);
  }else{
   graph.push(blog);
   const image={'@type':'ImageObject','@id':link+'#image',url:home+'covers/'+p.cover,width:p.size[0],height:p.size[1]};
   const citation=[...new Set([...p.html.matchAll(/<a\b[^>]*\bhref="(https?:\/\/[^"]+)"/gi)].map(m=>m[1].replaceAll('&amp;','&')))];
   const article={'@type':'BlogPosting','@id':link+'#article',url:link,headline:title,description:desc,mainEntityOfPage:ref(page['@id']),isPartOf:ref(blog['@id']),publisher:ref(publisher['@id']),author:author(p),image,datePublished:p.publishedAt,dateModified:p.modifiedAt,articleSection:p.topic,inLanguage:'en',citation:citation.map(url=>({'@type':'CreativeWork',url}))};
   page.mainEntity=ref(article['@id']); page.breadcrumb=crumb(link,[[p.topic,home+topicLink(p.topic)],[title,link]]);
   const items=p.toc.filter(s=>/^\d+\.\s/.test(s.text));
   if(items.length>1)article.mainEntity=list(link+'#list',items.map(s=>[s.text.replace(/^\d+\.\s/,''),link+'#'+s.id]));
   const faq=p.html.split(/<h2[^>]*>(?:FAQS?|Frequently asked questions)<\/h2>/i)[1]?.split('<h2')[0];
   if(faq){
    const qa=[...faq.matchAll(/<h3[^>]*>([^<]+\?)<\/h3>\s*<p>(.*?)<\/p>(?=\s*(?:<h3|$))/gs)].map(m=>({'@type':'Question',name:text(m[1]),acceptedAnswer:{'@type':'Answer',text:text(m[2])}}));
    if(qa.length)graph.push({'@type':'FAQPage','@id':link+'#faq',mainEntity:qa});
   }
   graph.push(article);
  }
  return {'@context':'https://schema.org','@graph':[...graph,page]};
 }
 function markdown(p,related){
  const body=p.body.replace(/\]\((?!https?:|mailto:|#)([\w./-]+)(?=[#\s)])/g,(_,file)=>']('+home+file.replace(/\.md$/,'.html'));
  const attrs=['# '+p.title,'','Canonical: '+url(postUrl(p)),'Published: '+p.date,'Updated: '+p.modified,'Author: '+(p.author||'No individual byline'),'Publisher: '+cfg.name,'Section: '+p.topic,'Language: en','',body];
  if(p.chartText.length)attrs.push('','## Chart data','',...p.chartText);
  if(related.length)attrs.push('','## Related articles','',...related.map(q=>'- ['+q.title+']('+url(postUrl(q))+')'));
  pages.set(p.slug+'.md',attrs.join('\n')+'\n');
 }
 function finish(){
  const names=['AI Video Guides','AI Tool Comparisons','AI Tool Reviews','Research and Benchmarks'];
  const lines=['# '+cfg.name,'','> '+cfg.description,'','## About','','- [About and methodology]('+home+'about.html)'];
  topics.forEach((t,i)=>lines.push('','## '+names[i],'',...posts.filter(p=>p.topic===t).map(p=>'- ['+p.title+']('+url(postUrl(p))+'): '+p.description+' ([Markdown]('+home+p.slug+'.md))')));
  lines.push('','## Resources','','- [Full text]('+home+'llms-full.txt)','','## RSS Feed','','- [RSS]('+home+'feed.xml)','','## Sitemap','','- [XML sitemap]('+home+'sitemap.xml)','');
  pages.set('llms.txt',lines.join('\n'));
  pages.set('llms-full.txt','# '+cfg.name+'\n\n'+posts.map(p=>pages.get(p.slug+'.md')).join('\n---\n\n'));
  pages.set('publication.json',JSON.stringify(state,null,2)+'\n');
  if(!/^[a-z0-9-]{8,128}$/i.test(cfg.indexNow))throw Error('Invalid IndexNow key');
  pages.set(cfg.indexNow+'.txt',cfg.indexNow);
  for(const [f,html] of pages)if(f.endsWith('.html')){
   const head=f==='index.html'?'<meta name="google-site-verification" content="'+esc(cfg.googleVerification)+'"><meta name="msvalidate.01" content="'+esc(cfg.bingVerification)+'">':'';
   const alternate=pages.has(f.replace(/\.html$/,'.md'))?'<link rel="alternate" type="text/markdown" href="'+url(f).replace(/\.html$/,'.md')+'">':'';
   pages.set(f,html.replaceAll('href="index.html"','href="'+(path.basename(output)==='dist-pages'?base:'./')+'"').replace('</head>',head+alternate+'</head>'));
  }
 }
 return {schema,markdown,finish,dates,base};
}
