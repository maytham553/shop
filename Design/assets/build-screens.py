#!/usr/bin/env python3
"""Build every screen, the gallery and locales.js.

Edit here (screens), in kit.py (shared pieces), shop.css, or locales/*.json. Never edit screens/ or index.html.
Run:  python3 assets/build-screens.py
"""
from gallery import write_gallery
from kit import *
from kit import order_no, as_sales

# ── sample goods ───────────────────────────────────────────────────────────────
WATCH, CABLE, HEAD, BUDS = 'ساعة ذكية', 'كيبل USB-C', 'سماعة رأس لاسلكية', 'سماعة أذن لاسلكية'
P128, P256 = 'هاتف ذكي 128GB', 'هاتف ذكي 256GB'
# name, picture, price, stock, wholesale
GOODS = [
    (WATCH, 'watch-black', 85000, 15, 63000), (HEAD, 'headphones-black', 45000, 9, 31000), (P128, 'phone-blue', 410000, 6, 372000), (P256, 'phone-black', 480000, 4, 436000),
    (BUDS, 'earbuds-white', 30000, 12, 19500), (CABLE, 'cable-black', 5000, 64, 2500), ('شاحن سريع 65W', 'charger-white', 18000, 2, 11000), ('بطارية متنقلة 20000mAh', 'powerbank-black', 28000, 7, 18500),
    ('مكبّر صوت محمول', 'speaker-blue', 40000, 0, 27000), ('لوحة مفاتيح لاسلكية', 'keyboard-black', 35000, 5, 23000), ('ماوس لاسلكي', 'mouse-white', 12000, 21, 6500), ('حامل هاتف للسيارة', 'holder-black', 8000, 1, 4000),
]
COLORS = [('black', 'أسود', 'watch-black'), ('silver', 'فضي', 'watch-silver'), ('rose', 'وردي', 'watch-rose')]
STOCK = {'black': {'41': 4, '45': 0}, 'silver': {'41': 2, '45': 5}, 'rose': {'41': 3, '45': 1}}
VARIANTS = [(f'{name} · {size}', pic, STOCK[key][size]) for key, name, pic in COLORS for size in ('41', '45')]
LINK = 'https://shop.example/admin/new?c=k7x2m9q4t8wz&i=57x1,61x2'


def pic(name, cls='pic'):
    return f'<img class="{cls}" src="{IMG}/{name}.svg" alt="" width="400" height="400">'


def thumb(name, cls='thumb'):
    """The picture of a product, or the general drawing for a service."""
    return pic(name, cls) if name else f'<span class="{cls} empty">{ico("picture")}</span>'


def tile(name, image, price, stock, _=0):
    dim = '' if stock else ' dim'
    href = 'product-out' if not stock else 'product' if name == WATCH else 'product-simple'
    return f'<a class="tile" href="{href}.html">{pic(image, "pic" + dim)}{c(name, "name")}' + (money(price, 'price') if stock else f'<span class="line wrapx xs">{money(price, "price muted")}{t("store.out", cls="badge bad")}</span>') + '</a>'


def tiles(goods): return '<div class="grid">' + ''.join(tile(*g) for g in goods) + '</div>'


FEE = 6000  # delivery: goes to the delivery company, so never in sales or profit
ABOUT = 'تقيس النبض وتعدّ الخطوات، وتعرض إشعارات الهاتف.\nالبطارية تكفي يومين تقريباً. مقاومة لرذاذ الماء.'


# ── customer ───────────────────────────────────────────────────────────────────
store('products', 'المنتجات', 'الصورة والاسم والسعر فقط. ما نفد يبقى ظاهراً وباهتاً.', tiles(GOODS), 3)
store('products-loading', 'تحميل', 'الصفحة تصل جاهزة من السيرفر، فيظهر هذا عند البحث فقط.', '<div class="grid">' + '<div class="tile"><div class="pic sk"></div><div class="sk t"></div><div class="sk t" style="width:50%"></div></div>' * 10 + '</div>', 3)
store('products-error', 'خطأ في الاتصال', 'الخطأ نفسه وزر المحاولة نفسه في كل شاشات الزبون.', state('offline', 'error.title', 'error.body', btn('retry', 'products.html', 'primary')), 3)
store('products-empty', 'متجر بلا منتجات', 'بعد الإعداد وقبل إضافة أول منتج.', state('store', 'store.empty', 'store.empty.body'), 0, find=False)
plain_page('store-closed', 'المتجر قبل الإعداد', 'store', 'ما يراه الزبون إذا فتح الرابط قبل أن يكمل المالك الإعداد الأول.', state('store', 'store.closed', 'store.closed.body'))


# ── categories ─────────────────────────────────────────────────────────────────
class Cat:
    """A sample category. count is its own products. total adds those of the categories inside it, as the customer sees them."""
    all = []

    def __init__(self, name, count, inside=(), link=None):
        self.name, self.count, self.inside, self.link, self.up = name, count, list(inside), link, None
        self.id = len(Cat.all) + 1
        Cat.all.append(self)
        for x in self.inside:
            x.up = self

    total = property(lambda self: self.count + sum(x.total for x in self.inside))
    path = property(lambda self: (self.up.path if self.up else []) + [self])


EAR = Cat('سماعات أذن', 12, link=3)
PHONES = Cat('سماعات', 0, [Cat('سماعات رأس', 1, link=3), EAR], link=2)
AUDIO = Cat('صوتيات', 0, [PHONES, Cat('مكبّرات صوت', 1, link=2)], link=1)
CATS = [
    AUDIO, Cat('الهواتف والأجهزة اللوحية', 2, [Cat('هواتف ذكية', 14), Cat('أجهزة لوحية', 6), Cat('قطع غيار الهواتف والأجهزة اللوحية القديمة والحديثة', 9)]), Cat('ساعات', 5),
    Cat('شواحن وكيابل', 1, [Cat('شواحن جدارية', 7), Cat('شواحن سيارة', 3), Cat('كيابل', 0, [Cat('USB-C', 11), Cat('كيابل HDMI وDisplayPort', 4)])]), Cat('بطاريات متنقلة', 6), Cat('حواسيب محمولة', 12), Cat('ملحقات الحواسيب', 0, [Cat('لوحات مفاتيح', 8), Cat('ماوس', 9)]),
    *(Cat(n, q) for n, q in [('شاشات', 7), ('طابعات', 0), ('كاميرات', 4), ('حقائب', 13)]),
]
PRINTERS = next(x for x in CATS if x.name == 'طابعات')
SEEN = [x for x in CATS if x.total]  # a category without products is not shown to customers


# the picture the shop uploaded for a category. The others have none
PICTURES = {
    'صوتيات': 'headphones-black', 'سماعات': 'earbuds-black', 'سماعات رأس': 'headphones-blue', 'سماعات أذن': 'earbuds-white', 'مكبّرات صوت': 'speaker-blue', 'الهواتف والأجهزة اللوحية': 'phone-blue',
    'ساعات': 'watch-black', 'شواحن وكيابل': 'charger-white', 'بطاريات متنقلة': 'powerbank-black', 'حواسيب محمولة': 'laptop-silver', 'شاشات': 'monitor-black', 'كاميرات': 'camera-black', 'حقائب': 'bag-blue',
}


def cat_face(x, cls=''):
    """The picture of a category, or one drawing that is the same for all of them."""
    image = PICTURES.get(x.name)
    return f'<span class="face {cls}">{pic(image, "")}</span>' if image else f'<span class="face empty {cls}">{ico("picture")}</span>'


def shop_cats(file, title, blurb, goods, chosen=None, cats=SEEN, q='', none=''):
    """One row: everything, the way down to the open category, a line, then what is inside it. A category with nothing inside keeps the row it was in.
    With q, every tile keeps the text, and the cross in the field keeps the category."""
    def page(x): return f'cat-{x.link or (1 if x.inside else "one")}'
    def found(x): return 'cat-search' if AUDIO in x.path else 'cat-search-none'
    def one(href, here, face, name, cls=''): return f'<a{cls} href="{href}.html"{" aria-current=page" if here else ""}>{face}{name}</a>'
    def tile_of(x): return one(found(x) if q else page(x), x is chosen, cat_face(x), c(x.name, 'tname'))
    level = chosen if chosen and chosen.inside else chosen.up if chosen else None
    row = one('products-search' if q else 'cat', not chosen, f'<span class="face">{ico("grid")}</span>', t('cats.all', cls='tname'), ' class="all"')
    row += ico('go').join(tile_of(x) for x in level.path) + '<span class="rule"></span>' if level else ''
    row += ''.join(tile_of(x) for x in (level.inside if level else cats) if x.total)
    home = page(chosen) if chosen else 'cat'
    route = f'{found(chosen)} cat-search-none {home}' if chosen else 'products-search products-none cat'
    store(file, title, blurb, f'<nav class="tiles" {ta(aria_label="cats")}>{row}</nav>{none or tiles(goods)}', 3, q, clear=f'{home}.html' if q else None, route=route, key='store.search.in' if chosen else 'store.search')
    SCREENS[-1]['group'] = 'cats'


SOUND = [GOODS[1], GOODS[4], GOODS[8]]
WATCHES = next(x for x in CATS if x.name == 'ساعات')
shop_cats('cat', 'المنتجات مع الأقسام', 'صف واحد: «الكل» ثم الأقسام. يُمرّر على الهاتف، ويظهر كله على الحاسوب. القسم الفارغ لا يظهر، والمحل بلا أقسام تبقى صفحته كما هي.', GOODS)
shop_cats('cat-one', 'قسم مختار لا أقسام داخله', 'الصف نفسه، والإطار ينتقل إلى المختار. «الكل» تعيد كل المنتجات بضغطة.', GOODS[:1], WATCHES)
shop_cats('cat-1', 'قسم مختار داخله أقسام', 'منتجاته وما تحته. بعد الخط ما يُختار الآن، فالنزول ضغطة.', SOUND, AUDIO)
shop_cats('cat-2', 'المستوى الثاني', 'ما قبل الخط هو الطريق: الضغط على «صوتيات» يرجع مستوى.', SOUND[:2], PHONES)
shop_cats('cat-3', 'المستوى الثالث', 'الصف نفسه كالثاني، والإطار وحده ينتقل.', SOUND[1:2], EAR)
MIXED = [Cat(n, 5) for n in ('الهواتف والأجهزة اللوحية الجديدة', 'Headphones & Earbuds', 'سماعات لاسلكية', 'قطع غيار الهواتف والأجهزة اللوحية', 'ساعات ذكية', 'Phone and Tablet Replacement Parts', 'مكبّرات', 'كيابل HDMI')]
PICTURES.update(zip((x.name for x in MIXED), ['mixed-hand', None, 'mixed-clear', None, 'mixed-dark', 'mixed-white', 'mixed-color', 'mixed-table']))
shop_cats('cat-mixed', 'صور مختلفة وأقسام بلا صورة', 'صور من الواقع وبخلفية بيضاء وغامقة وبلا خلفية، وأسماء طويلة باللغتين. القسم بلا صورة له رسم عام واحد للجميع.', GOODS, cats=MIXED)
WORDS = 'لاسلكيه'
shop_cats('products-search', 'نتيجة البحث', 'كُتبت «لاسلكيه» بالهاء فظهر كل ما هو لاسلكي، لأن البحث يتجاهل فروق الكتابة. صف الأقسام باقٍ، واختيار قسم يحفظ الكلمة. علامة ✕ في الخانة تمسحها.', [GOODS[i] for i in (1, 4, 9, 10)], q=WORDS)
shop_cats('cat-search', 'بحث داخل قسم', 'النتائج من القسم وما تحته. الكلمة في الخانة والإطار على القسم: ✕ تمسح الكلمة ويبقى القسم، و«الكل» تزيل القسم وتبقى الكلمة.', SOUND[:2], AUDIO, q=WORDS)
shop_cats('cat-search-none', 'لا نتيجة داخل القسم', 'سطر يقول أين بحثنا، وزر يبحث عن الكلمة نفسها في المحل كله.', [], WATCHES, q=WORDS, none=state('search', 'store.none.in', None, btn('store.search.all', 'products-search.html', 'primary'), name=WATCHES.name))
shop_cats('products-none', 'لا نتيجة في المحل كله', 'جملة واحدة، وزر يعيد كل المنتجات.', [], q='طابعة', none=state('search', 'store.none', 'store.none.body', btn('store.all', 'cat.html')))
store('cat-gone', 'رابط قسم حُذف أو فرغ', 'صفحة «غير موجودة» نفسها، وزرها يعيد كل المنتجات.', state('search', 'missing.title', None, btn('store.all', 'cat.html', 'primary')), 3)
SCREENS[-1]['group'] = 'cats'


