"""The gallery page: every screen, at three widths, in two languages, with any shop color."""
from html import escape
import json

GROUPS = [('store', 'الزبون', 'ثلاث شاشات: المنتجات، المنتج، السلة. ثم رسالة الواتساب.'), ('cats', 'أقسام المتجر', 'صف واحد من الصور فوق المنتجات.'), ('access', 'الإعداد والدخول', 'أول تشغيل واختيار اللغة، والدخول بحساب Google، والصفحة غير الموجودة.'),
          ('orders', 'الطلبات', 'من الرابط أو يدوياً أو بيع مباشر، كلها من شاشة واحدة.'), ('products', 'المنتجات والمخزون', 'المنتج وقيوده وملصقاته، والمسح بالكاميرا.'), ('admincats', 'إدارة الأقسام', 'للرئيسي فقط، من صفحة المنتجات.'), ('manage', 'التقارير والمستخدمون والإعدادات', 'للرئيسي، إلا إعدادات الموظف نفسه.')]
CSS = '''
body{background:#e9ebee}.g-top{position:sticky;top:0;z-index:5;background:#fff;border-block-end:1px solid var(--color-line)}
.g-top .in{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;padding:10px 20px}.g-top b{font-size:18px;margin-inline-end:auto}
.seg{display:flex;align-items:center;gap:4px;background:var(--color-fill);border-radius:12px;padding:3px}.seg button{min-height:40px;padding-inline:12px;border-radius:9px;font-weight:600;font-size:15px}.seg button[aria-pressed=true]{background:#fff;box-shadow:0 1px 3px rgb(0 0 0/.2)}
.seg .sw{width:34px;min-height:34px;padding:0;display:grid;place-items:center}.seg i{width:20px;height:20px;border-radius:50%}
.g{width:100%;max-width:1500px;margin-inline:auto;padding:28px 20px 80px}.g>p{max-width:60ch}.g section{margin-block-start:52px}.g h2{font-size:26px}.g section>p{color:var(--color-muted);margin-block-end:20px}
.cards{display:grid;gap:32px 20px;align-items:start}.cards[data-w="375"]{grid-template-columns:repeat(auto-fill,minmax(210px,1fr))}.cards[data-w="768"]{grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))}.cards[data-w="1280"]{grid-template-columns:repeat(auto-fill,minmax(min(430px,100%),1fr))}
.card button{display:block;width:100%}.shot{position:relative;overflow:hidden;border-radius:14px;background:#fff;border:1px solid #cfd3d9;display:block}.shot iframe{border:0;transform-origin:0 0;position:absolute;left:0;top:0;pointer-events:none}
.card h3{font-size:16px;margin-block-start:10px}.card p{font-size:14px;color:var(--color-muted);line-height:1.6}
.viewer{position:fixed;inset:0;z-index:10;background:#cfd3d9;display:flex;flex-direction:column}.viewer .in{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 16px;background:#fff}.viewer .in b{margin-inline-end:auto}
.stage{flex:1;overflow:hidden;position:relative}.stage iframe{border:0;background:#fff;position:absolute;top:0;transform-origin:0 0;box-shadow:0 0 0 1px #aab0b9}
.viewer p{padding:8px 16px;background:#fff;font-size:14px;color:var(--color-muted)}
@media(max-width:600px){.g-top .in{padding:8px 12px}.g-top b{width:100%}.seg button{padding-inline:9px;font-size:14px}}
'''
JS = '''
const S=SCREENS_DATA,$=s=>document.querySelector(s),st={lang:'ar',w:375,accent:''};
const H={375:760,768:1000,1280:860};let at=-1;
const q=()=>'?lang='+st.lang+(st.accent?'&accent='+st.accent:''),url=s=>'screens/'+s.file+'.html'+q()+(s.role?'&role='+s.role:''),by=id=>S.find(s=>s.id===id);
const fit=()=>{for(const b of document.querySelectorAll('.shot')){const k=b.clientWidth/st.w,f=b.firstElementChild;b.style.height=H[st.w]*k+'px';f.style.cssText=`width:${st.w}px;height:${H[st.w]}px;transform:scale(${k})`}
 if(at>=0){const g=$('.stage'),f=g.firstElementChild,k=Math.min(1,g.clientWidth/st.w);f.style.cssText=`width:${st.w}px;height:${g.clientHeight/k}px;transform:scale(${k});left:${(g.clientWidth-st.w*k)/2}px`}};
const paint=reload=>{for(const b of document.querySelectorAll('[data-set]')){const[k,v]=b.dataset.set.split('=');b.setAttribute('aria-pressed',String(st[k])===v)}
 document.querySelectorAll('.cards').forEach(c=>c.dataset.w=st.w);if(reload){for(const f of document.querySelectorAll('.shot iframe'))f.src=url(by(f.dataset.f));if(at>=0)show(at)}fit()};
const show=i=>{at=(i+S.length)%S.length;const s=S[at];$('.viewer').hidden=false;$('#vt').textContent=s.title;$('#vb').textContent=s.blurb;$('#va').href=url(s);
 const f=document.createElement('iframe');f.title=s.title;f.src=url(s);
 f.onload=()=>{try{const l=f.contentWindow.location,n=l.pathname.split('/').pop().replace('.html',''),r=new URLSearchParams(l.search).get('role');let j=S.findIndex(x=>x.file===n&&(x.role||null)===r);if(j<0)j=S.findIndex(x=>x.file===n);if(j>=0){at=j;$('#vt').textContent=S[j].title;$('#vb').textContent=S[j].blurb;$('#va').href=l.href;history.replaceState(0,'','#'+S[j].id);fit()}}catch{}};
 $('.stage').replaceChildren(f);history.replaceState(0,'','#'+s.id);document.body.style.overflow='hidden';fit()};
const hide=()=>{at=-1;$('.viewer').hidden=true;document.body.style.overflow='';history.replaceState(0,'','#')};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.set){const[k,v]=b.dataset.set.split('=');st[k]=k==='w'?+v:v;paint(k!=='w')}
 if(b.dataset.open)show(S.findIndex(s=>s.id===b.dataset.open));if(b.id==='next')show(at+1);if(b.id==='prev')show(at-1);if(b.id==='close')hide()});
document.addEventListener('keydown',e=>{if(at>=0&&e.key==='Escape')hide()});new ResizeObserver(fit).observe(document.body);
const jump=()=>{const i=S.findIndex(s=>s.id===location.hash.slice(1));if(i>=0)show(i);else if(at>=0)hide()};addEventListener('hashchange',jump);paint(false);jump();
'''


