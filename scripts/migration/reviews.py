"""Отзывы со страницы /reviews.html (плагин WP Customer Reviews) → src/lib/data/reviews.json.

Запуск: python scripts/migration/reviews.py <reviews.html> <папка с ответами пейджера N.json>
Врачи, упомянутые в тексте, находятся по фамилии (с учётом падежа) и, если фамилия
встречается у нескольких врачей, — по имени или инициалу рядом.
"""
import io, json, os, re, sys
from bs4 import BeautifulSoup

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
MONTHS = {'Янв': 1, 'Фев': 2, 'Мар': 3, 'Апр': 4, 'Май': 5, 'Мая': 5, 'Июн': 6, 'Июл': 7, 'Авг': 8,
          'Сен': 9, 'Окт': 10, 'Ноя': 11, 'Дек': 12}


def parse(html):
    s = BeautifulSoup(html, 'html.parser')
    out = []
    for r in s.select('.wpcr3_review[itemprop=review]'):
        rid = r.get('id', '').replace('wpcr3_id_', '')
        name = r.select_one('[itemprop=author] [itemprop=name]').get_text(strip=True)
        rating = int(r.select_one('[itemprop=reviewRating] meta[itemprop=ratingValue]')['content'])
        d = r.select_one('[itemprop=datePublished]').get_text(strip=True)
        m = re.match(r'(\S+)\s+(\d+),\s*(\d{4})', d)
        date = f'{m.group(3)}-{MONTHS[m.group(1)[:3]]:02d}-{int(m.group(2)):02d}' if m else ''
        body = r.select_one('[itemprop=reviewBody]')
        paras = [' '.join(p.get_text(' ').split()) for p in body.find_all('p')] or [' '.join(body.get_text(' ').split())]
        paras = [p for p in paras if p]
        out.append({'id': rid, 'name': name, 'date': date, 'rating': rating, 'text': paras})
    return out


def stem(word):
    w = word
    for end in ('ская', 'ский', 'цкая', 'цкий', 'ая', 'ий', 'ый', 'ой'):
        if w.endswith(end) and len(w) - len(end) >= 3:
            return w[: -len(end)]
    if w[-1] in 'аеёиоуыэюяь' and len(w) > 4:
        return w[:-1]
    return w


def name_parts(d):
    """Фамилии (включая указанную в скобках) и имя врача."""
    parts = d['name'].replace('(', ' (').split()
    surnames = [parts[0]] + [p.strip('()') for p in parts if p.startswith('(')]
    first = next((p for p in parts[1:] if not p.startswith('(') and p[0].isalpha()), '')
    return surnames, first


def near(first, ctx):
    if not first: return False
    return bool(re.search(re.escape(stem(first)[:4]), ctx) or re.search(r'(?<![А-Яа-яЁё])' + re.escape(first[0]) + r'\.', ctx))


def main():
    raw, pager_dir = sys.argv[1], sys.argv[2]
    reviews = parse(io.open(raw, encoding='utf-8').read())
    for f in sorted(os.listdir(pager_dir), key=lambda x: int(x.split('.')[0])):
        reviews += parse(json.load(io.open(os.path.join(pager_dir, f), encoding='utf-8'))['output'])
    seen, uniq = set(), []
    for r in reviews:
        if r['id'] in seen: continue
        seen.add(r['id']); uniq.append(r)
    reviews = uniq

    home = json.load(io.open(os.path.join(ROOT, 'src/lib/data/home.json'), encoding='utf-8'))
    doctors, names = [], set()
    for g in home['doctorGroups']:
        for d in g['doctors']:
            if d['name'] in names: continue
            names.add(d['name']); doctors.append(d)

    by_stem = {}
    for d in doctors:
        for sn in name_parts(d)[0]:
            by_stem.setdefault(stem(sn), []).append(d)

    report = []
    for r in reviews:
        text = ' '.join(r['text'])
        found = []
        for st, ds in by_stem.items():
            for m in re.finditer(r'(?<![А-Яа-яЁё])' + re.escape(st) + r'[а-яё]{0,4}(?![А-Яа-яЁё])', text):
                if re.search(r'(вич|вн)[а-яё]*$', m.group(0)):
                    continue  # это отчество («Сергеевне»), а не фамилия
                ctx = text[max(0, m.start() - 30): m.end() + 30]
                # рядом с фамилией должно быть имя или инициал врача —
                # иначе легко спутать однофамильцев («Соколову Ростиславу»)
                for d in [d for d in ds if near(name_parts(d)[1], ctx)]:
                    # один врач может быть записан дважды с разным написанием имени
                    key = d.get('href') or d.get('photo') or d['name']
                    if key not in [x.get('href') or x.get('photo') or x['name'] for x in found]:
                        found.append(d)
                        report.append((r['id'], d['name'], m.group(0), ctx))
        r['doctors'] = [{'name': d['name'], 'href': d.get('href') or None, 'role': d.get('role', ''), 'photo': d.get('photo')} for d in found]

    io.open(os.path.join(ROOT, 'src/lib/data/reviews.json'), 'w', encoding='utf-8').write(
        json.dumps(reviews, ensure_ascii=False, indent='\t'))
    rep = os.environ.get('REPORT')
    if rep:
        with io.open(rep, 'w', encoding='utf-8') as o:
            o.write(f'reviews {len(reviews)}, with doctors {sum(1 for r in reviews if r["doctors"])}\n')
            o.write('ratings ' + json.dumps({k: sum(1 for r in reviews if r['rating'] == k) for k in range(1, 6)}) + '\n')
            for x in report: o.write(' | '.join(x) + '\n')


if __name__ == '__main__':
    main()