def heading(name, price, copied=False, href=None):
    said = t('product.copied', cls='said') if copied else ''
    return f'<div class="stack xs">{c(name, "h1")}<div class="priceline">{money(price, "bigprice")}{iconbtn("share", "product.share", href)}{said}</div></div>'


def product(color='black', size='41', copied=False):
    colors = ''.join(f'<label class="choice color"><input type="radio" name="color" value="{k}" data-pic="{IMG}/{p}.svg" data-name="{n}"{" checked" if k == color else ""}><span>{pic(p, "")}</span><span class="vh">{c(n)}</span></label>' for k, n, p in COLORS)
    sizes = ''.join(f'<label class="choice"><input type="radio" name="size" value="{s}"{" checked" if s == size else ""}{"" if STOCK[color][s] else " disabled"}><span>{c(s)}</span></label>' for s in ('41', '45'))
    name, image = next((n, p) for k, n, p in COLORS if k == color)
    return (f'<div class="product"><img class="pic" data-picture src="{IMG}/{image}.svg" alt="" width="400" height="400"><form class="stack" data-stock=\'{json.dumps(STOCK)}\'>{heading(WATCH, 85000, copied, "product-copied.html")}'
            f'<div class="field"><span>{t("product.color", cls="label")} <bdi class="muted" data-color-name>{name}</bdi></span><div class="choices">{colors}</div></div>'
            f'<div class="field"><span class="label">{c("المقاس")}</span><div class="choices">{sizes}</div></div>'
            f'<div class="bar">{btn("product.add", "cart.html", "primary wide", "cart", "data-add")}</div><p class="about">{c(ABOUT)}</p></form></div>')


def simple(g, button):
    dim = '' if g[3] else ' dim'
    return f'<div class="product">{pic(g[1], "pic" + dim)}<div class="stack">{heading(g[0], g[2])}<div class="bar">{button}</div></div></div>'


store('product', 'منتج بلون ومقاس', 'اللون صورة، والخيار الثاني أزرار. المقاس 45 نفد من الأسود فظهر باهتاً؛ اختر الفضي وسيعود. اسم الخيار الثاني يكتبه صاحب المحل. الوصف تحت الزر. زر المشاركة في آخر سطر السعر، ويفتح قائمة المشاركة في الهاتف.', product(), 3, back='products.html', find=False)
store('product-copied', 'نُسخ رابط المنتج', 'لمتصفح بلا قائمة مشاركة. السطر يختفي بعد لحظة، ولا يتحرك شيء في الصفحة.', product(copied=True), 3, back='products.html', find=False)
store('product-simple', 'منتج بلا خيارات', 'لا ألوان ولا أحجام ولا وصف، فلا يظهر مكانها شيء.', simple(GOODS[7], btn('product.add', 'cart.html', 'primary wide', 'cart', 'data-add')), 3, back='products.html', find=False)
store('product-out', 'منتج نفد كله', 'السعر يبقى ظاهراً، والزر معطّل ويقول السبب.', simple(GOODS[8], btn('store.out', None, 'wide', None, 'disabled')), 3, back='products.html', find=False)
store('product-missing', 'منتج محذوف', 'لمن يفتح رابطاً قديماً أو ملصق QR لمنتج حُذف.', state('box', 'product.missing', None, btn('store.all', 'products.html', 'primary')), 3, back='products.html', find=False)


def cart_item(name, variant, image, price, qty, out=False, mx=None, note=''):
    foot = (t('store.out', cls='badge bad') + f'<button type="button" class="btn" data-remove>{t("remove")}</button>') if out else stepper(qty, price, mx) + money(price * qty, 'strong', 'data-line')
    return f'<li class="row item">{pic(image, "thumb" + (" dim" if out else ""))}<div class="body">{c(name, "name")}{c(variant, "muted") if variant else ""}{note}<div class="foot">{foot}</div></div></li>'


def cart(items, total, top=''):
    return (f'{t("cart.title", "h1")}{top}<div class="split"><ul class="rows">{"".join(items)}</ul><div class="side stack bar">{facts([(t("goods"), money(total, extra="data-sum"), ""), (t("delivery"), money(FEE, extra="data-fee"), ""), (t("total"), money(total + FEE, extra="data-pay"), "total")])}'
            f'{btn("cart.buy", "whatsapp.html", "primary wide")}{t("cart.hint", "p", "hint")}</div></div>')


CART = [cart_item(WATCH, 'أسود · 41', 'watch-black', 85000, 1), cart_item(CABLE, 'أسود · 2 م', 'cable-black', 5000, 2)]
store('cart', 'السلة', 'الكمية وأجرة التوصيل والمجموع وزر واحد. عند الرقم 1 يصبح الناقص سلة مهملات، فلا حاجة إلى زر حذف.', cart(CART, 95000), 3, back='products.html', find=False)
store('cart-changed', 'تغيّر شيء في السلة', 'نفد منتج بعد إضافته، وآخر بقي منه أقل من المطلوب. ما نفد لا يُحسب، والشراء يستمر بالباقي.', cart([
    cart_item(WATCH, 'أسود · 45', 'watch-black', 85000, 1, True), cart_item('شاحن سريع 65W', '', 'charger-white', 18000, 2, mx=2, note=t('cart.less', cls='sm bad-text', n=2)), CART[1]], 46000), 4, back='products.html', find=False)
store('cart-sent', 'بعد العودة من الواتساب', 'لا نعرف إن أُرسلت الرسالة، فتبقى السلة ويقرر الزبون. تغيير السلة بعدها يعطيها رمزاً جديداً، فلا يُحسب الطلب مكرراً.', cart(CART, 95000, notice('cart.sent', icon='info', extra=f'<div>{btn("cart.clear", "cart-empty.html")}</div>')), 3, back='products.html', find=False)
store('cart-empty', 'سلة فارغة', 'سطر واحد وزر العودة.', state('cart', 'cart.empty', None, btn('store.all', 'products.html', 'primary')), 0, back='products.html', find=False)
emit('whatsapp', 'رسالة الواتساب', 'store', f'''<div class="chat"><header class="top"><div class="wrap">{iconbtn("back", "back", "cart.html")}<b class="grow">{c(SHOP)}</b></div></header><div class="wrap narrow compose">
<div class="msg"><div>{t("wa.hello")}</div><div><div>1 × {c(WATCH + "، أسود، 41")}</div><div>{money(85000)}</div></div><div><div>2 × {c(CABLE + "، أسود، 2 م")}</div><div>{money(10000)}</div></div><div><div>{t("delivery")}: {money(FEE)}</div><div class="strong">{t("total")}: {money(95000 + FEE)}</div></div><div>{t("wa.link")}<a class="url" href="order-link.html">{LINK}</a></div></div>
<a class="send" href="cart-sent.html" {ta(aria_label="wa.send")}>{ico("send")}</a></div></div>''', 'الرسالة جاهزة في خانة الكتابة، والزبون يرسلها. الرابط في آخرها يفتح الطلب عند الموظف؛ اضغطه لتنتقل إلى جهته.')

# ── access ─────────────────────────────────────────────────────────────────────
GOOGLE = lambda href='orders.html': f'<a class="btn gbtn" href="{href}">{G}{t("login.google")}</a>'
LOGIN = lambda note='': f'<div class="state">{c(SHOP, "h1")}{note}{GOOGLE()}</div>'
plain_page('login', 'الدخول', 'access', 'زر Google وحده، والصفحة نفسها من أي مكان جاء الموظف. من فتح رابط طلب يعود إليه بعد الدخول.', LOGIN())
plain_page('login-none', 'الحساب غير موجود', 'access', 'صفحة الدخول نفسها مع سطر واحد، للبريد غير المضاف وللمحظور معاً. من حُظر وهو يعمل يصل إليها عند أول ضغطة.', LOGIN(t('login.none', 'p', 'bad-text strong')))
admin('not-found', 'الصفحة غير موجودة', 'access', 'لأي رابط خاطئ في الإدارة، ولأي صفحة ليست من صلاحية الموظف. الشكل واحد فلا يُعرف السبب.', '', state('search', 'missing.title', None, btn('nav.orders', 'orders.html', 'primary')), '')
as_sales('not-found', 'الصفحة غير موجودة كما تراها المبيعات', 'access', 'موظف مبيعات فتح رابط التقارير مباشرة.')
# Arabic and English are real. The rest are samples, only to show a long list.
LANGS = [('ar', 'العربية'), ('en', 'English')] + [(code, name) for code, name in (pair.split(' ', 1) for pair in (
    'ckb کوردی|tr Türkçe|fa فارسی|ur اردو|az Azərbaycanca|fr Français|de Deutsch|es Español|it Italiano|pt Português|nl Nederlands|sv Svenska|pl Polski|cs Čeština|ro Română|hu Magyar|el Ελληνικά|ru Русский|uk Українська|'
    'hi हिन्दी|bn বাংলা|th ไทย|vi Tiếng Việt|id Bahasa Indonesia|sw Kiswahili|zh 中文|ja 日本語|ko 한국어').split('|'))]


def language(key, fid, show=None):
    """A select with search. show opens it when the page loads, with that text typed, only for the gallery."""
    return picker(key, fid, [(code, f'lang="{code}"', c(name), c(name)) for code, name in LANGS], 'ar', 'lang.search', show, 'lang')


CURRENCY = f'<select class="input" id="cur"><option>IQD</option><option>USD</option><option>KWD</option><option>SAR</option><option>AED</option></select>'
LOGO = f'<button type="button" class="dropzone">{ico("image")}{t("pick.image")}</button>'
def setup(file, title, blurb, show=None):
    plain_page(file, title, 'access', blurb,
               f'<form class="stack lg"><div class="stack xs">{t("setup.title", "h1")}{t("setup.body", "p", "muted")}</div>{language("set.lang", "lang", show)}{text("set.name", "name", SHOP)}{field("set.currency", CURRENCY, "set.currency.hint", "cur")}{text("set.phone", "phone", "+964 770 000 0000", "set.phone.hint", "tel")}{field("set.logo", LOGO, "set.logo.hint")}<div class="bar">{btn("setup.done", "orders-empty.html", "primary wide")}</div></form>')


setup('setup', 'الإعداد الأول', 'شاشة واحدة يراها المالك مرة واحدة. أربعة حقول، والشعار اختياري. العملة وحدها لا تتغير بعد أول منتج، فيُذكر ذلك هنا.')
setup('lang-open', 'اختيار اللغة: القائمة مفتوحة', 'القائمة نفسها في كل مكان تُختار فيه لغة. كل لغة باسمها، والباقي بالتمرير. اللغات بعد الإنكليزية أمثلة.', '')
setup('lang-search', 'اختيار اللغة: بحث', 'تُصفّى مع الكتابة. يجد اللغة باسمها أو باسمها بالعربية أو الإنكليزية.', 'po')
setup('lang-none', 'اختيار اللغة: لا نتيجة', 'سطر واحد داخل القائمة.', 'xyz')

