"""The shared pieces every screen is made of. Screens live in build-screens.py."""
from html import escape
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parent.parent
LOCALES = {p.stem: json.loads(p.read_text(encoding='utf-8')) for p in sorted((ROOT / 'assets/locales').glob('*.json'))}
AR = LOCALES['ar']
IMG = '../assets/images'
SHOP = 'محل تجريبي'
USED = {'dir', 'money'}
SCREENS = []

ICONS = {
    'user': '<circle cx="12" cy="8" r="3.500"/><path d="M5 20a7 6 0 0 1 14 0"/>',
    'more': '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    'cash': '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 12h.01M17.5 12h.01"/>',
    'grid': '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    'picture': '<circle cx="8.5" cy="7.5" r="2"/><path d="M3 18.5l5.5-6 4 4 3-3 5.5 5"/>',
    'close': '<path d="M6 6l12 12M18 6L6 18"/>',
    'list': '<path d="M4 7h16M4 12h16M4 17h10"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 'cart': '<circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/><path d="M2 3h3l2.6 12h11L21 7H6"/>',
    'back': '<path d="M15 5l-7 7 7 7"/>', 'go': '<path d="M9 5l7 7-7 7"/>', 'down': '<path d="M6 9l6 6 6-6"/>', 'plus': '<path d="M12 5v14M5 12h14"/>', 'minus': '<path d="M5 12h14"/>',
    'trash': '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', 'scan': '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>', 'orders': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    'box': '<path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/>', 'chart': '<path d="M5 20v-8M12 20V4M19 20v-5"/>', 'gear': '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'alert': '<path d="M12 4l9 16H3zM12 10v4M12 17v.1"/>', 'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>', 'check': '<path d="M5 13l4 4L19 7"/>', 'phone': '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    'edit': '<path d="M4 20h4L19 9l-4-4L4 16z"/>', 'print': '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>', 'share': '<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>', 'lock': '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    'image': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="M4 17l5-4 3 2 4-4 4 4"/>', 'users': '<circle cx="9" cy="8" r="3.500"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3.500 3.500 0 0 1 0 6.500M17.500 15a6 6 0 0 1 3.500 5"/>',
    'undo': '<path d="M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3"/>', 'camera': '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>', 'offline': '<path d="M4 4l16 16M8.500 15.500a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4-2.300M19 12a10 10 0 0 0-5-2.700M12 19v.1"/>', 'store': '<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0M10 20v-5h4v5"/>',
    'send': '<path d="M4 12l16-8-5 16-3-6z"/>',
}
G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'


def money_ar(n):
    return AR['money'].replace('{n}', f'{n:,}')


def plain(key, **p):
    """The Arabic text of a key. A parameter whose name starts with m_ is an amount."""
    USED.add(key)
    return re.sub(r'\{(\w+)\}', lambda m: money_ar(p[m[1]]) if m[1].startswith('m_') else str(p[m[1]]), AR[key])


def attrs(key, p):
    return f' data-t="{key}"' + (f" data-p='{escape(json.dumps(p, ensure_ascii=False), quote=False)}'" if p else '')


def t(key, tag='span', cls='', **p):
    return f'<{tag}{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}{attrs(key, p)}>{escape(plain(key, **p))}</{tag}>'


def ta(**pairs):
    """Translated attributes: ta(placeholder='key', aria_label='key')."""
    pairs = {k.replace('_', '-'): v for k, v in pairs.items()}
    return f"data-a='{json.dumps(pairs)}' " + ' '.join(f'{k}="{escape(plain(v))}"' for k, v in pairs.items())


def c(text, cls=''):
    """Content of the shop: never translated."""
    return f'<bdi{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>{escape(str(text))}</bdi>'


def money(n, cls='', extra=''):
    return f'<bdi class="num {cls}" data-money="{n}" {extra}>{money_ar(n)}</bdi>'


def ico(name, cls=''):
    return f'<svg class="ico {cls}{" flip" if name in ("back", "go", "undo", "send", "cart") else ""}" viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>'


