#!/usr/bin/env python3
"""Regenerate the static pages: python3 build.py. No dependencies."""
from pathlib import Path
from datetime import date
import json, html, re
ROOT=Path(__file__).resolve().parent
D=json.loads((ROOT/'site-data.json').read_text(encoding='utf-8'))
def e(s): return html.escape(str(s),quote=True)
def link(url,label): return f'<a href="{e(url)}">{e(label)}</a>'
NAV=[('index.html','Home'),('paper.html','Papers'),('grants.html','Grants'),('group.html','Group'),('teaching.html','Teaching'),('time-markets.html','Time & Markets')]
def page(file,title,body):
    holiday_css='<link rel="stylesheet" href="assets/celebrations.css?v=20261203-days">' if file=='time-markets.html' else ''
    market_js='<script defer src="assets/market-widget.js?v=20261203-expanded"></script>' if file=='time-markets.html' else ''
    calendar_js='<script defer src="assets/holiday-clock.js?v=20261203-days"></script>' if file=='time-markets.html' else ''
    sector_assets='<link rel="stylesheet" href="assets/sector-watch.css?v=1"><script defer src="assets/sector-watch.js?v=1"></script>' if file=='time-markets.html' else ''
    body_class=' class="sector-page"' if file=='time-markets.html' else ''
    nav=''.join(f'<a href="{f}"'+(' aria-current="page"' if file==f else '')+f'>{e(t)}</a>' for f,t in NAV)
    # Preserve links to the original homepage widgets, including shared bookmarks.
    legacy_links = ("<script>if (['#new-year-countdowns','#new-year-heading','#market-heading',"
                    "'#market-group-cn','#market-group-us','#market-group-kr'].includes(location.hash)) "
                    "location.replace('time-markets.html'+location.hash);</script>") if file=='index.html' else ''
    updated=D.get('page_updated',{}).get(file,D['updated'])
    out=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Jun Jin (金君), School of Mathematical Sciences, Yangzhou University. Statistical machine learning, federated learning, distributed statistical inference, generative modelling, and image and spatiotemporal data analysis."><meta name="theme-color" content="#527bbd"><title>{e(title)} | Jun Jin</title><link rel="icon" href="assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="assets/style.css?v=20261203-time-markets">{legacy_links}{holiday_css}{sector_assets}{calendar_js}{market_js}<script defer src="assets/site-enhancements.js?v=20261203-festivals"></script></head>
