#!/usr/bin/env python3
"""Plan the next per-clip camera zoom from analyze_extents.py output.

FateViewer camera height is piecewise linear in wheel notches for the tested UI:
    cameraZoom(n) = 1.5 + 0.1875*n          (n >= 0)
Our stable target was opaque max radius ~225 px on a 512 px canvas.
Aim ANIMATION frames inside 225; do not shrink a model just to remove
intentional transparent frames.

First pass (no --prior-report):
    python plan_zoom.py --report report1.json --zoom zoom.json --out zoom.next.json
Later passes (save a snapshot of zoom.json before replacing it):
    python plan_zoom.py --report report2.json --prior-report report1.json \
        --zoom zoom.json --prior-zoom zoom.prev.json --out zoom.next.json
Then replace zoom.json with zoom.next.json and run record.cjs --perclip=1.
For corrected renderer variants (new mesh enabled), reset their zoom keys to the
initial conservative notches (14) before the first measurement.
"""
import argparse, json, sys
def notch(z): return max(0, int(__import__('math').ceil((z - 1.5) / 0.1875 - 1e-9)))
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--report', required=True); ap.add_argument('--zoom', required=True); ap.add_argument('--out', required=True)
    ap.add_argument('--prior-report'); ap.add_argument('--prior-zoom'); ap.add_argument('--target', type=float, default=225.0); ap.add_argument('--factor', type=float, default=2.0)
    a = ap.parse_args(); report = json.load(open(a.report, encoding='utf-8')); zoom = json.load(open(a.zoom, encoding='utf-8')); prior = json.load(open(a.prior_report, encoding='utf-8')) if a.prior_report else None; pz = json.load(open(a.prior_zoom, encoding='utf-8')) if a.prior_zoom else {}
    desired = dict(zoom); changed = []; intrinsic = []; warnings = []
    for k, v in report.items():
        if 'error' in v: warnings.append(k + '\terror'); continue
        c = int(zoom.get(k, 14)); z = 1.5 + 0.1875 * c; n = c; why = ''
        clipped = bool(v.get('touch')) or v.get('maxr', 0) >= 255.5
        if clipped:
            n = notch(z * a.factor); why = 'clipped -> zoom out x%.1f' % a.factor
        elif v.get('n') and v.get('blank') == v.get('n'):
            n = notch(z * a.factor); why = 'ALL BLANK -> verify renderer, retry farther'
        elif v.get('blank', 0) > 0:
            pv = prior.get(k) if prior else None
            if pv and c != int(pz.get(k, c)):
                if v['blank'] < pv['blank']:
                    n = notch(z * a.factor); why = 'fewer transparent frames -> continue zoom out'
                elif not pv.get('touch') and pv.get('maxr', 0) > v.get('maxr', 0):
                    n = int(pz.get(k, c)); why = 'blanks unchanged; restore larger prior framing'
                else:
                    intrinsic.append(k)
            elif pv:
                intrinsic.append(k)
            else:
                n = notch(z * a.factor); why = 'transparent frames on first pass -> probe farther'
        else:
            if v.get('maxr', 0) > 241 or v.get('maxr', 0) < a.target:
                nz = z * v['maxr'] / a.target; n = notch(nz); why = 'fit animation to ~%.0f px' % a.target
        if n != c:
            desired[k] = n; changed.append((k, c, n, v.get('maxr'), v.get('blank'), v.get('touch', '-'), why))
    json.dump(desired, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('changed=%d intrinsic_blank_suspects=%d warnings=%d' % (len(changed), len(intrinsic), len(warnings)))
    for row in changed: print('%s\t%d -> %d\tR=%s blank=%s touch=%s\t%s' % row)
    if intrinsic: print('Unchanged blank suspects (usually intentional transparent transition frames):\n  ' + '\n  '.join(intrinsic))
    if warnings: print('\n'.join(warnings), file=sys.stderr)
if __name__ == '__main__': main()