# ── orders ─────────────────────────────────────────────────────────────────────
# amber: still waiting for something. green: finished, the money is in the shop.
STATUS = {'new': 'new', 'out': 'out', 'done': 'out', 'paid': 'done', 'off': ''}
badge = lambda s: t('status.' + s, cls='badge ' + STATUS[s])
FILTERS = [('new', 3), ('out', 2), ('done', 3), ('paid', None), ('off', None)]
ORDERS = [
    ('order', 1042, 'الكرادة، شارع 62', 96000, today('14:20'), 'new'), ('order', 1041, 'المنصور، قرب الساحة', 416000, today('13:05'), 'new'), ('order', 1039, 'زيونة، شارع الربيعي', 54000, today('11:40'), 'new'),
]


def order_filters(on, counts=True):
    href = {'new': 'orders', 'out': 'orders-out', 'done': 'orders-done', 'paid': 'orders-paid', 'off': 'orders-off'}
    return '<nav class="filters">' + ''.join(f'<a href="{href[k]}.html"{" aria-current=page" if k == on else ""}>{t("status." + k)}{f"<span class=num>{n}</span>" if n and counts else ""}</a>' for k, n in FILTERS) + '</nav>'


def order_rows(rows):
    return '<ul class="rows">' + ''.join(f'<li><a class="row" href="{h}.html"><div class="body"><span class="name">{c("#" + str(n))}</span>{place if place.startswith("<") else c(place, "muted")}</div><div class="end">{money(m, "strong")}<span class="sm muted">{when}</span></div></a></li>' for h, n, place, m, when, _ in rows) + '</ul>'


NEW = lambda: btn('order.new', 'order-manual.html', 'primary', 'plus')


def orders(file, title, blurb, main, on='new', q='', counts=True):
    admin(file, title, 'orders', blurb, t('nav.orders', 'h1'), f'<div class="stack">{search("orders.search", q, route="0770 orders-search orders-none orders")}{order_filters(on, counts) if not q else ""}{main}</div>', 'orders', action=NEW())


orders('orders', 'الطلبات', 'تُفتح على «جديد»، وهو ما ينتظر عملاً. الحالة هي الفلتر، فلا تتكرر داخل كل سطر.', order_rows(ORDERS))
as_sales('orders', 'الطلبات كما تراها المبيعات', 'orders', 'الشاشة نفسها بلا تبويب التقارير.')
orders('orders-clear', 'لا طلبات جديدة', 'الحالة اليومية المعتادة بعد إنجاز كل شيء.', state('check', 'orders.clear'), counts=False)
orders('orders-out', 'خارج للتوصيل', 'ما هو في الطريق الآن.', order_rows([('order-out', 1040, 'الأعظمية، شارع عمر', 131000, today('12:15'), 'out'), ('order-out', 1036, 'الدورة، حي الميكانيك', 36000, yesterday('18:30'), 'out')]), 'out')


def owed(rows, notice_of=0):
    """Delivered and not paid yet: what the delivery company owes, without its fee. For the main role the list is also the settlement. Sales see a plain list with the usual totals."""
    total = sum(m for _, _, m, _, on in rows if on)
    lines = ''.join(f'<li class="row"><label class="check" data-main><input type="checkbox" data-owed="{m}"{" checked" if on else ""}><span class="vh">{c("#" + str(n))}</span></label><a class="body" href="order-done.html"><span class="name">{c("#" + str(n))}</span>{c(place, "muted")}</a><div class="end">{money(m, "strong", "data-main")}{money(m + FEE, "strong", "data-sales hidden")}<span class="sm muted">{when}</span></div></li>' for n, place, m, when, on in rows)
    done = f'<div class="notice ok" data-main data-settled{"" if notice_of else " hidden"}>{ico("check")}<div class="grow">{t("settle.done")} {money(notice_of, "strong")}<div>{btn("undo", "orders-done.html", "", "undo")}</div></div></div>'
    bar = f'<div class="bar stack" data-main>{facts([(t("settle.sum"), money(total, extra="data-owed-sum"), "total")])}{t("settle.hint", "p", "hint")}{btn("status.paid", None, "primary wide", None, "data-settle" + ("" if total else " disabled"))}</div>'
    return f'{done}<div class="stack" data-owed-list{"" if rows else " hidden"}><ul class="rows">{lines}</ul>{bar}</div><div data-owed-none{" hidden" if rows else ""}>{state("check", "settle.none")}</div>'


OWED = [(1037, 'الجادرية، قرب الجسر', 85000, yesterday('19:45'), True), (1033, 'البياع، شارع عشرين', 120000, date('2026-12-26'), True), (1031, 'الشعب، قرب المدرسة', 45000, date('2026-12-25'), True)]
orders('orders-done', 'تم التسليم، ومحاسبة شركة التوصيل', 'ما سُلّم ولم يصل ماله بعد. المبلغ بلا أجرة التوصيل، لأن الشركة تأخذها قبل الدفع. الكل محدد؛ يُزال ما لم تدفعه الشركة، ثم «تم الدفع». الضغط على السطر يفتح الطلب.', owed(OWED), 'done')
as_sales('orders-done', 'تم التسليم كما يراها المبيعات', 'orders', 'قائمة للقراءة بلا تحديد ولا مجموع ولا زر، والمبلغ هو ما دفعه الزبون كما في بقية القوائم.')
orders('orders-settled', 'بعد المحاسبة', 'دفعت الشركة طلبين وبقي واحد غير محدد. «تراجع» لمن ضغط بالخطأ.', owed([OWED[2][:4] + (False,)], 205000), 'done', counts=False)
orders('orders-done-clear', 'لا مبالغ على الشركة', 'كل ما سُلّم وصل ماله.', owed([]), 'done', counts=False)
orders('orders-paid', 'تم الدفع', 'المبلغ وصل المحل. البيع المباشر يدخل هنا فوراً، ويظهر بلا عنوان.', order_rows([('order-direct-done', 1038, t('order.direct', cls='muted'), 18000, today('10:10'), 'paid'), ('order-direct-done', 1035, t('order.direct', cls='muted'), 24000, yesterday('16:20'), 'paid'), ('order-paid', 1030, 'المنصور، شارع الأميرات', 66000, date('2026-12-24'), 'paid')]), 'paid')
orders('orders-off', 'ملغية', 'الطلب لا يُحذف أبداً، بل يُلغى ويبقى هنا.', order_rows([('order-off', 1034, 'الكاظمية، شارع المحيط', 51000, yesterday('15:00'), 'off')]), 'off')
orders('orders-search', 'البحث عن طلب', 'برقم الطلب أو الهاتف، في كل الحالات معاً، فتظهر الحالة مع كل نتيجة.', '<ul class="rows">' + ''.join(f'<li><a class="row" href="{h}.html"><div class="body"><span class="name">{c("#" + n)}</span>{c("0770 000 0000", "muted num")}</div><div class="end">{money(m, "strong")}{badge(s)}</div></a></li>' for h, n, m, s in [('order', '1042', 96000, 'new'), ('order-done', '1037', 91000, 'done')]) + '</ul>', q='0770 000 0000')
orders('orders-none', 'لا طلب بهذا الرقم', 'البحث لم يجد شيئاً.', state('search', 'orders.none', None, btn('orders.back', 'orders.html')), q='0790 111')
orders('orders-empty', 'لا طلبات بعد', 'أول يوم. تدل على الخطوة التي تسبق أول طلب: إضافة منتج.', state('orders', 'orders.empty', 'orders.empty.body', btn('item.add', 'item-add.html', 'primary')), counts=False)
orders('orders-loading', 'تحميل', 'الشكل نفسه في كل قوائم الإدارة.', '<div class="rows">' + '<div class="row"><div class="body"><div class="sk t" style="width:30%"></div><div class="sk t" style="width:60%"></div></div><div class="sk t" style="width:20%"></div></div>' * 6 + '</div>', counts=False)
orders('orders-error', 'خطأ في الاتصال', 'الخطأ نفسه في كل شاشات الإدارة.', state('offline', 'error.title', 'error.body', btn('retry', 'orders.html', 'primary')), counts=False)


def line(name, variant, image, price, qty, note='', out=False, mx=9):
    if out:
        note, foot = '', f'<span class="badge bad">{note}</span><button type="button" class="btn" data-remove>{t("remove")}</button>'
    else:
        foot = stepper(qty, price, mx) + money(price * qty, 'strong', 'data-line')
    return f'<li class="row item" data-key="{name} {variant}">{pic(image, "thumb" + (" dim" if out else ""))}<div class="body">{c(name, "name")}{c(variant, "muted") if variant else ""}{note}<div class="foot">{foot}</div></div></li>'


def service_line(name, qty=1, price=0, bad=False):
    """The price of one is typed here. Until then the line has no total."""
    field = f'<div class="unit"><input class="input{" bad" if bad else ""}" inputmode="numeric" value="{f"{price:,}" if price else ""}" data-price-input {ta(placeholder="service.price", aria_label="service.price")}>{t("currency", cls="u")}</div>'
    need = f'<span class="sm bad-text strong" data-t="service.price.need" data-price-need{"" if bad else " hidden"}>{escape(plain("service.price.need"))}</span>'
    steps = stepper(qty).replace('class="stepper', f'data-price="{price or ""}" class="stepper', 1)
    return f'<li class="row item" data-key="{name}">{thumb(None)}<div class="body">{c(name, "name")}{field}{need}<div class="foot">{steps}{money(price * qty, "strong", "data-line" + ("" if price else " hidden"))}</div></div></li>'


L1, L2 = line(WATCH, 'أسود · 41', 'watch-black', 85000, 1, mx=5), line(CABLE, 'أسود · 2 م', 'cable-black', 5000, 2)


def order_form(items, total, top='', final=None, phone='', place='', save=None, q='', found='', link=False, bad=None, direct=False, done='order-direct-done', unpriced=False):
    """link and saved orders are always deliveries. Only an order entered by hand can be a direct sale.
    While a service has no price, no sum is shown: a part of the total would be read as the total."""
    known = f'data-known{" hidden" if unpriced else ""}'
    off = '' if items else ' aria-disabled=true'
    fee = 0 if direct or not items else FEE
    hide = ' hidden' if direct else ''
    add = f'<div class="stack xs">{search("order.add", q, "scan.html", "سماع order-manual order-manual order-manual")}{found}</div><template data-scanned>{L1}</template>'
    rows = f'<ul class="rows" data-items>{"".join(items)}</ul>'
    kind = '' if save or link else field('order.kind', choices('kind', [('direct', t('order.direct')), ('delivery', t('delivery'))], 'direct' if direct else 'delivery'))
    place_box = field('order.place', f'<textarea class="input" id="place" dir="auto">{escape(place)}</textarea>', 'order.place.hint', 'place')
    customer = f'<div class="stack" data-delivery{hide}>{text("order.phone", "tel", phone, None, "tel", bad=bad)}{place_box}</div>'
    final_box = amount('order.final', 'final', f'{(final or total):,}' if items else '', 'order.final.hint', 'data-final')
    off_line = f'<dl class="facts" data-discount{"" if final and final != total else " hidden"}><div><dt>{t("order.discount")}</dt><dd>{money(total - final if final else 0)}</dd></div></dl>'
    fee_box = f'<div data-delivery{hide}>{amount("order.fee", "fee", f"{FEE:,}", None, "data-fee-input")}</div>'
    pay = facts([(t('total'), money((final or total) + fee, extra='data-pay'), 'total')])
    if save:
        buttons = btn('save', save, 'primary wide')
    else:
        buttons = f'<div data-delivery{hide}>{btn("order.confirm", "order.html", "primary wide", None, "data-needs-phone" + off)}</div>'
        buttons += '' if link else f'<div data-direct{"" if direct else " hidden"}>{btn("order.now", done + ".html", "primary wide", None, "data-needs-items" + off)}</div>'
    return f'<div class="split"><div class="stack">{top}{rows}{add}</div><form class="side stack">{kind}{customer}<div {known}>{facts([(t("goods"), money(total, extra="data-sum"), "")])}{final_box}{off_line}</div>{fee_box}<div {known}>{pay}</div><div class="bar">{buttons}</div></form></div>'