def btn(key, href=None, kind='', icon=None, attr=''):
    inner = (ico(icon) if icon else '') + t(key)
    return f'<a class="btn {kind}" href="{href}" {attr}>{inner}</a>' if href else f'<button type="button" class="btn {kind}" {attr}>{inner}</button>'


def iconbtn(icon, key, href=None, inner='', attr=''):
    a = f'class="iconbtn" {attr} {ta(aria_label=key, title=key)}'
    return f'<a {a} href="{href}">{ico(icon)}{inner}</a>' if href else f'<button type="button" {a}>{ico(icon)}{inner}</button>'


def link(key, href, icon=None):
    return f'<a class="link" href="{href}">{ico(icon) if icon else ""}{t(key)}</a>'


def field(key, control, hint=None, fid=None):
    label = f'<label for="{fid}">{t(key)}</label>' if fid else t(key, cls='label')
    return f'<div class="field">{label}{control}{t(hint, cls="hint") if hint else ""}</div>'


def text(key, fid, value='', hint=None, mode='', kind='text', ph=None, off=False, bad=None):
    if bad:
        return f'<div class="field"><label for="{fid}">{t(key)}</label><input class="input bad" id="{fid}" inputmode="{mode}" value="{escape(value)}" dir="auto" aria-invalid="true" aria-describedby="{fid}-e">{t(bad, cls="sm bad-text strong")}</div>'
    return field(key, f'<input class="input" id="{fid}" type="{kind}" value="{escape(value)}" dir="auto"{f" inputmode={mode}" if mode else ""}{" disabled" if off else ""} {ta(placeholder=ph) if ph else ""}>', hint, fid)


def amount(key, fid, value='', hint=None, attr='', unit='currency'):
    return field(key, f'<div class="unit"><input class="input" id="{fid}" inputmode="numeric" value="{value}" {attr}>{t(unit, cls="u")}</div>', hint, fid)


def picker(key, fid, options, chosen, search_key, show=None, kind='', hint=None):
    """A select with search. options: (value, attributes, inner html, label html). show opens it on load with that text typed, only for the gallery."""
    items = ''.join(f'<li role="option" id="{fid}-{v}" data-code="{v}" {a} aria-selected="{"true" if v == chosen else "false"}">{h}{ico("check")}</li>' for v, a, h, _ in options)
    label = next(lab for v, _, _, lab in options if v == chosen)
    opened = '' if show is None else f' data-show="{show}"'
    return (f'<div class="field"><label id="{fid}-l" for="{fid}">{t(key)}</label><div class="picker" data-picker="{kind}"{opened}><input type="hidden" name="{fid}" value="{chosen}">'
            f'<button type="button" class="input" id="{fid}" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="{fid}-l {fid}-v"><span id="{fid}-v" data-label>{label}</span>{ico("down")}</button>'
            f'<div class="panel" hidden><div class="search">{ico("search")}<input class="input" type="text" role="combobox" autocomplete="off" autocapitalize="off" spellcheck="false" dir="auto" aria-expanded="true" aria-autocomplete="list" aria-controls="{fid}-o" {ta(placeholder=search_key, aria_label=search_key)}></div>'
            f'<ul role="listbox" id="{fid}-o" aria-labelledby="{fid}-l">{items}</ul><p class="muted" role="status" hidden>{t("store.none")}</p></div></div>{t(hint, cls="hint") if hint else ""}</div>')


def choices(name, options, checked, kind=''):
    """options: list of (value, inner html)."""
    return '<div class="choices">' + ''.join(f'<label class="choice {kind}"><input type="radio" name="{name}" value="{v}"{" checked" if v == checked else ""}><span>{h}</span></label>' for v, h in options) + '</div>'


def search(key, value='', scan=None, route='', clear=None):
    """clear: the same page without the text. route: 'pattern yes no home', only so the prototype can show the result and the no-result screens."""
    form = f'data-route="{route}"'
    box = f'<form class="search" {form}>{ico("search")}<input class="input" type="search" name="q" dir="auto" value="{escape(value)}" {ta(placeholder=key, aria_label=key)}>{iconbtn("close", "search.clear", clear) if clear else ""}</form>'
    return f'<div class="line">{box}{iconbtn("scan", "scan.open", scan, attr="data-from")}</div>' if scan else box