<body{body_class}><a class="skip" href="#main">Skip to content</a><div class="layout"><aside class="menu"><div class="menu-name">{e(D['name'])}</div><nav aria-label="Main navigation">{nav}</nav><div class="menu-note">金君<br>Yangzhou University</div></aside><main class="content" id="main"><div class="toptitle"><h1>{e(title)}</h1></div>{body}<footer class="footer">Page updated {e(updated)}. &nbsp; {link(D['official_homepage'],'Official faculty profile')} · {link(D['github'],'GitHub')}<div class="visitor-count" aria-live="polite"><span id="busuanzi_container_site_pv" style="display:none">Website views · 网站浏览量：<strong id="busuanzi_value_site_pv"></strong></span><span id="visitor-count-fallback">Website views · 网站浏览量：正在加载</span></div></footer></main></div></body></html>
'''
    (ROOT/file).write_text(out,encoding='utf-8')
def author_line(authors):
    parts=re.split(r'(，|,\s*)', authors)
    for i in range(0,len(parts),2):
        entry=parts[i]
        name=entry.rstrip('#*')
        marks=entry[len(name):]
        is_self=name in (D['name'],D['name_cn'])
        parts[i]=f'<strong>{e(name)}</strong>' if is_self else e(name)
        if '#' in marks:
            parts[i]+='<sup title="Student author">#</sup>'
        if is_self and '*' in marks:
            parts[i]+='<sup title="Corresponding author">*</sup>'
    return ''.join(parts)

# The edition is fixed across years. Stable sorting preserves the listed order within a zone.
cas=D['cas_partitions']
zones={journal:record['zone'] for journal,record in cas['journals'].items()}
if not all(type(z) is int and 1 <= z <= 4 for z in zones.values()):
    raise ValueError('CAS major-category zones must be integers from 1 to 4')

def pubs(items, prefix=''):
    entries=[]
    for p in sorted(items,key=lambda p: (-p['year'], zones.get(p['venue'],5))):
        meta=f'{p["venue"]}, {p["year"]}' + (f', {p["volume"]}' if p['volume'] else '') + '.'
        if p.get('status'):
            meta+=f' {p["status"]}.'
        if p['venue'] in zones:
            meta+=f' · CAS Zone {zones[p["venue"]]}'
        links=link('https://doi.org/'+p['doi'],'DOI: '+p['doi']) if p['doi'] else ''
        link_html=f'<div class="publication-links">{links}</div>' if links else ''
        entries.append(f'<li id="{e(prefix+p["id"])}"><div class="publication-title">{e(p["title"])}</div><div class="authors">{author_line(p["authors"])}</div><div class="publication-meta">{e(meta)}</div>{link_html}</li>')
    return '<ul class="publications">'+''.join(entries)+'</ul>'
def review_entries(items, prefix=''):
    entries=[]
    for r in items:
        book=r['reviewed_book']
        entries.append(f'''<li id="{e(prefix+r['id'])}"><div class="publication-title">Book review: {e(r['title'])}.</div><div class="authors">{author_line(r['authors'])}</div><div class="publication-meta">{e(r['venue'])}, {r['year']}. {e(r['status'])}.</div><div class="publication-links">{link('https://doi.org/'+r['doi'],'DOI: '+r['doi'])}</div><p class="quiet">Reviewed book: <cite>{e(book['title'])}</cite>, edited by {e(book['editors'])}. {e(book['publisher'])}, {book['year']}. {book['pages']} pages. ISBN: {e(book['isbn'])}.</p></li>''')
    return '<ul class="publications">'+''.join(entries)+'</ul>' if entries else ''
interest='<ul class="interest-list">'+''.join(f'<li>{e(x["en"])} <span lang="zh-CN">· {e(x["cn"])}</span></li>' for x in D['interests'])+'</ul>'
home=f'''<section class="intro" aria-label="Profile"><img class="portrait" src="{e(D['portrait'])}" alt="Portrait of Jun Jin" width="350" height="421"><div><p>My name is Jun Jin (金君). I am a lecturer and master's supervisor at the School of Mathematical Sciences, Yangzhou University.</p><p lang="zh-CN">扬州大学数学科学学院 · 讲师 · 硕士生导师</p><p>E-mail: {link('mailto:'+D['email'],D['email'])}<br>{link(D['official_homepage'],'Yangzhou University faculty profile')}<br>{link(D['github'],'GitHub')}</p><p>Office: {e(D['office'])}</p><h2>Research interests</h2><p>My research interests include:</p>{interest}<div class="invite"><p>I welcome inquiries about graduate study and research collaboration in statistics and machine learning. I do not accept international students.</p><p lang="zh-CN">欢迎对统计学与机器学习感兴趣的同学交流，也欢迎开展科研合作。不接受国际学生。</p></div></div></section>'''
# Use the same calendar for the static date labels and the live counters.
calendar=json.loads((ROOT/'assets/festival-dates.json').read_text(encoding='utf-8'))
snapshot=date.fromisoformat(D['updated'])
festivals=[
    ('solar','元旦','NEW YEAR’S DAY','01-01','弦歌不辍，学海长春','元旦快乐，万事顺意！'),
    ('lunar','春节','LUNAR NEW YEAR',None,'岁序呈祥，诸事顺遂','新春快乐，阖家幸福！'),
    ('qingming','清明节','QINGMING',None,'细雨润青山，春风寄遥思','清明寄思，慎终追远'),
    ('labor','劳动节','LABOUR DAY','05-01','耕耘有时，收获有期','劳动节快乐！'),
    ('dragon','端午节','DRAGON BOAT FESTIVAL',None,'艾叶浮香，兰舟竞渡','粽叶飘香，端午安康！'),
    ('midautumn','中秋节','MID-AUTUMN FESTIVAL',None,'海上生明月，天涯共此时','月圆人团圆，中秋快乐！'),
    ('national','国庆节','NATIONAL DAY','10-01','山河锦绣，国泰民安','国庆快乐，山河长安！')
]
def snapshot_date(kind, fixed):
    for year in [snapshot.year, snapshot.year+1]:
        month_day=fixed or calendar[str(year)][kind]
        dt=date.fromisoformat(f'{year}-{month_day}')
        if dt>=snapshot: return dt
    raise ValueError(f'Missing festival date for {kind}')
