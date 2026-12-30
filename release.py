"""AI Cutroom Pages builder and release checks. Python 3.11+, Node 24."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import html, json, os, re, shutil, subprocess, sys, time, xml.etree.ElementTree as XML

repo=Path.cwd()
local=(repo/'frame-index/site.json').is_file()
source=repo/'frame-index' if local else repo
out=repo/'dist-pages'
cfg=json.loads((source/'site.json').read_text())
home=cfg['url'].rstrip('/')+'/'
assert home=='https://hysune.github.io/ai-cutroom/'
key=cfg['indexNow']
statefile=repo/'.prior-publication.json'
queue=repo/'.notify-pages.json'
def log(s):
    line=datetime.now(timezone.utc).isoformat(timespec='seconds')+' '+str(s)
    print(line,flush=True)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:f.write('- '+line+'\n')

def fetch(url,agent='AI-Cutroom-Release/1.0',body=None,expected=None,optional=False):
    for i in range(5):
        try:
            req=Request(url,data=body,headers={'User-Agent':agent,'Cache-Control':'no-cache',**({'Content-Type':'application/json; charset=utf-8'} if body else {})})
            with urlopen(req,timeout=25) as res:
                data=res.read()
                if res.status not in ((200,202) if body else (200,)):raise ValueError(res.status)
                if expected is not None and data!=expected:raise ValueError('Response differs from release')
                if body:log('IndexNow HTTP '+str(res.status))
                return data
        except Exception as e:
            if optional and isinstance(e,HTTPError) and e.code==404:return None
            log(f'{url} attempt {i+1}: {e}')
            if i==4 or (body and isinstance(e,HTTPError) and e.code in (400,403,422)):raise
            time.sleep((20 if isinstance(e,HTTPError) and e.code==429 else 5)*2**i)

def prepare():
    # GitHub web uploads have flat paths. Reconstruct the source tree using an allowlist.
    if not (repo/'build.mjs').is_file():return
    work=repo/'frame-index'
    for d in ('vendor','static/covers'):(work/d).mkdir(exist_ok=True,parents=True)
    (repo/'assets/charts').mkdir(exist_ok=True,parents=True)
    for name in ['build.mjs','geo.mjs','site.json']:shutil.copyfile(name,work/name)
    shutil.copyfile('marked.mjs',work/'vendor/marked.mjs')
    for name in ['style.css','app.js','mark.svg']:shutil.copyfile(name,work/'static'/name)
    for p in repo.glob('cover-*.*'):shutil.copyfile(p,work/'static/covers'/p.name[6:])
    for p in repo.glob('chart-*.svg'):shutil.copyfile(p,repo/'assets/charts'/p.name[6:])

def build():
    prepare()
    prev=fetch(home+'publication.json',optional=True)
    old=json.loads(prev) if prev else {}
    statefile.write_text(json.dumps(old))
    subprocess.run(['node','frame-index/build.mjs'],check=True,env={**os.environ,'BUILD_DIR':'dist-pages','PREVIOUS_STATE':str(statefile)})
    state=json.loads((out/'publication.json').read_text())
    changes=sorted(k for k in set(old)|set(state) if old.get(k,{}).get('digest')!=state.get(k,{}).get('digest'))
    queue.write_text(json.dumps(changes))
    log(f'{len(changes)} changed, added or removed pages')
    validate()

class Page(HTMLParser):
    def __init__(self,s):
        super().__init__()
        self.refs=[]; self.ids=set(); self.links={}; self.meta={}
        self.feed(s)
    def handle_starttag(self,t,a):
        d=dict(a)
        if 'id' in d:self.ids.add(d['id'])
        if t=='link':self.links[d.get('type',d.get('rel'))]=d['href']
        if t=='meta':self.meta[d.get('name')]=d.get('content','')
        for attr in ('href','src'):
            if attr in d:self.refs.append(d[attr])
def public(name):return home+('' if name=='index.html' else name)
def validate():
    state=json.loads((out/'publication.json').read_text())
    tree=XML.parse(out/'sitemap.xml')
    locs=[(x.findtext('{*}loc'),x.findtext('{*}lastmod')) for x in tree.findall('{*}url')]
    assert len(locs)==len(set(k for k,v in locs))==len(state)
    assert dict(locs)=={public(k):v['date'] for k,v in state.items()}
    assert set(state)=={p.name for p in out.glob('*.html')}-{'404.html','saved.html'}
    for k,v in locs:assert date.fromisoformat(v)<=date.today(),v
    rss=[x.text for x in XML.parse(out/'feed.xml').findall('.//item/link')]
    llms=(out/'llms.txt').read_text();full=(out/'llms-full.txt').read_text()
    assert (out/(key+'.txt')).read_text()==key
    pages={p.name:Page(p.read_text()) for p in out.glob('*.html')}
    articles=[]
    for f,doc in pages.items():
        link=public(f)
        src=(out/f).read_text()
        assert 'href="index.html"' not in src and 'localhost:' not in src
        if f=='index.html':
            assert doc.meta['google-site-verification']==cfg['googleVerification']
            assert doc.meta['msvalidate.01']==cfg['bingVerification']
        for v in doc.refs:
            absolute=urljoin(link,v)
            if not absolute.startswith(home):continue
            uri=urlsplit(absolute)
            target=uri.path[len(urlsplit(home).path):] or 'index.html'
            assert (out/target).is_file(),(f,v)
            if uri.fragment and target in pages:assert uri.fragment in pages[target].ids,(f,v)
        if f not in state:
            assert 'noindex' in doc.meta['robots'];continue
        assert doc.links['canonical']==link and doc.links['application/rss+xml']==home+'feed.xml'
        assert set(doc.meta['robots'].split(', '))==set('index follow max-image-preview:large max-snippet:-1 max-video-preview:-1'.split())
        obj=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',src,re.S)[1])
        assert obj['@context']=='https://schema.org'
        types={d['@type']:d for d in obj['@graph']}
        assert {'WebSite','Organization'}<=set(types)
        assert types['Organization']['@id']==home+'#publisher'
        for u in re.findall(r'"(?:@id|url|item)"\s*:\s*"([^"]+)"',json.dumps(obj)):assert u.startswith(('https://','http://')),u
        if f=='index.html':assert 'Blog' in types
        elif f=='about.html':assert 'AboutPage' in types
        elif 'CollectionPage' in types:assert types['CollectionPage']['breadcrumb']['@type']=='BreadcrumbList'
        else:
            a=types['BlogPosting'];articles.append(link)
            assert a['url']==link and a['dateModified'][:10]==dict(locs)[link]
            pub,mod=[datetime.fromisoformat(a[x].replace('Z','+00:00')) for x in ('datePublished','dateModified')]
            assert pub.tzinfo and mod.tzinfo and pub<=mod
            assert a['headline']==html.unescape(re.search('<h1>(.*?)</h1>',src)[1])
            assert a['image']['width']>0 and a['image']['height']>0 and a['image']['url'] in [urljoin(link,x) for x in doc.refs]
            assert types['WebPage']['breadcrumb']['@type']=='BreadcrumbList' and a['publisher']['@id']==home+'#publisher'
            assert '<div class="prose">' in src and '<h2' in src and '<p>' in src
            m=f[:-5]+'.md'
            assert doc.links['text/markdown']==home+m and link in llms and home+m in llms
            md=(out/m).read_text()
            assert md.startswith('# '+a['headline']+'\n') and 'Canonical: '+link in md and md in full
            assert not re.search(r'<(?:html|script|style|nav)\b',md,re.I)
            for dest in re.findall(r'\]\(([^) \n]+)',md):
                if dest.startswith(home):assert (out/dest[len(home):].split('#')[0]).is_file(),dest
    assert sorted(articles)==sorted(rss) and len(rss)==len(list(out.glob('*.md')))
    log(f'Validated {len(locs)} canonical pages, {len(rss)} posts, JSON-LD, RSS, sitemap, Markdown, alternate links and internal references')

def online(monitor=False):
    if monitor:
        state=json.loads(fetch(home+'publication.json'))
        names=[*state,'sitemap.xml','llms.txt','llms-full.txt','feed.xml','publication.json',key+'.txt']
        names+=[urlsplit(t.text).path.split('/')[-1][:-5]+'.md' for t in XML.fromstring(fetch(home+'feed.xml')).findall('.//item/link')]
    else:names=[p.name for p in out.iterdir() if not p.name.startswith('.')]
    def read(name):
        content=fetch(public(name),expected=None if monitor else (out/name).read_bytes())
        assert content and (not name.endswith('.md') or content.startswith(b'# ')),name
        if monitor:(out/name).write_bytes(content)
    out.mkdir(exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as pool:list(pool.map(read,names))
    if monitor:
        targets=set(['saved.html','404.html','search-index.js'])
        for f in out.glob('*.html'):
            for x in Page(f.read_text()).refs:
                if re.fullmatch(r'[\w.-]+\.(?:css|js|webp|svg|png|jpe?g)(?:#full)?',x):targets.add(x.split('#')[0])
        with ThreadPoolExecutor(max_workers=5) as pool:list(pool.map(read,targets))
        validate()
    assert home.encode()+b'sitemap.xml' in fetch(urljoin(home,'/robots.txt'))
    first=XML.parse(out/'feed.xml').findtext('.//item/link')
    assert first.startswith(home)
    for agent in ['OAI-SearchBot','Claude-SearchBot','PerplexityBot']:
        assert b'<div class="prose">' in fetch(first,'AI-Cutroom-Compatibility-Check/1.0 '+agent)
    log(f'{len(names)} published files checked. Static article accessible with three test user agents.')
def notify():
    changes=json.loads(queue.read_text())
    if not changes:return log('No content changes to submit')
    for f in changes:
        assert re.fullmatch(r'[a-z0-9-]+\.html',f) and f not in ('saved.html','404.html')
    loc=home+key+'.txt'
    fetch(loc,expected=key.encode())
    for i in range(0,len(changes),1000):
        urls=[public(f) for f in changes[i:i+1000]]
        for u in urls:log('IndexNow '+u)
        fetch('https://api.indexnow.org/indexnow',body=json.dumps(dict(host=urlsplit(home).hostname,key=key,keyLocation=loc,urlList=urls)).encode())
if __name__=='__main__':
    for arg in sys.argv[1:]:
        {'build':build,'validate':validate,'online':online,'notify':notify,'monitor':lambda:online(True)}[arg]()
