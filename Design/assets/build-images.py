#!/usr/bin/env python3
"""Draw the placeholder product pictures into assets/images/. Original drawings, no outside source.

Run:  python3 assets/build-images.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent / 'images'
# name: (light side, body, dark side, line drawn on the body)
TONES = {
    'black': ('#4a4e57', '#2b2e35', '#16181c', '#6b707b'),
    'white': ('#ffffff', '#eceef1', '#c9cdd4', '#aab0b9'),
    'blue': ('#6f93d8', '#3f66b5', '#294684', '#a9c0ec'),
    'silver': ('#e3e6ea', '#bcc2ca', '#8d949f', '#f6f7f8'),
    'rose': ('#f0c4bb', '#d99d92', '#aa6f65', '#fbe6e1'),
}


def headphones(l, b, d, e):
    cup = lambda x, s: (f'<g transform="translate({x} 236) scale({s} 1)"><rect x="-34" y="-62" width="58" height="128" rx="28" fill="{d}"/>'
                        f'<rect x="-6" y="-66" width="46" height="136" rx="23" fill="url(#g)"/><rect x="8" y="-34" width="16" height="72" rx="8" fill="{e}" opacity=".35"/></g>')
    return (f'<path d="M92 226V196a108 108 0 0 1 216 0v30" fill="none" stroke="{d}" stroke-width="26" stroke-linecap="round"/>'
            f'<path d="M92 220V194a108 108 0 0 1 216 0v26" fill="none" stroke="{b}" stroke-width="15" stroke-linecap="round"/>'
            f'<path d="M112 150a96 96 0 0 1 100-60" fill="none" stroke="{e}" stroke-width="5" stroke-linecap="round" opacity=".7"/>'
            + cup(100, -1) + cup(300, 1))


def earbuds(l, b, d, e):
    bud = lambda x, s: (f'<g transform="translate({x} 128) scale({s} 1)"><path d="M-6 6h26v76a13 13 0 0 1-26 0z" fill="{d}"/><ellipse cx="0" cy="0" rx="32" ry="30" fill="url(#g)"/>'
                        f'<ellipse cx="-22" cy="4" rx="13" ry="17" fill="{d}"/><rect x="6" y="40" width="5" height="34" rx="2.5" fill="{e}" opacity=".6"/></g>')
    return (bud(150, 1) + bud(250, -1)
            + f'<rect x="92" y="222" width="216" height="110" rx="46" fill="url(#g)"/><path d="M92 262h216" stroke="{d}" stroke-width="4"/><rect x="180" y="254" width="40" height="16" rx="8" fill="{d}"/><circle cx="200" cy="296" r="4" fill="{e}"/>')


def phone(l, b, d, e):
    return (f'<rect x="98" y="66" width="140" height="272" rx="26" fill="{d}"/><rect x="92" y="62" width="140" height="272" rx="26" fill="url(#g)"/>'
            f'<rect x="106" y="78" width="60" height="78" rx="18" fill="{d}" opacity=".55"/><circle cx="136" cy="100" r="13" fill="#15171b" stroke="{e}" stroke-width="3"/><circle cx="136" cy="134" r="13" fill="#15171b" stroke="{e}" stroke-width="3"/>'
            f'<rect x="184" y="78" width="138" height="270" rx="24" fill="#111317"/><rect x="191" y="85" width="124" height="256" rx="18" fill="url(#s)"/><circle cx="253" cy="99" r="5" fill="#111317"/>'
            '<path d="M191 270c34-34 62-8 124-46v99a18 18 0 0 1-18 18h-88a18 18 0 0 1-18-18z" fill="#fff" opacity=".22"/>')


def watch(l, b, d, e):
    return (f'<path d="M150 134l10-82h80l10 82z" fill="{b}"/><path d="M150 266l10 82h80l10-82z" fill="{b}"/><path d="M160 52h14l-6 82h-18zM160 348h14l-6-82h-18z" fill="{l}" opacity=".5"/>'
            f'<rect x="282" y="176" width="14" height="34" rx="6" fill="{d}"/><rect x="118" y="116" width="168" height="168" rx="50" fill="{d}"/><rect x="114" y="112" width="168" height="168" rx="50" fill="url(#g)"/>'
            '<rect x="128" y="126" width="140" height="140" rx="38" fill="#101216"/><circle cx="198" cy="196" r="48" fill="none" stroke="#3a3f49" stroke-width="9"/><path d="M198 148a48 48 0 1 1-46 62" fill="none" stroke="#5fd0a5" stroke-width="9" stroke-linecap="round"/><path d="M198 172v24l16 12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')


def charger(l, b, d, e):
    return (f'<rect x="150" y="70" width="14" height="52" rx="5" fill="#a9afb8"/><rect x="224" y="70" width="14" height="52" rx="5" fill="#a9afb8"/>'
            f'<rect x="110" y="114" width="180" height="216" rx="34" fill="{d}"/><rect x="104" y="110" width="180" height="216" rx="34" fill="url(#g)"/>'
            '<rect x="158" y="212" width="72" height="24" rx="12" fill="#23262c"/><rect x="168" y="221" width="52" height="6" rx="3" fill="#7c828d"/><rect x="158" y="256" width="72" height="24" rx="12" fill="#23262c"/><rect x="168" y="265" width="52" height="6" rx="3" fill="#7c828d"/>'
            f'<path d="M202 138l-22 34h16l-6 24 24-34h-16z" fill="{e}"/>')


def cable(l, b, d, e):
    plug = lambda x, y, r: f'<g transform="translate({x} {y}) rotate({r})"><rect x="-13" y="-46" width="26" height="24" rx="8" fill="#a9afb8"/><rect x="-20" y="-24" width="40" height="62" rx="11" fill="url(#g)"/><rect x="-9" y="38" width="18" height="18" fill="{d}"/></g>'
    ring = lambda c, w: f'<path d="M118 158v42a82 82 0 1 0 82-40a62 62 0 1 1-60 78c-8-60 60-104 142-96V158" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
    return ring(d, 17) + ring(b, 11) + plug(118, 104, 0) + plug(282, 104, 0)


def powerbank(l, b, d, e):
    return (f'<rect x="124" y="66" width="164" height="276" rx="28" fill="{d}"/><rect x="116" y="62" width="164" height="276" rx="28" fill="url(#g)"/>'
            f'<rect x="164" y="54" width="28" height="12" rx="4" fill="#6b707b"/><rect x="210" y="54" width="28" height="12" rx="4" fill="#6b707b"/>'
            + ''.join(f'<circle cx="{162 + i * 24}" cy="100" r="5" fill="{"#5fd0a5" if i < 3 else e}"/>' for i in range(4))
            + f'<path d="M206 162l-40 60h28l-10 44 42-60h-28z" fill="{e}" opacity=".8"/>')


def mouse(l, b, d, e):
    return (f'<rect x="126" y="70" width="156" height="266" rx="78" fill="{d}"/><rect x="120" y="66" width="156" height="266" rx="78" fill="url(#g)"/>'
            f'<path d="M198 66v104M120 172c50 14 106 14 156 0" fill="none" stroke="{d}" stroke-width="4"/><rect x="187" y="104" width="22" height="48" rx="11" fill="{d}"/><rect x="193" y="112" width="10" height="24" rx="5" fill="{e}"/>')


def keyboard(l, b, d, e):
    keys = ''.join(f'<rect x="{60 + c * 28.4:.1f}" y="{146 + r * 30}" width="23" height="24" rx="5" fill="{e}" opacity=".55"/>' for r in range(3) for c in range(10))
    return (f'<rect x="42" y="128" width="322" height="154" rx="20" fill="{d}"/><rect x="38" y="122" width="322" height="154" rx="20" fill="url(#g)"/>{keys}'
            f'<rect x="60" y="236" width="51" height="24" rx="5" fill="{e}" opacity=".55"/><rect x="117" y="236" width="165" height="24" rx="5" fill="{e}" opacity=".55"/><rect x="288" y="236" width="51" height="24" rx="5" fill="{e}" opacity=".55"/>')


def speaker(l, b, d, e):
    dots = ''.join(f'<circle cx="{146 + c * 18 + (r % 2) * 9}" cy="{128 + r * 17}" r="4" fill="{d}"/>' for r in range(9) for c in range(6))
    return (f'<rect x="116" y="62" width="176" height="276" rx="70" fill="{d}"/><rect x="110" y="58" width="176" height="276" rx="70" fill="url(#g)"/>{dots}'
            f'<circle cx="170" cy="300" r="7" fill="{e}"/><circle cx="198" cy="300" r="7" fill="{e}"/><circle cx="226" cy="300" r="7" fill="{e}"/>')


def holder(l, b, d, e):
    return (f'<ellipse cx="200" cy="322" rx="74" ry="20" fill="{d}"/><ellipse cx="200" cy="314" rx="74" ry="20" fill="url(#g)"/><path d="M200 310V236" stroke="{d}" stroke-width="22" stroke-linecap="round"/><circle cx="200" cy="240" r="21" fill="{b}"/>'
            f'<rect x="102" y="92" width="196" height="126" rx="20" fill="#15171b"/><rect x="110" y="100" width="180" height="110" rx="14" fill="url(#s)"/><path d="M138 176l44-32 34 18 48-36" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>'
            f'<path d="M92 124h14v62H92zM294 124h14v62h-14z" fill="{b}"/><rect x="172" y="212" width="56" height="18" rx="7" fill="{b}"/>')


def laptop(l, b, d, e):
    return (f'<rect x="84" y="96" width="232" height="164" rx="16" fill="{d}"/><rect x="94" y="106" width="212" height="142" rx="8" fill="url(#s)"/>'
            f'<path d="M52 262h296l18 34a10 10 0 0 1-9 14H43a10 10 0 0 1-9-14z" fill="url(#g)"/><path d="M164 262h72l6 14h-84z" fill="{d}"/>')


def monitor(l, b, d, e):
    return (f'<path d="M178 260h44l8 60h-60z" fill="{b}"/><rect x="130" y="316" width="140" height="18" rx="9" fill="{d}"/><rect x="48" y="82" width="304" height="190" rx="16" fill="{d}"/>'
            f'<rect x="58" y="92" width="284" height="170" rx="8" fill="url(#s)"/><path d="M58 220c70-50 130 20 284-60v94a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8z" fill="#fff" opacity=".2"/>')


def camera(l, b, d, e):
    return (f'<path d="M140 118l18-30h84l18 30z" fill="{d}"/><rect x="60" y="114" width="280" height="196" rx="28" fill="url(#g)"/><rect x="60" y="164" width="280" height="96" fill="{d}" opacity=".6"/>'
            f'<circle cx="200" cy="212" r="78" fill="{d}"/><circle cx="200" cy="212" r="60" fill="#101216" stroke="{e}" stroke-width="5"/><circle cx="200" cy="212" r="34" fill="url(#s)"/><circle cx="302" cy="140" r="9" fill="#d9534f"/>')


def bag(l, b, d, e):
    return (f'<path d="M156 116V92a44 44 0 0 1 88 0v24" fill="none" stroke="{d}" stroke-width="14"/><rect x="96" y="108" width="208" height="226" rx="46" fill="url(#g)"/>'
            f'<rect x="122" y="212" width="156" height="98" rx="22" fill="{d}"/><path d="M122 240h156" stroke="{e}" stroke-width="5"/>')


DRAW = {
    'laptop': (laptop, 'silver'), 'monitor': (monitor, 'black'), 'camera': (camera, 'black'), 'bag': (bag, 'blue'),
    'headphones': (headphones, 'black white blue'), 'earbuds': (earbuds, 'white black'), 'phone': (phone, 'black blue silver'), 'watch': (watch, 'black silver rose'),
    'charger': (charger, 'white'), 'cable': (cable, 'black white'), 'powerbank': (powerbank, 'black'), 'mouse': (mouse, 'white'), 'keyboard': (keyboard, 'black'),
    'speaker': (speaker, 'blue'), 'holder': (holder, 'black'),
}
for name, (draw, tones) in DRAW.items():
    for tone in tones.split():
        l, b, d, e = TONES[tone]
        (OUT / f'{name}-{tone}.svg').write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs>'
            f'<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="{l}"/><stop offset=".55" stop-color="{b}"/><stop offset="1" stop-color="{b}"/></linearGradient>'
            '<linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#8fb3e6"/><stop offset="1" stop-color="#4b5f9e"/></linearGradient></defs>'
            f'<rect width="400" height="400" fill="#e9ebee"/><ellipse cx="206" cy="350" rx="112" ry="11" fill="#cfd3d9"/>{draw(l, b, d, e)}</svg>\n', encoding='utf-8')

# the same drawings on the backgrounds shop photos really have, to test the category tiles
MIXED = {
    'white': ('headphones-black', '<rect width="400" height="400" fill="#fff"/>'),
    'dark': ('watch-black', '<rect width="400" height="400" fill="#17191d"/>'), 'color': ('speaker-blue', '<rect width="400" height="400" fill="#f3b63f"/>'),
    'clear': ('earbuds-black', ''),
    'table': ('powerbank-black', '<rect width="400" height="400" fill="#d8cdbd"/><path d="M0 250h400v150H0z" fill="#9c6b43"/><path d="M0 290h400M0 340h400" stroke="#7f5433" stroke-width="5"/>'),
    'hand': ('phone-blue', '<rect width="400" height="400" fill="#6d8f6a"/><circle cx="70" cy="80" r="70" fill="#a7bf8b"/><circle cx="350" cy="60" r="90" fill="#4c6e4d"/><path d="M0 330q200-80 400 0v70H0z" fill="#c9b59a"/>'),
}
for name, (source, back) in MIXED.items():
    svg = (OUT / f'{source}.svg').read_text(encoding='utf-8')
    (OUT / f'mixed-{name}.svg').write_text(svg.replace('<rect width="400" height="400" fill="#e9ebee"/><ellipse cx="206" cy="350" rx="112" ry="11" fill="#cfd3d9"/>', back), encoding='utf-8')
print(len(list(OUT.glob('*.svg'))), 'pictures')