countdowns='<section class="new-year-section" id="new-year-countdowns" aria-labelledby="new-year-heading"><h2 id="new-year-heading">Holiday countdowns · 重要节日倒计时</h2><p class="holiday-zone">按节日先后排列 · 剩余天数按北京时间每日零点更新</p><div class="countdown-grid">'
for kind,name,english,fixed,message,greeting in sorted(festivals,key=lambda festival:snapshot_date(festival[0],festival[3])):
    dt=snapshot_date(kind,fixed); title=name+'倒计时'
    countdowns+=f'<article class="countdown-card {kind}" data-countdown="{kind}" data-greeting="{e(greeting)}" aria-label="{title}"><span class="holiday-kicker"><span data-year>{dt.year}</span> · {e(english)}</span><h3>{title}</h3><time class="holiday-date" datetime="{dt}">{dt:%Y.%m.%d}</time><p class="countdown-days" data-days-display role="timer" lang="zh-CN">— 天</p><p data-message>{e(message)}</p></article>'
countdowns+='</div><noscript><p class="countdown-noscript">启用 JavaScript 后可查看距离各节日还有多少天。</p></noscript></section>'
countdowns+='<script type="application/json" id="festival-calendar">'+json.dumps(calendar,separators=(',',':'))+'</script>'
# Indicators use named exchange-traded products; quote links and fund documents remain accessible without JS.
sector_funds=json.loads((ROOT/'sector-funds.json').read_text(encoding='utf-8'))
sectors='<section id="sector-watch" class="sector-watch" aria-labelledby="sector-heading" lang="zh-CN"><div class="sector-heading"><h2 id="sector-heading"><span lang="en">Sector Watch</span> · 产业晴雨表</h2><button id="sector-refresh" type="button" aria-label="刷新产业行情">刷新</button></div><p class="sector-intro">观察沪深与美股上市基金的涨跌。百分比为基金市价相对前收盘的变化，点击基金名称可查看行情。</p><div class="sector-grid">'
product_links=[]
for fund in sector_funds:
    symbol=fund['symbol']; code=symbol[2:]; venue={'sh':'沪市','sz':'深市','us':'美股'}[symbol[:2]]
    zone='America/New_York' if symbol.startswith('us') else 'Asia/Shanghai'
    short_name=f'{venue} · {fund["label"]} {code}'
    sectors+=f'<article class="sector-card" data-sector="{e(fund["key"])}" data-sector-symbol="{e(symbol)}" data-sector-zone="{zone}" data-direction="unknown"><div class="sector-title"><h3>{e(fund["name"])}</h3><strong data-sector-change>—</strong></div><a class="sector-benchmark" href="https://gu.qq.com/{e(symbol)}" target="_blank" rel="noopener" title="{e(fund["instrument"])}">{e(short_name)}</a><p data-sector-asof>等待报价</p></article>'
    product_links.append('<li>'+link(fund['source'],f'{code} · {fund["instrument"]}')+'</li>')
