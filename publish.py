import base64, json, os, time, urllib.request, urllib.error

TOK = open('/tmp/ghtok').read().strip()
REPO = 'm27works/preview-snody'
ROOT = '/workspace/snody'
SKIP = {'_preview.html', 'build.py'}
HDR = {
    'Authorization': 'token ' + TOK,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'instinct-agent',
}

def call(method, url, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=HDR, method=method)
    if data:
        req.add_header('Content-Type', 'application/json')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = r.read().decode()
            return r.status, (json.loads(body) if body.strip() else {})
    except urllib.error.HTTPError as e:
        body = e.read().decode()
        return e.code, body

# 1. create repo
st, res = call('POST', 'https://api.github.com/user/repos', {
    'name': 'preview-snody',
    'private': False,
    'description': 'Unofficial preview page for SNODY Bakery & Confections (Alexandria)',
    'has_issues': False, 'has_wiki': False, 'has_projects': False,
})
print('create repo:', st, (res.get('full_name') if isinstance(res, dict) else res)[:200])

# 2. upload files
files = ['.nojekyll']
for dirpath, dirnames, filenames in os.walk(ROOT):
    for fn in filenames:
        rel = os.path.relpath(os.path.join(dirpath, fn), ROOT)
        if rel in SKIP or rel.startswith('.git/'):
            continue
        files.append(rel)
files = sorted(set(files))

for rel in files:
    p = os.path.join(ROOT, rel)
    raw = open(p, 'rb').read()
    st, res = call('PUT', 'https://api.github.com/repos/%s/contents/%s' % (REPO, rel), {
        'message': 'Add %s' % rel,
        'content': base64.b64encode(raw).decode(),
        'branch': 'main',
    })
    ok = st in (200, 201)
    print('%-28s %s %s' % (rel, st, 'ok' if ok else str(res)[:160]))

# 3. enable pages
st, res = call('POST', 'https://api.github.com/repos/%s/pages' % REPO, {'source': {'branch': 'main', 'path': '/'}})
print('pages:', st, str(res)[:200])
