#!/usr/bin/env python3
"""Inspect FateViewer/Atlas Unity bundles without launching the viewer.

Outputs one JSON keyed by Servants bundle id:
  ok, bytes, clips [{name,length,rate}], states [names], renderers [{name,type,enabled,active}], types
Usage:
  python inspect_bundles.py --bundles D:/dsh/fate_export/work/bundles --ids 101700,9938100 --out inspected.json
  python inspect_bundles.py --ids-file ids.txt --out inspected.json
Requires UnityPy (tested 1.10.18; Python 3.12).
"""
import argparse, os, sys, json, time, traceback, collections

def inspect(path):
    import UnityPy
    env = UnityPy.load(path)
    objs = list(env.objects); bypid = {o.path_id: o for o in objs}
    rec = {'ok': True, 'bytes': os.path.getsize(path), 'types': dict(collections.Counter(o.type.name for o in objs)), 'clips': [], 'states': [], 'renderers': []}
    chrs = []
    for o in objs:
        tn = o.type.name
        if tn == 'AnimationClip':
            try:
                d = o.read(); rec['clips'].append({'name': d.m_Name, 'length': round(float(d.m_MuscleClip.m_StopTime), 6), 'rate': float(d.m_SampleRate)})
            except Exception as e:
                rec['clips'].append({'error': str(e)})
        elif tn == 'GameObject':
            try:
                d = o.read_typetree()
                if d['m_Name'] == 'chr': chrs.append((o, d))
            except Exception:
                pass
    if len(chrs) != 1:
        raise ValueError('expected exactly one GameObject named chr, got %d' % len(chrs))
    o, d = chrs[0]
    def comp(go, tname):
        for c in go['m_Component']:
            oo = bypid.get(c['component']['m_PathID'])
            if oo is not None and oo.type.name == tname: return oo
        return None
    # SimpleAnimation is a MonoBehaviour with m_States. It may be on chr or below it.
    found = [None]
    def find_states(go, go_name):
        if found[0]: return
        for c in go['m_Component']:
            co = bypid.get(c['component']['m_PathID'])
            if co is not None and co.type.name == 'MonoBehaviour':
                try:
                    td = co.read_typetree()
                    if 'm_States' in td:
                        found[0] = {'go': go_name, 'states': [s['name'] for s in td['m_States']]}
                        return
                except Exception:
                    pass
    def seek(tobj):
        if found[0]: return
        for cc in tobj.read_typetree()['m_Children']:
            cobj = bypid.get(cc['m_PathID'])
            if cobj is None: continue
            ctd = cobj.read_typetree(); cgo = bypid.get(ctd['m_GameObject']['m_PathID']).read_typetree()
            find_states(cgo, cgo['m_Name'])
            if found[0]: return
            seek(cobj)
            if found[0]: return
    find_states(d, 'chr')
    tr = comp(d, 'Transform')
    if not found[0] and tr is not None: seek(tr)
    if found[0]:
        rec['states'] = found[0]['states']; rec['state_go'] = found[0]['go']
    # Renderers are plain scene nodes. Read enabled flags as stored in the bundle:
    # some later bundles have body_level_1 disabled and body_level_3 enabled by default.
    RENDERER_TYPES = ('SkinnedMeshRenderer', 'MeshRenderer', 'ParticleSystemRenderer', 'TrailRenderer', 'LineRenderer')
    def collect(tobj):
        if tobj is None: return
        for cc in tobj.read_typetree()['m_Children']:
            cobj = bypid.get(cc['m_PathID'])
            if cobj is None: continue
            ctd = cobj.read_typetree(); cgo = bypid.get(ctd['m_GameObject']['m_PathID']).read_typetree()
            for cx in cgo['m_Component']:
                co = bypid.get(cx['component']['m_PathID'])
                if co is not None and co.type.name in RENDERER_TYPES:
                    try:
                        cd = co.read_typetree() if co.type.name == 'SkinnedMeshRenderer' else co.read().__dict__
                        en = cd.get('m_Enabled', True)
                        rec['renderers'].append({'name': cgo['m_Name'], 'type': co.type.name, 'enabled': bool(en) if en is not None else True, 'active': bool(cgo.get('m_IsActive', True))})
                    except Exception as e:
                        rec['renderers'].append({'name': cgo['m_Name'], 'type': co.type.name, 'error': str(e)})
            collect(cobj)
    collect(tr)
    return rec

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--bundles', default=os.environ.get('FATEVIEWER_KIT', 'D:/dsh/fate_export') + '/work/bundles')
    ap.add_argument('--ids', default=''); ap.add_argument('--ids-file', default=''); ap.add_argument('--out', required=True); ap.add_argument('--merge', action='store_true')
    a = ap.parse_args(); ids = [x.strip() for x in a.ids.split(',') if x.strip()]
    if a.ids_file: ids += [x.strip() for x in open(a.ids_file, encoding='utf-8') if x.strip()]
    ids = list(dict.fromkeys(ids)); out = {}
    if a.merge and os.path.exists(a.out): out = json.load(open(a.out, encoding='utf-8'))
    t0 = time.time(); ok = 0
    for i, id in enumerate(ids):
        if a.merge and id in out and out[id].get('ok'): continue
        p = os.path.join(a.bundles, id + '.bundle')
        try:
            if not os.path.exists(p): raise FileNotFoundError(p)
            out[id] = inspect(p); ok += 1
            print('%d/%d %s clips=%d states=%d renderers=%d' % (i + 1, len(ids), id, len(out[id]['clips']), len(out[id]['states']), len(out[id]['renderers'])), flush=True)
        except Exception as e:
            out[id] = {'ok': False, 'error': str(e), 'trace': traceback.format_exc()[-1200:]}; print('ERR', id, e, flush=True)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True); json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('DONE ids=%d ok=%d errors=%d sec=%.1f out=%s' % (len(ids), ok, len(ids) - ok, time.time() - t0, a.out))
if __name__ == '__main__': main()