def notice(key, tone='', icon='alert', extra='', **p):
    return f'<div class="notice {tone}">{ico(icon)}<div class="grow">{t(key, **p)}{extra}</div></div>'


def state(icon, title, body=None, action='', **p):
    return f'<div class="state">{ico(icon)}{t(title, "h2", **p)}{t(body, "p", "muted") if body else ""}{action}</div>'


def stepper(n, price=None, mx=None):
    return (f'<div class="stepper{" one" if n == 1 else ""}"{f" data-price={price}" if price else ""}{f" data-max={mx}" if mx else ""}>'
            f'<button type="button" data-step="-1" {ta(aria_label="qty.less")}>{ico("minus", "m")}{ico("trash", "x")}</button><output>{n}</output>'
            f'<button type="button" data-step="1" {ta(aria_label="qty.more")}{" disabled" if mx and n >= mx else ""}>{ico("plus")}</button></div>')


def facts(rows):
    """rows: (label html, value html, class)."""
    return '<dl class="facts">' + ''.join(f'<div class="{k}"><dt>{a}</dt><dd>{b}</dd></div>' for a, b, k in rows) + '</dl>'


def history(rows):
    """rows: (what html, amount html, who, when html), and 'main' at the end if only the main role sees it."""
    return '<ul class="history">' + ''.join(f'<li{" data-main" if only else ""}><div>{a}</div><div class="strong num">{b}</div><div class="meta sm muted">{c(w)} · {d}</div></li>' for a, b, w, d, *only in rows) + '</ul>'


def today(time): return t('time.today', time=time)
def yesterday(time): return t('time.yesterday', time=time)
def date(d): return f'<bdi class="num">{d}</bdi>'


def dialog(title, body, yes, back, go, tone='danger primary', **p):
    return (f'<div class="veil"><div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="dt"><h2 id="dt"{attrs(title, p)}>{escape(plain(title, **p))}</h2>{body if body.startswith("<") else t(body, "p")}'
            f'<div class="actions">{btn(yes, go, "wide " + tone)}{btn("back", back, "wide")}</div></div></div>')


# ── page shells ────────────────────────────────────────────────────────────────

def order_no(n):
    """#1042 kept left to right inside Arabic text."""
    return f'\u2066#{n}\u2069'


def as_sales(file, title, group, blurb):
    """The same screen seen by the sales role. Parts marked data-main are dropped by shop.js."""
    SCREENS.append({'id': file + '-sales', 'file': file, 'role': 'sales', 'title': title, 'group': group, 'blurb': blurb})


def emit(file, title, group, body, blurb, cls=''):
    """title and blurb are for the gallery, in Arabic."""
    html = f'''<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title><link rel="stylesheet" href="../assets/shop.css"></head>
<body class="{cls}">{body}
<script src="../assets/locales.js"></script><script src="../assets/shop.js"></script></body></html>
'''
    # Any Arabic left outside t(), c(), a value or an attribute would not be translated.
    rest = re.sub(r'<title>.*?</title>|<(\w+)[^>]*data-t=[^>]*>[^<]*</\1>|<bdi[^>]*>[^<]*</bdi>|<textarea.*?</textarea>|<[^>]+>', '', html, flags=re.S)
    stray = re.findall(r'[\u0600-\u06ff]+[^<\n]*', rest)
    assert not stray, (file, stray)
    (ROOT / 'screens' / f'{file}.html').write_text(html, encoding='utf-8')
    SCREENS.append({'id': file, 'file': file, 'title': title, 'group': group, 'blurb': blurb})