def new_order(file, title, blurb, *a, **k):
    admin(file, title, 'orders', blurb, t('order.new', 'h1'), order_form(*a, **k), 'orders', back='orders.html')


new_order('order-link', 'طلب من رابط الواتساب', 'الرابط ملأ المنتجات، والأسعار من قاعدة البيانات. ينسخ الموظف الهاتف والعنوان من المحادثة، ويعدّل أجرة التوصيل إذا اختلفت. لا يُحفظ شيء قبل «تأكيد».', [L1, L2], 95000, link=True)
new_order('order-link-phone', 'تأكيد بلا هاتف', 'الهاتف مطلوب للتوصيل، والعنوان يُترك لتقدير الموظف. الخطأ يظهر تحت الخانة نفسها، وهذا شكله في كل الخانات.', [L1, L2], 95000, link=True, bad='order.phone.need')
FOUND = '<ul class="rows">' + ''.join(f'<li><button type="button" class="row" data-pick>{pic(p, "thumb")}<div class="body">{c(n, "name")}{c(v, "muted")}</div><div class="end">{money(m, "strong")}{t("left", cls="sm muted", n=q)}</div>{ico("plus")}</button><template>{line(n, v, p, m, 1, mx=q)}</template></li>' for n, v, p, m, q in [(HEAD, 'أسود', 'headphones-black', 45000, 5), (HEAD, 'أبيض', 'headphones-white', 45000, 4), (BUDS, 'أبيض', 'earbuds-white', 30000, 8), (BUDS, 'أسود', 'earbuds-black', 30000, 4)]) + f'<li><button type="button" class="row" data-pick data-once>{thumb(None)}<div class="body">{c("صيانة سماعة", "name")}{t("service", cls="muted")}</div>{ico("plus")}</button><template>{service_line("صيانة سماعة")}</template></li></ul>'
new_order('order-manual', 'طلب يدوي', 'يبدأ على «بيع مباشر» بلا بيانات زبون. البحث يعرض كل خيار في سطر مع المتبقي منه، فالإضافة ضغطة واحدة. الخدمة تظهر معها بلا سعر، وبعد إضافتها يتعطّل سطرها هنا. الزر بجانبه يفتح الكاميرا.', [], 0, q='سماعة', found=FOUND, direct=True)
new_order('order-direct', 'بيع مباشر', 'الاختيار الأول: منتج ثم «تم التسليم الآن».', [line('شاحن سريع 65W', '', 'charger-white', 18000, 1, mx=2)], 18000, direct=True)
new_order('order-delivery', 'طلب توصيل يدوي', 'الشاشة نفسها بعد اختيار «التوصيل»: تظهر بيانات الزبون وأجرة التوصيل، ويصبح الزر «تأكيد الطلب».', [line('شاحن سريع 65W', '', 'charger-white', 18000, 1, mx=2)], 18000)
MIXED = lambda bad=False: [service_line('تصوير مستندات', 20, 250), service_line('أجرة صيانة', bad=bad), line('شاحن سريع 65W', '', 'charger-white', 18000, 1, mx=2)]
new_order('order-service', 'خدمة مع منتج في طلب واحد', 'الخدمة تُضاف من البحث نفسه. سعرها يُكتب في سطرها، والعدد يبدأ من 1. لا يظهر أي مجموع حتى يُكتب كل سعر، حتى لا يُقرأ جزء منه على أنه المجموع.', MIXED(), 23000, unpriced=True, direct=True, done='order-service-done')
new_order('order-service-price', 'تأكيد بلا سعر الخدمة', 'الزر لا يُعطّل، بل يعيد الموظف إلى الخانة الناقصة، كما في الهاتف المطلوب للتوصيل.', MIXED(True), 23000, unpriced=True, direct=True, done='order-service-done')
new_order('order-link-out', 'منتج نفد بعد إرسال الرسالة', 'الرابط سليم فيُفتح، والتنبيه على المنتج نفسه: نفد، أو حُذف، أو بقي أقل من المطلوب. ما لا يتوفر لا يُحسب ولا يُباع.', [
    line(WATCH, 'أسود · 41', 'watch-black', 85000, 1, t('order.line.out'), True), line('مكبّر صوت محمول', '', 'speaker-blue', 40000, 1, t('order.line.deleted'), True),
    line(CABLE, 'أسود · 2 م', 'cable-black', 5000, 1, t('order.line.less', cls='sm strong bad-text', n=2, m=1), mx=1)], 5000, notice('order.link.out', 'warn'), link=True)
new_order('order-link-broken', 'رابط معطوب', 'أي قيمة غير صحيحة ترفض الرابط كله، والمنتجات تُضاف يدوياً. يبقى طلب توصيل، لأنه جاء من رابط.', [], 0, notice('order.link.broken', 'bad'), link=True)
admin('order-link-used', 'رابط سبق تأكيده', 'orders', 'لا يُنشأ طلب ثانٍ. يُعرض الطلب الموجود ومن أكّده.', t('order.new', 'h1'), state('check', 'order.link.used', None, f'<p class="muted">{c("سارة")} · {today("14:20")}</p>{btn("order.open", "order.html", "primary", None)}'), 'orders', back='orders.html')


def sums_of(goods, final, fee):
    """Only the lines that say something: a direct sale without a discount shows the total alone."""
    rows = [(t('goods'), money(goods), '')] if goods != final or fee else []
    rows += [(t('order.discount'), money(goods - final), '')] if goods != final else []
    rows += [(t('delivery'), money(fee), '')] if fee else []
    return rows + [(t('total'), money(final + fee), 'total')]


def order(file, title, blurb, status, steps, hist, customer=True, final=90000, goods=None, cost=66000, over='', top='', number=None):
    goods = goods or [(WATCH, 'أسود · 41', 'watch-black', 85000, 1), (CABLE, 'أسود · 2 م', 'cable-black', 5000, 2)]
    total = sum(g[3] * g[4] for g in goods)
    rows = '<ul class="rows">' + ''.join(f'<li class="row">{thumb(p)}<div class="body">{c(n, "name")}{c(v, "muted") if v else ""}</div><div class="end">{money(m * q, "strong")}{f"<span class=muted><bdi class=num>{q} × {m:,}</bdi></span>" if q > 1 else ""}</div></li>' for n, v, p, m, q in goods) + '</ul>'
    sums = sums_of(total, final, FEE if customer else 0)
    inside = '' if status == 'off' else f'<div data-main class="rule">{facts([(t("cost"), money(cost), ""), (t("profit"), money(final - cost), "")])}</div>'
    who = f'<section class="stack xs">{t("order.customer", "h2")}<a class="link" href="tel:+9647700000000">{ico("phone")}<bdi class="num">0770 000 0000</bdi></a><p>{c("الكرادة، شارع 62، قرب الصيدلية. الاتصال قبل الوصول.")}</p></section>' if customer else ''
    main = (f'{top}<div class="split"><div class="stack lg"><section>{rows}</section>{who}</div><div class="side stack">{facts(sums)}{inside}<div class="actions">{steps}</div></div><section>{t("history", "h2")}{history(hist)}</section></div>')
    admin(file, title, 'orders', blurb, f'<h1>{t("order.n", n=order_no(number or (1042 if customer else 1038)))}</h1>{badge(status)}', main, 'orders', back='orders.html', over=over)


CREATED = (t('log.created'), '', 'سارة', today('14:20'))
FINAL = (t('log.final', m_a=95000, m_b=90000), '', 'سارة', today('14:26'))
OUT = (t('status.out'), '', 'علي', today('15:10'))
DONE = (t('status.done'), '', 'علي', today('16:02'))
PAID = (t('status.paid'), '', 'سارة', today('18:30'))
UNPAID = (t('log.unpaid'), '', 'سارة', today('18:42'))
INVOICE = lambda h='invoice': btn('invoice', h + '.html', '', 'orders', 'data-from')
CANCEL = lambda: btn('order.cancel', 'order-cancel.html', 'danger')
PAY = lambda: btn('status.paid', 'order-paid.html', 'primary', None, 'data-main')  # main role only
NEW_STEPS = lambda: btn('order.to.out', 'order-out.html', 'primary') + btn('edit', 'order-edit.html', '', 'edit') + INVOICE() + CANCEL()
order('order', 'طلب جديد', 'زر واحد كبير للخطوة التالية. التعديل ممكن ما دام «جديد». السجل داخل الطلب: من، وماذا، ومتى. التكلفة والربح للرئيسي، ولا تدخل فيهما أجرة التوصيل.', 'new', NEW_STEPS(), [FINAL, CREATED])
as_sales('order', 'الطلب كما تراه المبيعات', 'orders', 'الطلب نفسه بلا تكلفة ولا ربح.')
order('order-out', 'طلب خارج للتوصيل', 'لا يُعدّل بعد خروجه. إن تغيّر شيء يُلغى ويُنشأ غيره.', 'out', btn('order.to.done', 'order-done.html', 'primary') + INVOICE() + CANCEL(), [OUT, FINAL, CREATED])
order('order-done', 'طلب مُسلَّم', 'وصل الزبون، والمال ما زال عند شركة التوصيل. الإلغاء يبقى متاحاً لمن أرجع البضاعة.', 'done', PAY() + INVOICE() + CANCEL(), [DONE, OUT, FINAL, CREATED])
as_sales('order-done', 'طلب مُسلَّم كما تراه المبيعات', 'orders', 'بلا زر «تم الدفع»، لأنه للرئيسي فقط.')
order('order-paid', 'طلب مدفوع', 'آخر حالة: المبلغ وصل المحل. الرئيسي يستطيع إرجاعه إلى «تم التسليم» في أي وقت، والبيع المباشر لا يُرجع.', 'paid', btn('order.unpaid', 'order-unpaid.html', '', 'undo', 'data-main') + INVOICE() + CANCEL(), [PAID, DONE, OUT, FINAL, CREATED])
order('order-unpaid', 'طلب أُرجع إلى «تم التسليم»', 'عاد إلى المطلوب من شركة التوصيل. الدفع وإرجاعه كلاهما في السجل.', 'done', PAY() + INVOICE() + CANCEL(), [UNPAID, PAID, DONE, OUT, FINAL, CREATED])
order('order-direct-done', 'بيع مباشر', 'بلا بيانات زبون، ومدفوع من لحظته.', 'paid', INVOICE('invoice-direct') + btn('order.cancel', 'order-cancel.html', 'danger'), [(t('order.direct'), '', 'سارة', today('10:10'))], customer=False, final=18000, goods=[('شاحن سريع 65W', '', 'charger-white', 18000, 1)], cost=11000)
SOLD = [('تصوير مستندات', '', None, 250, 20), ('أجرة صيانة', '', None, 15000, 1), ('شاحن سريع 65W', '', 'charger-white', 18000, 1)]
order('order-service-done', 'طلب فيه خدمة ومنتج', 'صفحة الطلب نفسها، والرسم العام مكان الصورة. الخدمة بلا تكلفة، فسعرها كله ربح. الإلغاء يعيد المنتج وحده إلى المخزون.', 'paid', INVOICE('invoice-service') + btn('order.cancel', 'order-cancel.html', 'danger'), [(t('order.direct'), '', 'سارة', today('11:35'))], customer=False, final=38000, goods=SOLD, cost=11000, number=1043)
order('order-cancel', 'تأكيد الإلغاء', 'السؤال يذكر أثر الإلغاء: البضاعة تعود إلى المخزون.', 'new', NEW_STEPS(), [FINAL, CREATED], over=dialog('order.cancel.title', 'order.cancel.body', 'order.cancel', 'order.html', 'order-off.html', n=order_no(1042)))
order('order-off', 'طلب ملغي', 'يبقى محفوظاً للقراءة، ولا يعود. الخطأ يُصلح بطلب جديد. بلا ربح ولا فاتورة، لأنه ليس بيعاً.', 'off', '', [(t('status.off'), '', 'سارة', today('15:00')), FINAL, CREATED])
admin('order-edit', 'تعديل طلب', 'orders', 'شاشة «طلب جديد» نفسها، ممتلئة، وبزر حفظ واحد.', f'<h1>{t("order.n", n=order_no(1042))}</h1>', order_form([L1, L2], 95000, final=90000, phone='0770 000 0000', place='الكرادة، شارع 62، قرب الصيدلية. الاتصال قبل الوصول.', save='order.html'), 'orders', back='order.html')