def seg(name, options):
    return '<div class="seg">' + ''.join(f'<button type="button" data-set="{name}={v}">{label}</button>' for v, label in options) + '</div>'


def write_gallery(root, screens):
    widths = seg('w', [(375, 'هاتف'), (768, 'تابلت'), (1280, 'حاسوب')])
    langs = seg('lang', [('ar', 'العربية'), ('en', 'English')])
    colors = '<div class="seg" aria-label="لون المحل">' + ''.join(f'<button type="button" class="sw" data-set="accent={a}" aria-label="لون {i + 1}"><i style="background:#{a or "1746c7"}"></i></button>' for i, a in enumerate(['', '0b6b57', 'b3261e', '9a4a00', '7a2fb5', '14161a'])) + '</div>'
    body = ''
    for key, title, about in GROUPS:
        cards = ''.join(f'<article class="card"><button type="button" data-open="{s["id"]}" aria-label="{escape(s["title"])}"><span class="shot"><iframe loading="lazy" tabindex="-1" title="{escape(s["title"])}" data-f="{s["id"]}" src="screens/{s["file"]}.html?lang=ar{"&amp;role=sales" if "role" in s else ""}"></iframe></span></button><h3>{escape(s["title"])}</h3><p>{escape(s["blurb"])}</p></article>' for s in screens if s['group'] == key)
        body += f'<section id="g-{key}"><h2>{title}</h2><p>{about}</p><div class="cards" data-w="375">{cards}</div></section>'
    data = json.dumps(screens, ensure_ascii=False)
    (root / 'index.html').write_text(f'''<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تصميم نظام المحل</title><link rel="stylesheet" href="assets/shop.css"><style>{CSS}</style></head>
<body><header class="g-top"><div class="in"><b>تصميم نظام المحل</b>{widths}{langs}{colors}</div></header>
<main class="g"><p>{len(screens)} شاشة تُضغط وتنتقل بينها. افتح أي شاشة ثم بدّل العرض واللغة واللون من الأعلى. الأسماء والأرقام أمثلة. القرارات في <a href="README.md" style="text-decoration:underline">README</a>.</p>{body}</main>
<div class="viewer" hidden><div class="in"><button type="button" class="btn" id="close">إغلاق</button><b id="vt"></b>{widths}{langs}{colors}<button type="button" class="btn" id="prev">السابقة</button><button type="button" class="btn" id="next">التالية</button><a class="btn" id="va" target="_blank" rel="noopener">وحدها</a></div><div class="stage"></div><p id="vb"></p></div>
<script>{JS.replace('SCREENS_DATA', data)}</script></body></html>
''', encoding='utf-8')
