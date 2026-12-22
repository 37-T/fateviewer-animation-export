#!/usr/bin/env python3
"""Decode every recorded GIF and measure clipping / blank / static-frame problems.

Input: tasks.json from a task builder, e.g. examples/presolomon_kiara/tasks.json,
and the output directory containing task.dir/<待机|攻击|受击>/<clip>.gif.
Report: { "<task.key>/<cat>/<clip>": {n,maxr,touch,blank,union,unique,bytes,header} }.

maxr is the farthest opaque pixel from the canvas centre (512x512 centred at 255.5).
touch non-empty means content reached/crossed an edge: zoom out (larger notch number).
blank>0 with no touch usually means deliberately transparent transition frames;
compare across zoom passes before treating it as a problem. blank==n is fatal for export.
"""
from PIL import Image
import argparse, os, json, time, hashlib
from concurrent.futures import ProcessPoolExecutor, as_completed
CAT = {'idle': '待机', 'attack': '攻击', 'hit': '受击'}

def one(item):
    key, p = item
    try:
        im = Image.open(p); n = im.n_frames; W, H = im.size; cx = (W - 1) / 2; cy = (H - 1) / 2
        maxr = 0; touch = set(); blank = 0; union = [W, H, 0, 0]; hashes = set()
        for i in range(n):
            im.seek(i); rgba = im.convert('RGBA'); bb = rgba.getbbox()
            if not bb: blank += 1; continue
            maxr = max(maxr, abs(bb[0] - cx), abs(bb[2] - 1 - cx), abs(bb[1] - cy), abs(bb[3] - 1 - cy))
            if bb[0] == 0: touch.add('L')
            if bb[1] == 0: touch.add('T')
            if bb[2] >= W: touch.add('R')
            if bb[3] >= H: touch.add('B')
            union = [min(union[0], bb[0]), min(union[1], bb[1]), max(union[2], bb[2]), max(union[3], bb[3])]
            hashes.add(hashlib.md5(rgba.tobytes()).digest())
        return key, {'n': n, 'size': [W, H], 'maxr': round(maxr, 1), 'touch': ''.join(sorted(touch)), 'blank': blank, 'union': union, 'unique': len(hashes), 'bytes': os.path.getsize(p), 'header': open(p, 'rb').read(6).decode('ascii', 'replace')}
    except Exception as e:
        return key, {'error': str(e)}

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--tasks', required=True); ap.add_argument('--out', required=True); ap.add_argument('--report', required=True); ap.add_argument('--workers', type=int, default=8)
    a = ap.parse_args(); tasks = json.load(open(a.tasks, encoding='utf-8')); files = {}
    for t in tasks:
        for cat, cs in t['clips'].items():
            for c in cs:
                files[t['key'] + '/' + cat + '/' + c['name']] = os.path.join(a.out, *t['dir'].split('/'), CAT[cat], c['name'] + '.gif')
    items = [(k, p) for k, p in files.items() if os.path.exists(p)]; missing = [k for k, p in files.items() if not os.path.exists(p)]
    print('expected=%d existing=%d missing=%d' % (len(files), len(items), len(missing)), flush=True); res = {}; t0 = time.time()
    with ProcessPoolExecutor(max_workers=a.workers) as ex:
        futs = [ex.submit(one, it) for it in items]
        for j, f in enumerate(as_completed(futs), 1):
            k, r = f.result(); res[k] = r
            if j % 200 == 0: print(j, '/', len(items), round(time.time() - t0, 1), 's', flush=True)
    os.makedirs(os.path.dirname(os.path.abspath(a.report)), exist_ok=True); json.dump(res, open(a.report, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    cat = {'ideal': 0, 'small': 0, 'large': 0, 'clipped': 0, 'blankOnly': 0, 'allBlank': 0, 'error': 0}; bad = []; totf = 0; blank = 0; allblank = []
    for k, r in res.items():
        if 'error' in r: cat['error'] += 1; bad.append([k, 'error']); continue
        totf += r['n']; blank += r['blank']
        if r['n'] and r['blank'] == r['n']: cat['allBlank'] += 1; allblank.append(k); bad.append([k, 'allBlank', r['n']]); continue
        if r['touch'] or r['maxr'] >= 255.5: cat['clipped'] += 1; bad.append([k, r['maxr'], r['blank'], r['touch'], 'clipped'])
        elif r['blank'] > 0: cat['blankOnly'] += 1
        elif r['maxr'] > 238: cat['large'] += 1
        elif r['maxr'] < 150: cat['small'] += 1
        else: cat['ideal'] += 1
    print('DONE', json.dumps({'count': len(res), 'frames': totf, 'blankFrames': blank, 'classes': cat, 'missing': len(missing), 'allBlank': allblank}, ensure_ascii=False))
    for b in bad: print('BAD\t' + '\t'.join(map(str, b)))
    json.dump({'missing': missing, 'allBlank': allblank, 'bad': bad}, open(a.report + '.status.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
if __name__ == '__main__': main()