# invoice
def invoice(file, title, blurb, number, goods, final, who, back, receipt=False):
    """receipt: the 80 mm paper, with the same content in one narrow column."""
    total = sum(q * m for _, _, q, m in goods)
    rows = ''.join(f'<tr><td>{c(n)}{f"<div class={chr(34)}muted sm{chr(34)}>{c(v)}</div>" if v else ""}</td><td class="n">{q}</td><td class="n">{money(q * m)}</td></tr>' for n, v, q, m in goods)
    sums = sums_of(total, final, FEE if who else 0)
    admin(file, title, 'orders', blurb, t('invoice', 'h1'), f'''<article class="paper stack lg{" receipt" if receipt else ""}"><div class="line between"><div class="stack xs"><b class="h1">{c(SHOP)}</b>{c("+964 770 000 0000", "num muted")}</div><img class="qr" src="{IMG}/qr-order.svg" alt=""></div>
<div class="stack xs"><b>{t("order.n", n=order_no(number))}</b>{date("2026-12-28")}{who}</div>
<table><thead><tr>{t("item", "th")}{t("qty", "th", "n")}{t("amount", "th", "n")}</tr></thead><tbody>{rows}</tbody></table>{facts(sums)}</article>
<div class="actions pair noprint">{btn("print", None, "primary", "print", "data-print")}{btn("share", None, "", "share")}</div>''', 'orders', back=back, narrow=True, returns=True)


PLACE = 'الكرادة، شارع 62، قرب الصيدلية. الاتصال قبل الوصول.'
invoice('invoice', 'الفاتورة', 'ورقة واحدة للطباعة أو الإرسال، وأجرة التوصيل سطر مستقل. رمز QR يفتح الطلب للموظف، ومن ليس له دخول لا يرى شيئاً. في النظام تكون بلغة صفحات الزبون؛ هنا تتبع لغة المعرض.', 1042,
        [(WATCH, 'أسود · 41', 1, 85000), (CABLE, 'أسود · 2 م', 2, 5000)], 90000, c('0770 000 0000', 'num') + f'<p>{c(PLACE)}</p>', 'order.html')
invoice('invoice-direct', 'فاتورة بيع مباشر', 'الورقة نفسها بلا بيانات زبون.', 1038, [('شاحن سريع 65W', '', 1, 18000)], 18000, '', 'order-direct-done.html')

BILL = [(n, v, q, m) for n, v, _, m, q in SOLD]
invoice('invoice-service', 'فاتورة فيها خدمة', 'لا يتغير شيء: الخدمة سطر مثل غيره.', 1043, BILL, 38000, '', 'order-service-done.html')
invoice('invoice-service-80', 'الفاتورة نفسها على ورق 80 ملم', 'المحتوى نفسه في عمود واحد ضيق.', 1043, BILL, 38000, '', 'order-service-done.html', receipt=True)


def cat_label(x): return c(' › '.join(y.name for y in x.path))


def cat_options(cats, none, skip=None, deepest=3):
    """Every category under its parent, with the names above it in small text. skip: a category cannot go inside itself."""
    rows = [('0', '', f'<span>{t(none)}</span>', t(none))]

    def walk(xs):
        for x in xs:
            if x is skip or len(x.path) > deepest:
                continue
            above = c(' › '.join(y.name for y in x.path[:-1]), 'sm muted') if x.up else ''
            rows.append((str(x.id), '', f'<span class="two">{c(x.name)}{above}</span>', cat_label(x)))
            walk(x.inside)
    walk(cats)
    return rows


def product_cat(chosen=None, show=None): return picker('item.cat', 'cat', cat_options(CATS, 'item.cat.no'), str(chosen.id) if chosen else '0', 'cat.search', show)


# ── products ───────────────────────────────────────────────────────────────────

HIDDEN = ('شاشة هاتف 6.1 بوصة', 'phone-silver', 55000, 4, 38000)
SERVICE = (lambda inner: f'<li><a class="row" href="service.html" data-main>{inner}</a><div class="row" data-sales hidden>{inner}</div></li>')(f'{thumb(None)}<div class="body">{c("تصوير مستندات", "name")}{t("service", cls="sm muted")}</div>')


def good_row(g, i=1):
    n, p, m, q, w = g
    href = 'item' if i == 0 else 'item-hidden' if g is HIDDEN else 'item-simple'
    count = t('store.out', cls='badge bad') if not q else t('left', cls='badge low' if q <= 3 else 'sm muted', n=q)
    whole = f'<span class="sm muted" data-main>{t("wholesale")}: {money(w)}</span>'
    if g is HIDDEN:
        count += t('item.hidden', cls='badge')
    return f'<li><a class="row" href="{href}.html">{pic(p, "thumb")}<div class="body">{c(n, "name")}{whole}</div><div class="end">{money(m, "strong")}{count}</div></a></li>'


def add(key, says, href, kind=''): return f'<a class="btn {kind}" href="{href}.html" {ta(aria_label=says)}>{ico("plus")}{t(key)}</a>'


ADD = f'<div class="adds" data-main>{add("service", "service.add", "service-add")}{add("product", "item.add", "item-add", "primary")}</div>'


def stock(file, title, blurb, main, q=''):
    admin(file, title, 'products', blurb, t('nav.products', 'h1'), f'<div class="stack">{search("items.search", q, "scan-item.html", "سماع stock stock-none stock")}{main}</div>', 'products', action=ADD)


stock('stock', 'المنتجات', 'الاسم والسعر والمتبقي. المخفي عليه علامة، والخدمة بلا سعر ولا عدد. سعر الجملة والإضافة و«المحذوفة» للرئيسي.', f'<div class="links" data-main>{link("items.deleted", "stock-deleted.html", "trash")}</div><ul class="rows">' + good_row(GOODS[0], 0) + good_row(HIDDEN) + SERVICE + ''.join(good_row(g) for g in GOODS[1:]) + '</ul>')
as_sales('stock', 'المنتجات كما تراها المبيعات', 'products', 'للقراءة فقط: بلا سعر جملة ولا إضافة ولا أقسام ولا محذوفة.')
stock('stock-empty', 'لا منتجات بعد', 'أول يوم. الزر نفسه في الأعلى وهنا.', state('box', 'store.empty', None, btn('item.add', 'item-add.html', 'primary', None, 'data-main')))
stock('stock-none', 'لا منتج بهذا الاسم', 'البحث لم يجد شيئاً.', state('search', 'store.none', 'store.none.body', btn('store.all', 'stock.html')), q='طابعة')
admin('stock-deleted', 'المحذوفة', 'products', 'المنتجات والخدمات معاً. المحذوف يختفي من المتجر والقوائم، ويعود بضغطة.', t('items.deleted', 'h1'), '<ul class="rows">' + ''.join(f'<li class="row">{thumb(p)}<div class="body">{c(n, "name")}<span class="sm muted">{c("ميثم")} · {date(d)}</span></div>{btn("restore", "stock.html", "", None)}</li>' for n, p, d in [('سماعة رأس للأطفال', 'headphones-white', '2026-12-20'), ('تغليف هدايا', None, '2026-12-11'), ('كيبل USB-C قصير', 'cable-white', '2026-11-03')]) + '</ul>', 'products', back='stock.html', narrow=True)

MATRIX = f'<table><thead><tr>{t("product.color", "th")}<th class="n">{c("41")}</th><th class="n">{c("45")}</th></tr></thead><tbody>' + ''.join(f'<tr><td><span class="line">{pic(p, "thumb")}{c(n)}</span></td>' + ''.join(f'<td class="n{" strong" if STOCK[k][s] else " muted"}">{STOCK[k][s]}</td>' for s in ('41', '45')) + '</tr>' for k, n, p in COLORS) + '</tbody></table>'


def signed(n): return f'<bdi dir="ltr">{"+" if n > 0 else "−"}{abs(n)}</bdi>'


def at(n): return f' <span class="muted" data-main>{t("log.at", m_a=n)}</span>'
def fix_price(screen): return f'<div data-main>{link("price.fix", screen + ".html")}</div>'
def what(key, extra='', *variants): return f'{t(key)}{extra}' + ''.join(f'<div class="sm">{c(v)}</div>' for v in variants)


# These add up to the stock (15). The first batch was entered at 16,000 by mistake and corrected later.
WATCH_LOG = [
    (what('log.sale', ' ' + c('#1042'), 'أسود · 41'), signed(-1), 'سارة', today('14:20')), (what('log.in', at(63000), '5 × فضي · 45', '3 × وردي · 41') + fix_price('stock-price'), signed(8), 'ميثم', yesterday('10:00')),
    (t('log.price', m_a=80000, m_b=85000), '', 'ميثم', yesterday('09:50')), (what('log.fix', '', 'أسود · 45 (قطعة مكسورة)'), signed(-1), 'ميثم', date('2026-12-20')),
    (f'{t("log.wholesale", m_a=16000, m_b=61000)}<div class="sm">{t("log.in")} {date("2026-12-02")}</div>', '', 'ميثم', date('2026-12-15'), 'main'),
    (what('log.return', ' ' + c('#1019'), 'أسود · 41'), signed(1), 'علي', date('2026-12-14')), (what('log.sale', ' ' + c('#1022'), 'أسود · 45'), signed(-1), 'سارة', date('2026-12-12')),
    (what('log.sale', ' ' + c('#1019'), 'أسود · 41'), signed(-1), 'علي', date('2026-12-10')), (what('log.in', at(61000), '5 × أسود · 41', '2 × أسود · 45', '2 × فضي · 41', '1 × وردي · 45') + fix_price('stock-price'), signed(10), 'ميثم', date('2026-12-02')),
]


def item(file, title, blurb, g=GOODS[0], matrix=MATRIX, hist=None, top='', steps=None, over='', sign=''):
    n, p, m, q, w = g
    hist = WATCH_LOG if hist is None else hist
    if steps is None:
        steps = btn('stock.in', 'stock-in.html' if matrix else 'stock-in-one.html', 'primary', 'plus', 'data-from') + btn('edit', 'item-edit.html', '', 'edit') + btn('stock.fix', 'stock-fix.html') + btn('labels', 'labels.html', '', 'print') + btn('item.delete', 'item-delete.html', 'danger')
    money_rows = [(t('price'), money(m), 'total'), (t('stock.left'), f'<b class="num">{q}</b>', '')]
    whole = f'<div data-main>{facts([(t("wholesale.last"), money(w), "")])}</div>' if q else ''
    main = f'{top}<div class="split"><div class="stack lg"><div class="line">{pic(p, "thumb big")}<div class="grow stack xs">{facts(money_rows)}{whole}</div></div>{matrix}</div>' + (f'<div class="side actions" data-main>{steps}</div>' if steps else '') + (f'<section>{t("history", "h2")}{history(hist)}</section>' if hist else '') + '</div>'
    admin(file, title, 'products', blurb, f'<h1>{c(n)}</h1>{sign}', main, 'products', back='stock.html', over=over)


