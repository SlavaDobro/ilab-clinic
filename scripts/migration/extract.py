"""Разбор страниц ilab-clinic.ru для нового сайта (версия 2: типы страниц и структура).

usage: python extract2.py <out_data_dir> <pages_dir> [<pages_dir> ...]
"""
import sys, os, re, json, glob, urllib.request
from bs4 import BeautifulSoup, Comment, NavigableString

OUT = sys.argv[1]; DIRS = sys.argv[2:]
os.makedirs(os.path.join(OUT, 'pages'), exist_ok=True)
SITE = 'https://ilab-clinic.ru'
KEEP_ATTR = {'href', 'src', 'alt', 'width', 'height', 'colspan', 'rowspan', 'title', 'id', 'target'}
CLASS_MAP = {'fw-col-sm-39': 'doc-card', 'pt-cv-content-item': 'post-card', 'wpcr3_review': 'review-card',
             'comment': 'review-card', 'lead': 'lead', 'timeline': 'timeline', 'faq': 'faq', 'y': 'y'}
DROP_TAGS = ['script', 'style', 'form', 'input', 'textarea', 'label', 'canvas', 'noscript', 'button', 'select', 'meta', 'link']

# ---------- короткие ссылки WordPress (/?p=263) → настоящие адреса ----------
RESOLVE_CACHE = os.path.join(OUT, '..', '..', '..', 'scripts', 'wp-shortlinks.json')
try:
    resolved = json.load(open(RESOLVE_CACHE, encoding='utf-8'))
except Exception:
    resolved = {}

def resolve_short(h):
    if h in resolved: return resolved[h]
    try:
        req = urllib.request.Request(SITE + h, headers={'User-Agent': 'Mozilla/5.0 (site-redesign-migration)'})
        r = urllib.request.urlopen(req, timeout=20)
        path = r.geturl().replace(SITE, '') or '/'
    except Exception:
        path = h
    resolved[h] = path
    return path

def rel_href(h):
    if not h: return h
    h = h.strip()
    for p in ('https://ilab-clinic.ru', 'http://ilab-clinic.ru', 'https://www.ilab-clinic.ru', 'http://www.ilab-clinic.ru'):
        if h.startswith(p): h = h[len(p):] or '/'
    if re.match(r'^/\?(p|page_id)=\d+$', h): h = resolve_short(h)
    return h

def abs_src(s):
    if not s: return s
    s = s.strip()
    if s.startswith('//'): return 'https:' + s
    if s.startswith('/'): return SITE + s
    if not s.startswith('http'): return SITE + '/' + s
    return s

def full_size(src):
    # wp-content/uploads/...-300x214.jpg → оригинал
    return re.sub(r'-\d{2,4}x\d{2,4}(\.\w+)$', r'\1', src or '')

def seo_head(raw):
    m = re.search(r'<title>(.*?)</title>', raw, re.S)
    title = BeautifulSoup(m.group(1), 'html.parser').get_text().strip() if m else ''
    a = raw.find('<!-- All in One SEO'); b = raw.find('<!-- All in One SEO -->')
    head = raw[a:b + len('<!-- All in One SEO -->')] if a >= 0 and b > a else ''
    d = re.search(r'<meta name="description" content="([^"]*)"', head)
    return title, head.strip(), (BeautifulSoup(d.group(1), 'html.parser').get_text() if d else '')

def parse_sidebar(soup):
    ul = soup.find('ul', id='menu-department'); items = []
    if not ul: return items
    for ch in ul.children:
        if getattr(ch, 'name', None) == 'li':
            a = ch.find('a')
            if a: items.append({'title': a.get_text(strip=True), 'href': rel_href(a.get('href')), 'children': []})
        elif getattr(ch, 'name', None) == 'ul' and items:
            for li in ch.find_all('li'):
                a = li.find('a')
                if a: items[-1]['children'].append({'title': a.get_text(strip=True), 'href': rel_href(a.get('href'))})
    return items

def nice_case(t):
    if not t.isupper(): return t
    words = t.lower().split(' ')
    out = []
    for i, w in enumerate(words):
        core = re.sub(r'[^а-яёa-z]', '', w)
        if 1 < len(core) <= 3 and core not in ('и', 'по', 'на', 'для', 'при', 'без'): out.append(w.upper())
        else: out.append(w)
    r = ' '.join(out)
    return r[:1].upper() + r[1:]

def text(el): return re.sub(r'\s+', ' ', el.get_text(' ', strip=True)).strip() if el else ''