sectors+='</div><p id="sector-status" role="status" aria-live="polite">正在读取产业行情…</p><p class="sector-note">行情来自腾讯财经，每 60 秒刷新，可能延迟；休市时保留最近报价。各卡标注交易地时间。</p><details class="sector-details"><summary>指标说明与基金资料</summary><p>每个主题选取一只交易所上市产品作参考，不是整个行业的统一指数，也不是微信小程序的原始数据。光通信基金涵盖 CPO 以外的光学技术；铜矿企业股价不同于铜价；原油与天然气使用期货基金，不是现货价。</p><ul>'+''.join(product_links)+'</ul></details><noscript><p class="sector-note">启用 JavaScript 可查看涨跌幅，也可直接点击基金名称。</p></noscript></section>'
markets='''<section class="market-section" id="market-indices" aria-labelledby="market-heading"><div class="market-heading"><h2 id="market-heading">Markets · 股市指数</h2><button type="button" id="market-refresh" aria-label="刷新指数行情">刷新</button></div><p class="market-note">每30秒自动刷新 · 行情可能延迟</p><div class="market-list">'''
market_groups=[
    ('cn','A股',[
        ('shanghai','上证指数','SSE Composite','sh000001'),
        ('shenzhen','深证成指','Shenzhen Component','sz399001'),
        ('star','科创综指','STAR Composite · 000680','sh000680'),
        ('chinext','创业板指','ChiNext · 399006','sz399006')
    ]),
    ('us','美股 · 三大指数与科技股代表',[
        ('dow','道琼斯工业平均指数','Dow Jones Industrial Average','us.DJI'),
        ('sp500','标普500','S&P 500','us.INX'),
        ('nasdaq','纳斯达克综合指数','Nasdaq Composite','us.IXIC'),
        ('nasdaq100','纳斯达克100','科技股代表 · Nasdaq-100','us.NDX')
    ]),
    ('kr','韩股',[
        ('kospi','KOSPI综合指数','Korea Composite Stock Price Index','')
    ])
]
for group_id,group_name,items in market_groups:
    markets+=f'<h3 class="market-group-title" id="market-group-{group_id}">{group_name}</h3>'
    for key,name,label,symbol in items:
        url='https://gu.qq.com/'+symbol if symbol else 'https://stock.naver.com/domestic/index/KOSPI'
        source='腾讯财经' if symbol else 'NAVER证券'
        markets+=f'''<article class="market-card" data-market="{key}" data-market-symbol="{symbol}" aria-label="{name}行情"><div class="market-card-header"><a href="{url}" target="_blank" rel="noopener">{name}</a><span data-market-state>连接中</span></div><div class="market-label">{e(label)}</div><div class="market-values"><strong data-market-price>—</strong><span data-market-change>—</span></div><p class="market-asof" data-market-asof>等待数据源报价时间</p><div class="market-source">来源：{source}</div></article>'''
markets+='''</div><p class="market-note" id="market-status" role="status">正在连接行情…</p><p class="market-note">涨跌相对前收盘。休市时显示最近报价；时间以各卡片标注时区为准。</p><noscript><p class="market-note">启用 JavaScript 后可查看自动更新的行情，或点击指数名称查看。</p></noscript></section>'''

for key,label in [('education','Education'),('experience','Experience')]:
    home+=f'<h2>{label}</h2>'+''.join(f'<p><strong>{e(x["institution"])}</strong><br>{e(x["detail"])}</p>' for x in D[key])
home+='<h2>Research overview</h2><p>My research spans statistical machine learning, federated learning, distributed statistical inference, generative modelling, and image and spatiotemporal data analysis.</p><h2 id="academic-service">Academic service</h2>'
if D.get('editorial_service'):
    home+='<h3>Editorial service</h3><ul>'+''.join(
        f'<li>{e(item["role"])}, {link(item["url"],item["journal"])} (since <time datetime="{e(item["start"])}">{e(item["start_label"])}</time>).</li>'
        for item in D['editorial_service']
    )+'</ul>'