item('item', 'صفحة المنتج', 'السعر والمتبقي لكل لون ومقاس، والسجل: كل قيد وكل تغيير سعر. تحت كل إدخال «تصحيح سعر الجملة»، والسعر القديم ومن صحّحه يبقيان في السجل. الكمية لا تُكتب، بل تُضاف بقيد.')
as_sales('item', 'المنتج كما تراه المبيعات', 'products', 'السعر والكميات والسجل، بلا سعر جملة ولا أزرار.')
item('item-simple', 'منتج بلا خيارات', 'رقم واحد بدل الجدول.', g=GOODS[6], matrix='', hist=[(f'{t("log.sale")} {c("#1038")}', signed(-1), 'سارة', today('10:10')), (f'{t("log.in")} <span class="muted" data-main>{t("log.at", m_a=11000)}</span>{fix_price("stock-price-one")}', signed(3), 'ميثم', date('2026-12-02'))])
item('item-hidden', 'منتج مخفي عن الزبائن', 'صفحة المنتج نفسها، والعلامة بجانب الاسم. كل شيء آخر كما هو: المخزون والملصقات والبيع.', g=HIDDEN, matrix='', hist=[(f'{t("log.sale")} {c("#1041")}', signed(-1), 'سارة', today('13:05')), (f'{t("log.in")} <span class="muted" data-main>{t("log.at", m_a=38000)}</span>{fix_price("stock-price-one")}', signed(5), 'ميثم', date('2026-12-08'))], sign=t('item.hidden', cls='badge'))
item('item-new', 'بعد إضافة منتج', 'المنتج محفوظ وعدده صفر، والخطوة التالية هي الزر الكبير.', g=('سماعة رأس سلكية', 'headphones-blue', 25000, 0, 0), matrix='', hist=[], top=notice('item.nostock', icon='info'))
item('item-delete', 'تأكيد الحذف', 'السؤال يقول إن المنتج يمكن استرجاعه.', over=dialog('item.delete.title', 'item.delete.body', 'item.delete', 'item.html', 'item-deleted.html'))
item('item-deleted', 'منتج محذوف', 'صفحته وسجله باقيان، والزر الوحيد هو الاسترجاع.', top=notice('item.deleted', 'warn', 'trash'), steps=btn('restore', 'item.html', 'primary', 'undo'))


def color_row(name, image, gone=False):
    shown = pic(image, 'thumb') if image else '<span class="thumb blank">' + ico('image') + '</span>'
    swap = f'<button type="button" class="swap" {ta(aria_label="item.picture.change")}>{shown}</button>'
    return f'<li class="row{" gone" if gone else ""}" data-soft>{swap}<input class="input grow" value="{name}" dir="auto"{" disabled" if gone else ""} {ta(aria_label="item.color.name", placeholder="item.color.name")}>{SOFT("item.color.delete")}</li>'


def value(v, gone=False):
    shown = c(v) if v else f'<input class="input" {ta(aria_label="item.value.add")}>'
    return f'<span class="value{" gone" if gone else ""}" data-soft>{shown}{SOFT("remove")}</span>'


# one press deletes, and the same place restores
SOFT = lambda key: f'<button type="button" class="iconbtn del" {ta(aria_label=key)}>{ico("trash")}</button><button type="button" class="btn back">{t("restore")}</button>'


def grows(items, template, key, tag, cls):
    return f'<{tag} class="{cls}">{items}</{tag}><template>{template}</template><div>{btn(key, None, "", "plus", "data-grow")}</div>'


HIDE = f'<label class="tick"><input type="checkbox"><span>{t("item.hide", cls="label")}{t("item.hide.hint", cls="hint")}</span></label>'


def item_form(new, cat=None):
    colors = '' if new else color_row('أسود', 'watch-black') + color_row('فضي', 'watch-silver') + color_row('وردي', 'watch-rose') + color_row('أزرق', 'watch-silver', True)
    pics = f'<div class="stack">{LOGO if new else ""}{grows(colors, color_row("", None), "item.color.add", "ul", "rows")}</div>'
    sizes = grows('' if new else value('41') + value('45') + value('49', True), value(''), 'item.value.add', 'div', 'choices')
    codes = '' if new else f'<div class="field">{t("item.barcode", cls="label")}{t("item.barcode.hint", cls="hint")}<ul class="rows">' + ''.join(f'<li class="row">{c(v, "codename")}<input class="input grow" inputmode="numeric" value="{"6290000000017" if i == 0 else ""}" aria-label="{v}">{iconbtn("scan", "scan.open", "scan-item.html", attr="data-from")}</li>' for i, (v, _, _) in enumerate(VARIANTS)) + '</ul></div>'
    if new:
        codes = field('item.barcode', f'<div class="line"><input class="input" id="code" inputmode="numeric">{iconbtn("scan", "scan.open", "scan-item.html", attr="data-from")}</div>', 'item.barcode.hint', 'code')
    about = '' if new else escape(ABOUT)
    more = f'<details{"" if new else " open"}><summary class="opt-title">{t("item.more")}{ico("down")}</summary><div class="stack lg">{text("item.words", "words", "" if new else "ساعات، سمارت ووتش", "item.words.hint")}{codes}</div></details>'
    return (f'<form class="stack lg">{field("item.pictures", pics, "item.pictures.hint")}{text("item.name", "name", "" if new else WATCH)}{amount("price", "price", "" if new else "85,000", "item.price.hint")}{cat or product_cat()}'
            f'{field("item.about", f"<textarea class={chr(34)}input{chr(34)} id={chr(34)}about{chr(34)} dir={chr(34)}auto{chr(34)}>{about}</textarea>", None, "about")}'
            f'<div class="stack">{text("item.option", "option", "" if new else "المقاس", "item.option.hint", ph="item.option.ph")}{sizes}</div>{HIDE}{more}<div class="bar">{btn("save", "item-new.html" if new else "item.html", "primary wide")}</div></form>')


admin('item-add', 'إضافة منتج', 'products', 'المطلوب: صورة واسم وسعر. الباقي اختياري، ومنه الوصف، والألوان والأحجام تُضاف بزر. «إخفاء عن الزبائن» لما يُباع داخل المحل فقط. لا خانة كمية، لأنها تأتي من قيد الإدخال.', t('item.add', 'h1'), item_form(True), 'products', back='stock.html', narrow=True)
for file, title, blurb, box in [
    ('item-cat-open', 'اختيار القسم: القائمة مفتوحة', 'قائمة اللغة نفسها. كل قسم وتحته مكانه، فلا يلتبس اسمان متشابهان. أولها «بلا قسم». لا تظهر الخانة في محل بلا أقسام.', product_cat(show='')),
]:
    admin(file, title, 'products', blurb, t('item.add', 'h1'), item_form(True, box), 'products', back='stock.html', narrow=True)
admin('item-edit', 'تعديل منتج', 'products', 'كل لون صورة واسم، والضغط على الصورة يبدّلها. اللون أو المقاس المحذوف يبقى باهتاً ويُسترجع من مكانه. السعر واحد للمنتج كله.', f'<h1>{t("item.edit")}</h1>', item_form(False, product_cat(Cat.all[[x.name for x in Cat.all].index('ساعات')])), 'products', back='item.html', narrow=True)


# ── services ───────────────────────────────────────────────────────────────────
def service_form(name, more='', **k):
    form = f'<form class="stack lg">{text("service.name", "name", name, "service.name.hint")}<div class="bar">{btn("save", "stock.html", "primary wide")}</div></form>'
    return dict(main=form + more, tab='products', back='stock.html', narrow=True, **k)


DELETE = f'<div>{btn("service.delete", "service-delete.html", "danger")}</div>'
SERVICE_HEAD = f'<h1>{c("تصوير مستندات")}</h1>{t("service", cls="badge")}'
admin('service-add', 'إضافة خدمة', 'products', 'خانة واحدة. بعد الحفظ يعود إلى القائمة، لأن الخدمة جاهزة للبيع فوراً.', t('service.add', 'h1'), **service_form(''))
admin('service', 'صفحة الخدمة', 'products', 'للرئيسي فقط: الاسم يُعدّل هنا مباشرة، فلا شاشة تعديل. سطرها في القائمة لا يُضغط عند المبيعات.', SERVICE_HEAD, **service_form('تصوير مستندات', DELETE))
admin('service-delete', 'تأكيد حذف الخدمة', 'products', 'السؤال نفسه في حذف المنتج. بعده يعود إلى القائمة، والاسترجاع من «المحذوفة».', SERVICE_HEAD, **service_form('تصوير مستندات', DELETE, over=dialog('service.delete.title', 'service.delete.body', 'service.delete', 'service.html', 'stock.html')))


def qty_rows(values, hint):
    return '<ul class="rows qty">' + ''.join(f'<li class="row">{pic(p, "thumb")}<div class="body">{c(n, "name")}{t(hint, cls="sm muted", n=q)}</div><input class="input" inputmode="numeric" value="{v}" placeholder="0" aria-label="{n}"></li>' for (n, p, q), v in zip(VARIANTS, values)) + '</ul>'


def stock_in(file, title, blurb, name, rows, price, back):
    admin(file, title, 'products', blurb, t('stock.in', 'h1'), f'<form class="stack lg"><div class="line">{c(name, "name grow strong")}{btn("scan.open", "scan-stock.html", "", "scan", "data-from")}</div>{rows}{amount("wholesale", "w", price, "stock.in.hint")}{text("note", "note")}<div class="bar">{btn("stock.in.save", back, "primary wide")}</div></form>', 'products', back=back, narrow=True)


stock_in('stock-in', 'إدخال بضاعة', 'من صفحة المنتج مباشرة: كمية لكل خيار، وسعر الجملة، وملاحظة. المسح يزيد الكمية بدل الكتابة.', WATCH, qty_rows(['', 5, 2, '', '', 3], 'left'), '63,000', 'item.html')
stock_in('stock-in-one', 'إدخال بضاعة لمنتج بلا خيارات', 'خانة كمية واحدة.', 'شاحن سريع 65W', field('qty', '<input class="input" id="q" inputmode="numeric" value="10">', None, 'q'), '11,000', 'item-simple.html')
def price_fix(file, title, blurb, name, when, pieces, price, back):
    admin(file, title, 'products', blurb, t('price.fix', 'h1'), f'<form class="stack lg"><div class="stack xs">{c(name, "strong")}<div>{t("log.in")} · {when}</div>{"".join(c(p, "muted") for p in pieces)}</div>{amount("price.right", "w", f"{price:,}", "price.hint")}<div class="bar">{btn("save", back, "primary wide")}</div></form>', 'products', back=back, narrow=True)


price_fix('stock-price', 'تصحيح سعر الجملة', 'للرئيسي فقط، ولإدخال واحد. يُصحّح معه ربح ما بيع من تلك الدفعة، ويُسجّل السعر القديم في سجل المنتج.', WATCH, yesterday('10:00'), ['5 × فضي · 45', '3 × وردي · 41'], 63000, 'item.html')
price_fix('stock-price-one', 'تصحيح سعر الجملة لمنتج بلا خيارات', 'الخانة نفسها.', 'شاحن سريع 65W', date('2026-12-02'), [], 11000, 'item-simple.html')
admin('stock-fix', 'تصحيح العدد', 'products', 'يكتب الرئيسي العدد الموجود فعلاً، والنظام يسجّل الفرق كقيد تصحيح. القيود القديمة لا تُمس.', t('stock.fix', 'h1'),
      f'<form class="stack lg">{t("stock.fix.body", "p", "muted")}{qty_rows([q for _, _, q in VARIANTS], "stock.recorded")}{text("stock.fix.why", "why")}<div class="bar">{btn("stock.fix.save", "item.html", "primary wide")}</div></form>', 'products', back='item.html', narrow=True)
admin('labels', 'ملصقات QR', 'products', 'عدد الملصقات لكل خيار، والبداية من المتبقي في المخزون. الملصق بلا سعر، فلا يُعاد طبعه عند تغييره.', t('labels', 'h1'),
      f'<div class="split"><form class="side stack noprint">{qty_rows([q or "" for _, _, q in VARIANTS], "left")}{btn("print", None, "primary wide", "print", "data-print")}</form><div class="labels" data-labels>' + ''.join(f'<div data-label="{i}"><img src="{IMG}/qr-{i + 1}.svg" alt=""><div>{c(WATCH)}<br><b>{c(n)}</b></div></div>' for i, (n, _, q) in enumerate(VARIANTS) for _ in range(q)) + '</div></div>', 'products', back='item.html')


