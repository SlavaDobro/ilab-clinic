import sys, time, urllib.request, os
sp = sys.argv[1]
paths = [l.strip() for l in open(os.path.join(sp, 'missing.txt')) if l.strip()]
ok = err = 0
for p in paths:
    name = p.strip('/')
    out = os.path.join(sp, 'pages2', name)
    if os.path.exists(out): continue
    try:
        req = urllib.request.Request('https://ilab-clinic.ru' + p, headers={'User-Agent': 'Mozilla/5.0 (site-redesign-migration)'})
        data = urllib.request.urlopen(req, timeout=30).read()
        open(out, 'wb').write(data); ok += 1
    except Exception as e:
        err += 1; print('ERR', p, e, flush=True)
    time.sleep(2)
print('DONE ok', ok, 'err', err, flush=True)