home+='<h3 id="peer-review">Peer review</h3><p>Reviewer for '+', '.join(e(x) for x in D['service'])+', among other journals.</p>'
if D['news']: home+='<h2>News</h2><ul>'+''.join(f'<li>{e(x)}</li>' for x in D['news'])+'</ul>'
page('index.html',D['name']+' ['+D['name_cn']+']',home)
papers=(f'<p class="quiet">Within each year, research articles are listed by CAS journal zone '
        f'({e(cas["edition"])}, {e(cas["classification"])}), from 1 to 4. Articles without a verified zone and book reviews follow.</p>'
        '<p class="quiet">* Jun Jin as corresponding author · # Student author</p>')
for year in sorted({p['year'] for p in D['publications'] if not 2017 <= p['year'] <= 2020} | {r['year'] for r in D.get('book_reviews',[])},reverse=True):
    papers+=f'<h2>{year}</h2>'+pubs([p for p in D['publications'] if p['year']==year])+review_entries([r for r in D.get('book_reviews',[]) if r['year']==year])
early=sorted([p for p in D['publications'] if 2017 <= p['year'] <= 2020],key=lambda p:p['year'],reverse=True)
if early:
    papers+='<h2>2017–2020</h2>'+pubs(early)
page('paper.html','Selected publications',papers)
review_items=D.get('book_reviews',[])
review_destination='paper.html'+('#'+review_items[0]['id'] if review_items else '')
(ROOT/'book_reviews.html').write_text(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Book Reviews | Jun Jin</title><meta http-equiv="refresh" content="0; url={e(review_destination)}"><link rel="canonical" href="https://junjin17116.github.io/{e(review_destination)}"></head><body><p>Book Reviews: {link(review_destination,'view in Papers')}.</p></body></html>
''',encoding='utf-8')
grants='<p>My research focuses on statistical machine learning, federated learning, distributed statistical inference, generative modelling, and image and spatiotemporal data analysis.</p>'
if D['grants']: grants+='<h2>Research grants</h2><ul>'+''.join(f'<li>{e(x)}</li>' for x in D['grants'])+'</ul>'
grants+='<h2>Funding information</h2><p>For current research grant details, please refer to my '+link(D['official_homepage'],'official faculty profile')+'.</p><h2>Research collaboration</h2><p>I welcome collaboration in statistical machine learning, federated learning, distributed statistical inference, generative modelling, and image and spatiotemporal data analysis.</p><p>Contact: '+link('mailto:'+D['email'],D['email'])+'</p>'
page('grants.html','Grants',grants)
group='<h2>Graduate supervision</h2><p>I supervise master\'s students at the School of Mathematical Sciences, Yangzhou University.</p><p lang="zh-CN">欢迎对统计学理论、统计计算、机器学习和空间与图像数据分析感兴趣的同学联系交流。</p><h2>Research areas</h2>'+interest
if D['students']: group+='<h2>Current students · 在读学生</h2><ul>'+''.join(f'<li>{e(x)}</li>' for x in D['students'])+'</ul>'
group+='<h2>Contact</h2><p>For supervision and research inquiries, please email '+link('mailto:'+D['email'],D['email'])+'.</p><p>'+link(D['official_homepage'],'Official faculty profile and supervision information')+'</p>'
page('group.html','Group',group)
teaching='<h2>Teaching and learning</h2><p>My teaching and academic interests centre on statistical modelling, regression analysis, statistical inference, and statistical learning.</p><h2>Regression analysis</h2><p>Topics include least-squares estimation, projection matrices, analysis of variance, coefficient tests, model diagnostics, and prediction.</p>'
if D['courses']: teaching+='<h2>Courses</h2><ul>'+''.join(f'<li>{e(x)}</li>' for x in D['courses'])+'</ul>'
teaching+='<h2>Course information</h2><p>For formal course listings and current teaching arrangements, please see my '+link(D['official_homepage'],'official faculty profile')+'.</p><p>For academic questions, contact '+link('mailto:'+D['email'],D['email'])+'.</p>'
page('teaching.html','Teaching',teaching)
page('time-markets.html','Time & Markets · 时序与行情','<div class="time-markets"><div class="time-market-panels">'+countdowns+sectors+markets+'</div></div>')
print('Generated 6 static pages and 1 redirect.')