def clean(node):
    for c in node.find_all(string=lambda t: isinstance(t, Comment)): c.extract()
    for sec in node.find_all('section', id=re.compile(r'^nav_menu')): sec.decompose()
    for t in node.find_all(DROP_TAGS): t.decompose()
    for t in node.find_all(class_=re.compile(r'wpcr3_(respond|review_form|button|fakehide|hide|dotline|clear)|entry-meta|metaslider|flex-direction-nav|flex-control')): t.decompose()
    for t in node.find_all('center'): t.name = 'div'
    for t in node.find_all(True):
        cls = [CLASS_MAP[c] for c in (t.get('class') or []) if c in CLASS_MAP]
        attrs = {k: v for k, v in t.attrs.items() if k in KEEP_ATTR}
        if cls: attrs['class'] = cls[:1]
        t.attrs = attrs
        if t.name == 'a' and t.get('href'):
            t['href'] = rel_href(t['href'])
            if t['href'].startswith('javascript:'): t.unwrap(); continue
            if t['href'].startswith('http'): t['target'] = '_blank'; t['rel'] = 'noopener'
            elif 'target' in t.attrs: del t['target']
        if t.name == 'img':
            t['src'] = abs_src(t.get('src')); t['loading'] = 'lazy'; t['decoding'] = 'async'
        if t.name == 'iframe': t['loading'] = 'lazy'
    for t in node.find_all(['section', 'article', 'header']): t.unwrap()
    changed = True
    while changed:
        changed = False
        for t in node.find_all(['p', 'div', 'span', 'strong', 'em', 'b', 'h2', 'h3', 'h4']):
            if t.find(['img', 'iframe', 'table', 'br', 'hr']) is None and not t.get_text().replace('\xa0', '').strip():
                t.decompose(); changed = True
    # схлопываем вложенные div без атрибутов
    for _ in range(6):
        for d in node.find_all('div'):
            if not d.attrs:
                kids = [k for k in d.children if not (isinstance(k, NavigableString) and not k.strip())]
                if len(kids) == 1 and getattr(kids[0], 'name', None) == 'div': d.unwrap()
    for t in node.find_all('table'):
        if t.parent and t.parent.get('class') == ['table-wrap']: continue
        t.wrap(node.new_tag('div', attrs={'class': 'table-wrap'}))
    return node

YEAR_RE = re.compile(r'^\s*(\d{4})\s*(?:г\.?|гг\.?)?\s*[–—\-:]\s*(.+)$', re.S)

def enhance(node, soup):
    # образование по годам → таймлайн (3+ подряд идущих абзаца «2007 г. – ...»)
    runs = []
    for p in node.find_all('p'):
        if not YEAR_RE.match(text(p)): continue
        prev = p.find_previous_sibling()
        if prev is not None and prev.name == 'p' and YEAR_RE.match(text(prev)): continue
        run = [p]; nxt = p.find_next_sibling()
        while nxt is not None and nxt.name == 'p' and YEAR_RE.match(text(nxt)):
            run.append(nxt); nxt = nxt.find_next_sibling()
        if len(run) >= 2: runs.append(run)
    for run in runs:
        ol = soup.new_tag('ol', attrs={'class': 'timeline'})
        for p in run:
            m = YEAR_RE.match(text(p))
            li = soup.new_tag('li'); y = soup.new_tag('span', attrs={'class': 'y'}); y.string = m.group(1)
            li.append(y); li.append(' ' + m.group(2).strip()); ol.append(li)
        run[0].insert_before(ol)
        for p in run: p.decompose()
    # вопросы-заголовки → раскрывающиеся блоки
    for h in node.find_all(['h2', 'h3', 'h4']):
        q = text(h)
        if not q.endswith('?') or len(q) > 160: continue
        det = soup.new_tag('details', attrs={'class': 'faq'})
        summ = soup.new_tag('summary'); summ.string = q
        det.append(summ)
        sib = h.next_sibling; body = []
        while sib is not None and not (getattr(sib, 'name', None) in ('h2', 'h3', 'h4', 'details')):
            nxt = sib.next_sibling; body.append(sib.extract()); sib = nxt
        for b in body: det.append(b)
        h.replace_with(det)
    # вводный абзац
    for p in node.find_all('p'):
        t = text(p)
        if len(t) > 90 and not p.find(['img', 'table']):
            p['class'] = ['lead']; break
        if len(t) > 20: break

def category_of(raw):
    m = re.search(r'<article[^>]*class="([^"]*)"', raw)
    cats = re.findall(r'category-([\w-]+)', m.group(1)) if m else []
    return cats[0] if cats else ''

def page_type(slug, cat, soup):
    if slug == 'ceny': return 'prices-hub'
    if slug == 'otdeleniya': return 'depts-hub'
    if slug == 'novosti': return 'news-list'
    if slug == 'kontakty': return 'contacts'
    if slug == 'reviews': return 'reviews'
    if re.match(r'^(specialisty|spetsialisty)', slug): return 'doctors-list'
    if cat in ('spetsialisty', 'specialisty', 'vrachi'): return 'doctor'
    if cat == 'tseny' or re.search(r'-t?ceny$|^ceny-|tseny', slug): return 'prices'
    if cat == 'novosti': return 'post'
    return 'page'

