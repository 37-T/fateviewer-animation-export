#!/usr/bin/env python3
"""Validate delivered GIFs against manifest.json (export manifest schema).

Checks GIF89a, 512x512, frame count, every frame decodes, at least one opaque frame,
transparent index, a single frame delay across frames, and no extra/missing GIF.
Usage: python validate_gifs.py --root OUTPUT_DIR [--workers 6] [--write expansion/final_validation.json]
"""
from PIL import Image
import argparse, os, json, time
from concurrent.futures import ProcessPoolExecutor, as_completed
ROOT = ''
def check(r):
    p = os.path.join(ROOT, *r['文件'].split('/')); e = []
    try:
        if not os.path.isfile(p): return r['文件'], ['missing']
        if os.path.getsize(p) < 500: return r['文件'], ['too small']
        if open(p, 'rb').read(6) != b'GIF89a': e.append('bad header')
        im = Image.open(p)
        if 'transparency' not in im.info: e.append('no transparency index')
        if im.size != (512, 512): e.append('size ' + str(im.size))
        if im.n_frames != r['帧数']: e.append('frames %s != %s' % (im.n_frames, r['帧数']))
        delays = set(); opaque = 0
        for i in range(im.n_frames):
            im.seek(i); delays.add(im.info.get('duration'))
            if im.convert('RGBA').getbbox() is not None: opaque += 1
        if opaque == 0: e.append('allblank')
        if len(delays) != 1: e.append('mixed frame delays ' + repr(delays))
        else:
            d = next(iter(delays)); expected = 1000.0 / r.get('帧率', 0)
            if abs(d - expected) > 0.51: e.append('delay %s ms != declared %s fps' % (d, r.get('帧率')))
        if abs(r.get('时长秒', r['帧数'] * 0.03) - r['帧数'] * 0.03) > 0.002: e.append('manifest duration inconsistent')
    except Exception as ex: e.append('EXC ' + str(ex))
    return r['文件'], e
def main():
    global ROOT
    ap = argparse.ArgumentParser(description=__doc__); ap.add_argument('--root', required=True); ap.add_argument('--workers', type=int, default=6); ap.add_argument('--write'); a = ap.parse_args(); ROOT = a.root
    j = json.load(open(os.path.join(a.root, 'manifest.json'), encoding='utf-8')); rows = j['animations']; t0 = time.time(); errs = []; seen = set()
    with ProcessPoolExecutor(max_workers=a.workers) as ex:
        for f in as_completed([ex.submit(check, r) for r in rows]):
            k, e = f.result(); seen.add(k)
            if e: errs.append([k, e])
    actual = []; extras = []
    for dp, dn, fn in os.walk(a.root):
        for f in fn:
            rel = os.path.relpath(os.path.join(dp, f), a.root).replace(os.sep, '/')
            if f.lower().endswith('.gif'):
                actual.append(rel)
                if rel not in seen: extras.append(rel)
    result = {'checked': len(seen), 'actualGifs': len(actual), 'errors': errs, 'extras': extras, 'missing': sorted(set(r['文件'] for r in rows) - seen), 'seconds': round(time.time() - t0, 1), 'valid': not errs and not extras and not (set(r['文件'] for r in rows) - seen) and len(seen) == len(rows) == len(actual)}
    print(json.dumps({k: v for k, v in result.items() if k != 'errors'}, ensure_ascii=False)[:2000]); print('sample_errors', errs[:5]);
    if a.write: json.dump(result, open(a.write, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    raise SystemExit(0 if result['valid'] else 1)
if __name__ == '__main__': main()
