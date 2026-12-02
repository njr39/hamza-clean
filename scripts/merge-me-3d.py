import struct, json, sys, copy
def load(p):
    d=open(p,'rb').read(); assert d[:4]==b'glTF'
    ln,typ=struct.unpack('<II',d[12:20]); j=json.loads(d[20:20+ln]); o=20+ln
    bl,bt=struct.unpack('<II',d[o:o+8]); assert bt==0x004E4942; b=d[o+8:o+8+bl]; return j,bytearray(b)
def save(p,j,b):
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    while len(b)%4: b+=b'\0'
    j['buffers'][0]['byteLength']=len(b)
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    out=b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(b))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(b),0x004E4942)+bytes(b)
    open(p,'wb').write(out)
base,bb=load(sys.argv[1]); names=[n.get('name') for n in base['nodes']]
for p in sys.argv[3:]:
    j,b=load(p); assert [n.get('name') for n in j['nodes']]==names, 'node order differs: '+p
    for a in j['animations']:
        na={'name':a['name'],'channels':copy.deepcopy(a['channels']),'samplers':[]}
        amap={}
        def copy_acc(ai):
            if ai in amap: return amap[ai]
            acc=copy.deepcopy(j['accessors'][ai]); bv=j['bufferViews'][acc['bufferView']]
            off=bv.get('byteOffset',0); data=b[off:off+bv['byteLength']]
            while len(bb)%4: bb.append(0)
            nbv={'buffer':0,'byteOffset':len(bb),'byteLength':len(data)}
            if 'byteStride' in bv: nbv['byteStride']=bv['byteStride']
            bb.extend(data); base['bufferViews'].append(nbv); acc['bufferView']=len(base['bufferViews'])-1; acc.pop('byteOffset',None); acc['byteOffset']=j['accessors'][ai].get('byteOffset',0)
            base['accessors'].append(acc); amap[ai]=len(base['accessors'])-1; return amap[ai]
        for s in a['samplers']:
            na['samplers'].append({'input':copy_acc(s['input']),'output':copy_acc(s['output']),'interpolation':s.get('interpolation','LINEAR')})
        base.setdefault('animations',[]).append(na); print('added',a['name'],'from',p)
save(sys.argv[2],base,bb)
print('anims', [a['name'] for a in base['animations']], 'bytes', len(bb))