def extract(path):
    raw = open(path, encoding='utf-8', errors='replace').read()
    slug = os.path.basename(path)[:-5]
    title, head, desc = seo_head(raw)
    cat = category_of(raw)
    i = raw.find('id="main"'); j = raw.find('<!-- #main -->')
    if i < 0 or j < 0: return None
    frag = raw[raw.rfind('<', 0, i):j]
    soup = BeautifulSoup(frag, 'html.parser')
    sidebar = parse_sidebar(soup)
    main = soup.find(id='main') or soup
    ptype = page_type(slug, cat, soup)
    data = {}

    # --- структура до очистки ---
    if ptype == 'doctors-list':
        docs = []
        for card in main.find_all('div', class_='fw-col-sm-39'):
            img = card.find('img'); h3 = card.find('h3'); em = card.find('em'); link = card.find('a', href=True)
            if not h3: continue
            docs.append({'name': text(h3), 'role': text(em), 'address': ', '.join(text(s) for s in card.find_all('strong') if text(s)),
                         'href': rel_href(link['href']) if link else None, 'photo': abs_src(img['src']) if img and img.get('src') else None})
            card.decompose()
        tabs = []
        first = main.find('a', href=re.compile(r'speci|spetsi'))
        if first:
            box = first.parent
            for a in box.find_all('a', href=True):
                tabs.append({'title': nice_case(text(a)), 'href': rel_href(a['href'])})
            box.decompose()
        data['doctors'] = docs; data['tabs'] = tabs
    if ptype == 'news-list':
        posts = []
        for card in main.find_all(class_='pt-cv-content-item'):
            h = card.find(['h4', 'h3', 'h2']); a = h.find('a') if h else None; img = card.find('img')
            ex = card.find('div', class_='pt-cv-content') or card
            excerpt = text(ex).replace('Подробнее', '').strip()
            if h and excerpt.startswith(text(h)): excerpt = excerpt[len(text(h)):].strip()
            if a: posts.append({'title': text(h), 'href': rel_href(a['href']), 'img': abs_src(img['src']) if img else None, 'excerpt': excerpt[:220]})
            card.decompose()
        data['posts'] = posts
    if ptype in ('prices-hub', 'depts-hub'):
        cards = []
        for a in main.find_all('a', href=True):
            t = text(a)
            if not t or len(t) > 80: continue
            href = rel_href(a['href'])
            if not href.endswith('.html') and not href.startswith('http'): continue
            if any(c['href'] == href for c in cards): continue
            cards.append({'title': nice_case(t), 'href': href})
        data['cards'] = cards
    if ptype == 'doctor':
        content = main.find(class_='entry-content') or main
        img = content.find('img')
        photo = full_size(abs_src(img['src'])) if img and img.get('src') else None
        role_el = img.find_parent(['h3', 'h4', 'p']) if img else None
        if img: img.decompose()
        role = text(role_el) if role_el else ''
        if role_el and len(role) < 200: role_el.decompose()
        data['doctor'] = {'photo': photo, 'role': role}

    clean(main)
    h1 = main.find('h1'); h1_text = text(h1)
    if h1: h1.decompose()
    enhance(main, soup)
    html = ''.join(str(c) for c in main.contents).strip()
    html = re.sub(r'\n\s*\n+', '\n', html)
    if ptype in ('prices-hub', 'depts-hub'): html = ''
    out = {'slug': slug, 'path': f'/{slug}.html', 'title': title, 'description': desc, 'head': head,
           'h1': h1_text or title.split('|')[0].strip(), 'type': ptype, 'category': cat,
           'sidebar': sidebar, 'html': html, 'textLength': len(main.get_text(' ', strip=True)), **data}
    return out

index = []; types = {}
seen = set()
for d in DIRS:
    for f in sorted(glob.glob(os.path.join(d, '*.html'))):
        name = os.path.basename(f)
        if name in ('index.html', 'online-zapis.html') or name in seen: continue
        seen.add(name)
        try:
            data = extract(f)
        except Exception as e:
            print('ERR', name, e); continue
        if not data: print('SKIP', name); continue
        json.dump(data, open(os.path.join(OUT, 'pages', data['slug'] + '.json'), 'w', encoding='utf-8'), ensure_ascii=False)
        index.append({'slug': data['slug'], 'path': data['path'], 'title': data['title'], 'h1': data['h1'], 'type': data['type'],
                      'photo': (data.get('doctor') or {}).get('photo'), 'role': (data.get('doctor') or {}).get('role')})
        types[data['type']] = types.get(data['type'], 0) + 1
json.dump(index, open(os.path.join(OUT, 'pages-index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
os.makedirs(os.path.dirname(RESOLVE_CACHE), exist_ok=True)
json.dump(resolved, open(RESOLVE_CACHE, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('pages', len(index), types, 'shortlinks', len(resolved))