def scan(file, title, blurb, back, below, view=None, tab='orders', group='products'):
    view = view or f'<div class="camera"><div class="box"><img src="{IMG}/qr-1.svg" alt=""></div><div class="frame"></div></div>'
    admin(file, title, group, blurb, t('scan.open', 'h1'), f'<div class="stack">{view}{below}</div>', tab, back=back, narrow=True, returns=True)


ADDED = lambda rows, done: f'<ul class="rows">{"".join(rows)}</ul><div class="bar">{btn("scan.done", done, "primary wide", None, "data-return=added")}</div>'
scan('scan', 'المسح لإضافة منتجات إلى الطلب', 'الكاميرا تبقى مفتوحة، وكل رمز يُضاف تحتها. تقرأ ملصقنا وباركود المصنع. قارئ USB يكتب في خانة البحث ولا يحتاج هذه الشاشة.', 'order-manual.html', ADDED([line(WATCH, 'أسود · 41', 'watch-black', 85000, 1)], 'order-direct.html'))
scan('scan-stock', 'المسح لإدخال بضاعة', 'كل مسحة تزيد عدد الخيار بواحد.', 'stock-in.html', ADDED([f'<li class="row">{pic("watch-black", "thumb")}<div class="body">{c("أسود · 41", "name")}</div>{stepper(3)}</li>'], 'stock-in.html'), tab='products')
scan('scan-item', 'المسح لفتح منتج', 'قراءة واحدة ثم يعود: من قائمة المنتجات يفتح المنتج، ومن خانة الباركود يملؤها. اضغط الصورة لمحاكاة القراءة.', 'stock.html', t('scan.point', 'p', 'muted'), f'<a class="camera" href="item.html" data-return {ta(aria_label="scan.open")}><div class="box"><img src="{IMG}/qr-1.svg" alt=""></div><div class="frame"></div></a>', tab='products')
scan('scan-unknown', 'رمز غير معروف', 'تنبيه لا يوقف المسح.', 'order-manual.html', notice('scan.unknown', 'warn') + ADDED([line(WATCH, 'أسود · 41', 'watch-black', 85000, 1)], 'order-direct.html'))
scan('scan-blocked', 'الكاميرا ممنوعة', 'الهاتف رفض إذن الكاميرا. البحث بالاسم يبقى بديلاً.', 'order-manual.html', '', state('camera', 'scan.blocked', 'scan.blocked.body', btn('scan.search', 'order-manual.html', 'primary')))

# ── reports, users, settings ───────────────────────────────────────────────────

def total(n): return f'<bdi class="num" dir="ltr">{"−" if n < 0 else ""}{abs(n):,}</bdi>'


def report(first, columns, rows):
    """The first column of numbers is the one that is read, the others stand behind it. The last row of a sum is net."""
    head = f'<th>{t(first)} <bdi>({t("currency")})</bdi></th>' + ''.join(t(k, 'th', 'n') for k in columns)
    return f'<table class="report"><thead><tr>{head}</tr></thead><tbody>' + ''.join(f'<tr{" class=net" if name == t("rep.net") else ""}><td>{name}</td>' + ''.join(f'<td class="n">{total(n)}</td>' for n in ns) + '</tr>' for name, *ns in rows) + '</tbody></table>'


LOW = [('مكبّر صوت محمول', '', 'speaker-blue', 0), (WATCH, 'أسود · 45', 'watch-black', 0), (WATCH, 'وردي · 45', 'watch-rose', 1), ('حامل هاتف للسيارة', '', 'holder-black', 1), (WATCH, 'فضي · 41', 'watch-silver', 2), ('شاحن سريع 65W', '', 'charger-white', 2), (WATCH, 'وردي · 41', 'watch-rose', 3)]
PERIODS = ('rep.today', 'rep.month', 'rep.last')
STAFF = report('rep.staff', PERIODS, [(c('سارة'), 566000, 8900000, 7700000), (c('علي'), 125000, 5350000, 5200000)])


def sums(first, columns, *periods):
    """periods: (sales, orders, profit, losses, expenses). The net is what is left after the last three."""
    names = [t(k) for k in ('rep.sales', 'nav.orders', 'rep.profit', 'rep.lost', 'exp', 'rep.net')]
    return report(first, columns, list(zip(names, *[(*p, p[2] - p[3] - p[4]) for p in periods])))


admin('reports', 'التقارير', 'manage', 'صفحة واحدة بلا رسوم. من المبيعات إلى الصافي في ترتيب الحساب، ثم السنتان في جدول ثانٍ. اليوم هنا صافيه تحت الصفر، لأن راتباً دُفع فيه: علامة ناقص بلا لون. «المطلوب من شركة التوصيل» يُفتح من هنا.', t('nav.reports', 'h1'),
      f'<section>{sums("rep.summary", PERIODS, (691000, 5, 119000, 0, 505000), (14250000, 131, 2381000, 61000, 1138000), (12900000, 118, 2145000, 38000, 1090000))}{t("rep.nofee", "p", "hint")}</section>'
      f'<ul class="rows"><li><a class="row" href="orders-done.html"><span class="grow">{t("settle.owed")}</span>{money(250000, "strong")}{ico("go", "go")}</a></li></ul>'
      f'<section>{sums("rep.years", ("rep.year", "rep.year.last"), (151300000, 1402, 25260000, 512000, 13040000), (98450000, 927, 16380000, 405000, 11900000))}</section><section>{STAFF}</section>'
      f'<section>{t("rep.low", "h2")}<ul class="rows">' + ''.join(f'<li><a class="row" href="{"item" if n == WATCH else "item-simple"}.html">{pic(p, "thumb")}<div class="body">{c(n, "name")}{c(v, "muted") if v else ""}</div>{t("left", cls="badge low", n=q) if q else t("store.out", cls="badge bad")}</a></li>' for n, v, p, q in LOW) + '</ul></section>', 'reports', narrow=True)


# ── expenses ──────────────────────────────────────────────────────────────────

TODAY = '2026-12-30'


def expense(what, n, day, who, off=''):
    when = t('rep.today') if day == TODAY else date(day)
    gone = f'<div class="sm muted">{t("exp.off", cls="strong")} · {c(off)} · {today("11:20")}</div>' if off else ''
    end = '' if off else iconbtn('close', 'exp.cancel', 'expense-cancel.html')
    return f'<li class="row expense{" off" if off else ""}"><div class="body">{c(what, "name")}<div class="sm muted"><span data-when>{when}</span> · {c(who)}</div>{gone}</div>{money(n, "strong")}{end}</li>'


EXPENSES = [('ماء', 5000, TODAY, 'سارة'), ('راتب علي', 500000, TODAY, 'ميثم'), ('ورق طباعة', 50000, '2026-12-22', 'سارة'), ('إنترنت', 45000, '2026-12-10', 'ميثم'), ('حبر الطابعة', 38000, '2026-12-05', 'سارة')]
RENT = ('إيجار المحل', 5000000, '2026-12-01', 'ميثم')
LAST = [('راتب علي', 500000, '2026-11-30', 'ميثم')]


def expenses(file, title, blurb, rows, over=''):
    day = field('exp.day', f'<input class="input" type="date" id="day" value="{TODAY}" max="{TODAY}">', None, 'day')
    need = lambda box, key: box[:-6] + f'<span class="sm bad-text strong" data-t="{key}" data-need hidden>{escape(plain(key))}</span></div>'
    form = f'<form class="stack" data-expense>{need(text("exp.what", "what", ph="exp.what.ph"), "exp.what.need")}<div class="pair">{need(amount("exp.amount", "amount"), "exp.amount.need")}{day}</div><button class="btn primary wide">{t("save")}</button><template>{expense("", 0, TODAY, "ميثم")}</template></form>'
    shown = '<ul class="rows" data-expenses>' + ''.join(expense(*r) for r in rows) + '</ul>' + ('' if rows else state('list', 'exp.none'))
    admin(file, title, 'manage', blurb, t('exp', 'h1'), form + shown, 'expenses', narrow=True, over=over)


expenses('expenses', 'الصرفيات', 'للرئيسي فقط. الإضافة في أعلى القائمة نفسها: وصف ومبلغ وحفظ، واليوم مكتوب مسبقاً. الملغاة تبقى في مكانها مع من ألغاها، ولا تُحسب.', EXPENSES + [('إيجار المحل', 500000, '2026-12-01', 'ميثم'), (*RENT, 'ميثم')] + LAST)
expenses('expenses-empty', 'لا صرفيات بعد', 'النموذج نفسه، والقائمة فارغة.', [])
expenses('expense-cancel', 'تأكيد إلغاء صرفية', 'لا تعديل: الخطأ يُلغى ويُكتب من جديد. السؤال يعرض الوصف والمبلغ واليوم حتى لا تُلغى غيرها.', EXPENSES + [RENT] + LAST,
         dialog('exp.cancel.title', f'<p>{c(RENT[0])} · {money(RENT[1])} · {date(RENT[2])}</p>', 'exp.cancel', 'expenses.html', 'expenses.html'))

PEOPLE = [('user-owner', 'ميثم', 'owner@example.com', 'owner', 'done'), ('user', 'سارة', 'sara@example.com', 'main', ''), ('user', 'علي', 'ali@example.com', 'sales', ''), ('user', None, 'new@example.com', 'sales', 'wait'), ('user-banned', 'حسن', 'hasan@example.com', 'sales', 'ban')]


def person(h, name, mail, role, flag):
    extra = t('user.waiting', cls='badge low') if flag == 'wait' else t('user.banned', cls='badge bad') if flag == 'ban' else ''
    inner = f'<div class="body">{c(name, "name") if name else c(mail, "name")}{c(mail, "sm muted") if name else ""}</div><div class="end">{t("role." + role, cls="muted")}{extra}</div>'
    return f'<li><div class="row">{inner}</div></li>' if role == 'owner' else f'<li><a class="row" href="{h}.html">{inner}</a></li>'


admin('users', 'المستخدمون', 'manage', 'الاسم يأتي من Google عند أول دخول، فلا يُكتب. سطر المالك لا يُضغط، لأن حسابه لا يُعدّل ولا يُحظر.', t('nav.users', 'h1'), '<ul class="rows">' + ''.join(person(*p) for p in PEOPLE) + '</ul>', 'users', back='more.html', in_bar=True, action=btn('add', 'user-add.html', 'primary', 'plus'), narrow=True)
ROLES = lambda on: field('user.role', choices('role', [('sales', t('role.sales')), ('main', t('role.main'))], on), 'user.role.hint')
admin('user-add', 'إضافة مستخدم', 'manage', 'بريد ودور فقط. لا تُرسل دعوة؛ يدخل الموظف بحساب Google هذا.', t('user.add', 'h1'), f'<form class="stack lg">{text("user.email", "mail", "new@example.com", "user.email.hint", kind="email")}{ROLES("sales")}<div class="bar">{btn("add", "users.html", "primary wide")}</div></form>', 'users', back='users.html', narrow=True)
USER = lambda: f'<form class="stack lg">{c("ali@example.com", "muted")}{ROLES("sales")}{btn("save", "users.html", "primary wide")}</form><section class="actions rule">{btn("user.logout", "users.html")}{btn("user.ban", "user-ban.html", "danger")}</section>'
admin('user', 'صفحة مستخدم', 'manage', 'الدور، وتسجيل الخروج من كل الأجهزة، والحظر. لا حذف للمستخدمين، لأن أسماءهم في السجلات.', f'<h1>{c("علي")}</h1>', USER(), 'users', back='users.html', narrow=True)
admin('user-ban', 'تأكيد الحظر', 'manage', 'الأثر فوري، ويمكن رفعه.', f'<h1>{c("علي")}</h1>', USER(), 'users', back='users.html', narrow=True, over=dialog('user.ban.title', 'user.ban.body', 'user.ban', 'user.html', 'user-banned.html'))
admin('user-banned', 'مستخدم محظور', 'manage', 'لا دور يُعدّل هنا، بل رفع الحظر فقط.', f'<h1>{c("علي")}</h1>', f'<div class="stack">{c("ali@example.com", "muted")}{notice("user.banned.body", "bad", "lock")}{btn("user.unban", "user.html", "primary wide")}</div>', 'users', back='users.html', narrow=True)