def store(file, title, blurb, main, count=2, q='', back=None, find=True, clear=None, route='products-search products-none products', key='store.search'):
    cart = iconbtn('cart', 'cart.title', 'cart.html', f'<b class="count">{count}</b>' if count else '')
    finder = search(key, q, route='لاسلك ' + route, clear=clear)
    head = (iconbtn('back', 'back', back) if back else '') + f'<a class="shop" href="products.html">{c(SHOP)}</a>' + (f'<div class="only-md grow">{finder}</div>' if find else '') + f'<span class="{"spacer" if find else "grow"}"></span>' + cart
    body = f'<header class="top"><div class="wrap">{head}</div></header><main class="wrap stack">{f"<div class=not-md>{finder}</div>" if find else ""}{main}</main>'
    emit(file, title, 'store', body, blurb, 'store')


# page: its file, icon and name. The laptop shows every page; the phone keeps five, and "More" holds the rest.
PAGES = {'orders': ('orders', 'orders', 'nav.orders'), 'products': ('stock', 'box', 'nav.products'), 'cats': ('cats', 'list', 'cats'), 'expenses': ('expenses', 'cash', 'exp'),
         'reports': ('reports', 'chart', 'nav.reports'), 'users': ('users', 'users', 'nav.users'), 'settings': ('settings', 'gear', 'nav.settings'), 'me': ('settings', 'user', 'set.me'), 'more': ('more', 'more', 'nav.more')}
WIDE = ['orders', 'products', 'cats', 'expenses', 'reports', 'users', 'settings', 'me']
PHONE = ['orders', 'products', 'expenses', 'reports', 'more', 'me']
EVERYONE = ['orders', 'products']  # "me" is the settings page as sales see it, with their account only; the rest is for the main role


def nav(names, here, cls='', attr=''):
    def who(k): return ' data-sales hidden' if k == 'me' else '' if k in EVERYONE else ' data-main'
    return f'<nav class="nav {cls}"{attr}>' + ''.join(f'<a href="{PAGES[k][0]}.html"{" aria-current=page" if here in (k, PAGES[k][0]) else ""}{who(k)}>{ico(PAGES[k][1])}{t(PAGES[k][2])}</a>' for k in names) + '</nav>'


OPEN_STORE = f'<a class="openstore" href="products.html" target="_blank" rel="noopener" data-main {ta(aria_label="more.store", title="more.store")}>{ico("store")}{t("more.store")}</a>'


def admin(file, title, group, blurb, h1, main, tab, back=None, action='', narrow=False, over='', returns=False, in_bar=False):
    """Top level pages show the tabs on the phone; inner pages show a back button and their own actions.
    in_bar: the page stands in the laptop's bar, so only the phone has the back button."""
    arrow = lambda to, attr='': iconbtn('back', 'back', to, attr=attr)
    if not back: head = ''
    elif not in_bar: head = arrow(back, 'data-return' if returns else '')
    else: head = f'<span class="not-md"{" data-main" if tab == "settings" else ""}>{arrow(back)}</span>'
    head += h1 + action
    phone = nav(PHONE, tab, 'phone') if not back else nav(PHONE, tab, 'phone', ' data-sales hidden') if tab == 'settings' else ''
    body = (f'<header class="top"><div class="wrap adminbar only-md">{c(SHOP, "shop")}{nav(WIDE, tab)}{OPEN_STORE}</div><div class="wrap title{" narrow" if narrow else ""}{"" if h1 else " bare"}">{head or c(SHOP, "shop")}</div></header>'
            f'<main class="wrap{" narrow" if narrow else ""} stack lg">{main}</main>{phone}{over}')
    emit(file, title, group, body, blurb, 'admin' if back else 'admin has-nav')


def plain_page(file, title, group, blurb, main):
    emit(file, title, group, f'<main class="wrap narrow" style="display:flex;flex-direction:column">{main}</main>', blurb)


def write_locales():
    keys = set(AR)
    for name, texts in LOCALES.items():
        assert set(texts) == keys, (name, set(texts) ^ keys)
    (ROOT / 'assets/locales.js').write_text('/* generated from assets/locales/*.json, so the screens open without a server */\nconst LOCALES = ' + json.dumps(LOCALES, ensure_ascii=False) + ';\n', encoding='utf-8')
    js = (ROOT / 'assets/shop.js').read_text(encoding='utf-8')
    unused = {k for k in keys - USED if k not in js}
    assert not unused, ('unused texts', unused)