def cat_rows(cats, opened=()):
    rows = ''
    for x in cats:
        edit = f'<a class="iconbtn" href="{"cat-edit" if x.inside else "cat-edit-in" if x.up else "cat-edit-top"}.html" {ta(aria_label="edit", title="edit")}>{ico("edit")}</a>'
        body = f'{cat_face(x, "small")}<span class="body">{c(x.name, "name")}{t("cats.count", cls="sm muted", n=x.total)}</span>'
        rows += f'<li><details{" open" if x in opened else ""}><summary class="row">{body}{ico("down")}</summary><ul>{cat_rows(x.inside, opened)}</ul></details>{edit}</li>' if x.inside else f'<li><div class="row">{body}</div>{edit}</li>'
    return rows


CAT_NEW = lambda: btn('add', 'cat-add.html', 'primary', 'plus')
admin('cats', 'الأقسام', 'admincats', 'للرئيسي فقط. من «المزيد» على الهاتف، ومن الشريط على الحاسوب. الضغط على السطر يفتح ما داخله، والقلم يعدّل. العدد يشمل ما تحت القسم. الفارغ يظهر هنا ولا يظهر للزبون.', t('cats', 'h1'), f'<ul class="rows cattree">{cat_rows(CATS, [AUDIO, PHONES])}</ul>', 'cats', back='more.html', in_bar=True, action=CAT_NEW(), narrow=True)
admin('cats-empty', 'لا أقسام بعد', 'admincats', 'المتجر يعمل بلا أقسام كما هو اليوم.', t('cats', 'h1'), state('list', 'cats.none', 'cats.none.body', btn('cat.add', 'cat-add.html', 'primary')), 'cats', back='more.html', in_bar=True, narrow=True)


def inside(chosen=None, skip=None, show=None, room=2):
    """room: the last level that can still hold this category with what is inside it."""
    return picker('cat.inside', 'up', cat_options(CATS, 'cat.top', skip, room), str(chosen.id) if chosen else '0', 'cat.search', show)


def cat_picture(image=None, wait=False, bad=None):
    """The logo's field: empty, uploading, chosen, or an error."""
    inner = f'<span class="face">{pic(image, "")}</span>' if image else ico('image')
    says = t('picture.uploading' if wait else 'item.picture.change' if image else 'pick.image')
    clear = f'<div>{btn("remove")}</div>' if image else ''
    note = t(bad, cls='sm bad-text strong') if bad else t('cat.picture.hint', cls='hint')
    return f'<div class="field">{t("cat.picture", cls="label")}<button type="button" class="dropzone">{inner}{says}</button>{note}{clear}</div>'


def cat_form(name, up, after='', bad=None, back='cats.html', key='save', top='', picture=''):
    return f'<form class="stack lg">{top}{text("cat.name", "name", name, bad=bad)}{picture or cat_picture()}{up}{after}<div class="bar">{btn(key, back, "primary wide")}</div></form>'


def cat_order(x):
    near = [y for y in (x.up.inside if x.up else CATS) if y is not x]
    before = (x.up.inside if x.up else CATS).index(x)
    options = ''.join(f'<option{attrs("cat.behind", {"name": y.name})}{" selected" if i + 1 == before else ""}>{escape(plain("cat.behind", name=y.name))}</option>' for i, y in enumerate(near))
    return field('cat.after', f'<select class="input" id="after">{t("cat.first", "option")}{options}</select>', None, 'after').replace('class="field"', 'class="field" data-order', 1)


def cat_edit(file, title, blurb, x, show=None, over='', top='', to=None, picture=None):
    """to: the new place. The order field is gone then, because a moved category goes to the end."""
    room = 2 if not x.inside else 1
    more = f'<section class="actions rule">{btn("cat.delete", "cat-delete-no.html" if x.inside else "cat-delete-linked.html" if x.count else "cat-delete.html", "danger")}</section>'
    admin(file, title, 'admincats', blurb, t('cat.edit', 'h1'), cat_form(x.name, inside(to or x.up, x, show, room), '' if to else cat_order(x), top=top, picture=picture or cat_picture(PICTURES.get(x.name))) + more, 'cats', back='cats.html', narrow=True, over=over)


admin('cat-add', 'إضافة قسم', 'admincats', 'اسم، وصورة لمن يريد، ومكان. الجديد يأتي في آخر مستواه.', t('cat.add', 'h1'), cat_form('', inside(), key='add'), 'cats', back='cats.html', narrow=True)
cat_edit('cat-edit', 'تعديل قسم', 'التسمية والنقل والترتيب في نموذج واحد: الاسم، وداخل أي قسم، وبعد أي قسم. بلا سحب، لأنه صعب على الهاتف.', PHONES)
cat_edit('cat-edit-in', 'تعديل قسم في المستوى الثالث', 'النموذج نفسه.', EAR)
cat_edit('cat-edit-top', 'تعديل قسم رئيسي', 'فارغ، فلا يظهر للزبون. الترتيب بين الأقسام الرئيسية.', PRINTERS)
cat_edit('cat-move', 'نقل قسم', 'تظهر الأماكن الممكنة فقط: لا القسم نفسه، ولا مكان يتجاوز به العمق حدّه.', EAR, show='')
cat_edit('cat-refused', 'نقل مرفوض', 'حين يغيّر شخصان الأقسام في اللحظة نفسها. سطر واحد فوق النموذج. «الترتيب» يختفي متى تغيّر المكان، لأن المنقول يأتي في آخر مكانه الجديد.', EAR, to=AUDIO, top=notice('cat.refused', 'bad'))
cat_edit('cat-pic-up', 'صورة القسم: جارٍ الرفع', 'تُرفع لحظة اختيارها. الحفظ ينتظر انتهاء الرفع.', PRINTERS, picture=cat_picture(wait=True))
cat_edit('cat-pic-bad', 'صورة القسم: خطأ', 'الخطأ مكان التلميح. للصورة الكبيرة جداً سطر آخر في المكان نفسه. القسم يُحفظ بلا صورة أيضاً.', PRINTERS, picture=cat_picture(bad='picture.unreadable'))
admin('cat-same', 'اسم مكرر', 'admincats', 'الاسم نفسه مسموح في مكان آخر.', t('cat.add', 'h1'), cat_form('سماعات', inside(AUDIO), bad='cat.same', key='add'), 'cats', back='cats.html', narrow=True)


def cat_delete(file, title, blurb, x, back, count=None):
    """Three answers: refused while categories are inside it, a clear agreement while products are linked, or the usual question."""
    name, count = {'name': x.name}, count or x.count
    changed = notice('cat.delete.changed', 'warn') if count != x.count else ''
    if x.inside:
        head, body, button = t('cat.delete.no', 'h2', **name), t('cat.delete.no.body', 'p', n=len(x.inside)), ''
    elif count:
        head, body, button = t('cat.delete.title', 'h2', **name), t('cat.delete.linked', 'p', n=count), f'<a class="btn wide danger primary" href="cats.html">{t("cat.delete.unlink", n=count)}</a>'
    else:
        head, body, button = t('cat.delete.title', 'h2', **name), t('cat.delete.body', 'p'), btn('cat.delete', 'cats.html', 'wide danger primary')
    over = f'<div class="veil"><div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="dt">{head.replace("<h2", "<h2 id=dt", 1)}{changed}{body}<div class="actions">{button}{btn("back", back, "wide")}</div></div></div>'
    cat_edit(file, title, blurb, x, over=over)


cat_delete('cat-delete', 'حذف قسم بلا منتجات', 'السؤال المعتاد.', PRINTERS, 'cat-edit-top.html')
cat_delete('cat-delete-linked', 'حذف قسم فيه منتجات', 'الزر يقول ما يفعله: يفك الربط ثم يحذف القسم. المنتجات تبقى. من يريد نقلها أولاً يرجع.', EAR, 'cat-edit-in.html')
cat_delete('cat-delete-no', 'حذف قسم داخله أقسام', 'لا يُحذف، ولا زر إلا الرجوع.', PHONES, 'cat-edit.html')
cat_delete('cat-delete-changed', 'تغيّر العدد قبل الحذف', 'لم يُحذف شيء. السؤال يعود بالعدد الجديد.', EAR, 'cat-edit-in.html', 13)

ACCENTS = ['1746c7', '0b6b57', 'b3261e', '9a4a00', '7a2fb5', '14161a']
swatches = choices('accent', [(a, f'<i class="swatch" style="background:#{a}"></i>') for a in ACCENTS], '1746c7', 'sw')
ME = lambda cls='', n='': f'<section class="stack {cls}">{"" if n else t("set.me", "h2")}{language("set.mylang", "mylang" + n)}<div class="choices">{btn("logout", "login.html")}{btn("logout.all", "login.html")}</div></section>'
admin('settings', 'الإعدادات', 'manage', 'ما في الإعداد الأول، ومعه أجرة التوصيل ومدة إلغاء الطلب المدفوع ولون المحل. العملة مقفلة لأن فيه منتجات. حساب الموظف أسفلها على الحاسوب، وفي «المزيد» على الهاتف.', f'<h1 data-main>{t("nav.settings")}</h1><h1 data-sales hidden>{t("set.me")}</h1>',
      f'<form class="stack lg" data-main>{t("set.shop", "h2")}{text("set.name", "name", SHOP)}{text("set.phone", "phone", "+964 770 000 0000", "set.phone.hint", "tel")}{amount("order.fee", "fee", f"{FEE:,}", "set.fee.hint")}{amount("set.cancel", "cancel-days", "3", "set.cancel.hint", unit="set.days")}{language("set.lang", "lang")}{field("set.accent", swatches)}{field("set.logo", LOGO, "set.logo.hint")}{text("set.currency", "cur", "IQD", "set.currency.locked", off=True)}{btn("save", None, "primary wide", None, "data-saved")}</form><div class="only-md" data-main>{ME("rule grow")}</div><div data-sales hidden>{ME(n="-sales")}</div>', 'settings', back='more.html', in_bar=True, narrow=True)
NEW_TAB = ' target="_blank" rel="noopener"'
MORE = [('cats', 'list', 'cats'), ('users', 'users', 'nav.users'), ('settings', 'gear', 'more.shop'), ('products', 'store', 'more.store')]
admin('more', 'المزيد', 'manage', 'للهاتف وللرئيسي فقط: ما يُفتح أقل من غيره، ثم حساب الموظف نفسه. على الحاسوب كل صفحة في الشريط، فلا حاجة إليها.', t('nav.more', 'h1'),
      '<ul class="rows">' + ''.join(f'<li><a class="row" href="{h}.html"{NEW_TAB if i == "store" else ""}>{ico(i)}<span class="body">{t(k, cls="name")}</span>{ico("go", "go")}</a></li>' for h, i, k in MORE) + f'</ul>{ME()}', 'more', narrow=True)
as_sales('settings', 'حسابي كما تراه المبيعات', 'manage', 'لغة الموظف وخروجه فقط.')

write_locales()
write_gallery(ROOT, SCREENS)
names = {s['file'] for s in SCREENS}
for old in (ROOT / 'screens').glob('*.html'):
    if old.stem not in names:
        old.unlink()
    for target in re.findall(r'href="([\w-]+)\.html', old.read_text(encoding='utf-8') if old.exists() else ''):
        assert target in names, (old.name, 'links to a missing screen', target)
print(len(SCREENS), 'screens')
