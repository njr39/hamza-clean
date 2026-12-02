import json,sys,re
m=json.load(open('ppm-model.json'))
SRC=open('../ppm.html',encoding='utf-8').read()
def w(path, example):
    L=[]
    L.append("=== PPM FILL SHEET ===")
    if example:
        L.append("# Example: 39's master filled with its own Ghāliya content. Building it must give back the master deck.")
    else:
        L.append("# NOJARA MASTER PPM, fill sheet. One line per slot: slot = value. ' | ' (space, pipe, space) is a line break.")
        L.append("# The structure is locked: 46 slides, 9 acts, this order. Never add, drop, rename or reorder a slot.")
        L.append("# Image slots take a file address (https://... or a path) or 'PENDING: what the frame shows' until it is generated.")
        L.append("# A slot with no value keeps its placeholder and is reported as missing. Write the copy for THIS project; the 'e.g.' lines are 39's master, for length and tone only.")
    L.append("")
    L.append("meta.title = " + ("GHĀLIYA AL-BAQMIYAH" if example else ""))
    L.append("meta.client = " + ("DARAH" if example else ""))
    L.append("# Partner logos (transparent PNG; dark = for black and petrol slides, light = for paper slides). NOJARA is locked and added by the builder. Leave empty when there is no partner.")
    if example:
        for k,v in [("logo.p1.name","NASAH Film Production"),("logo.p1.dark","https://a.lovart.ai/artifacts/user/rpHn7BXoR8Ho6mCi.png"),("logo.p1.light","https://a.lovart.ai/artifacts/user/Mfr1pKwTsODHi6ZN.png"),
                    ("logo.p2.name","Darah — King Abdulaziz Foundation"),("logo.p2.dark","https://a.lovart.ai/artifacts/user/GgWeFgmOMrChk58p.png"),("logo.p2.light","https://a.lovart.ai/artifacts/user/tbwEYHU5feH2meXJ.png")]:
            L.append(f"{k} = {v}")
    else:
        for p in ("p1","p2"):
            for k in ("name","dark","light"): L.append(f"logo.{p}.{k} = ")
    act=None
    for s in m['slides']:
        if s['act']!=act and s['act']:
            act=s['act']; L.append(""); L.append("# " + "="*60); L.append("# " + act); L.append("# " + "="*60)
        L.append("")
        L.append(f"# {s['id'].upper()} · {s['n']:02d} / 46 · field: {s['field']} · layout: {s['layout'] or '-'}")
        for i in s['items']:
            if not i.get('slot'): continue
            if i['type']=='image':
                if not example: L.append(f"#   image, e.g. {i['purpose']}")
                L.append(f"{i['slot']} = " + (i['example'] if example else ""))
            else:
                ex=i['example'].replace("\n"," | ")
                if not example: L.append(f"#   {i['kind']}, e.g. {ex}")
                L.append(f"{i['slot']} = " + (ex if example else ""))
    L.append("")
    L.append("=== END PPM FILL SHEET ===")
    open(path,'w',encoding='utf-8').write("\n".join(L)+"\n")
w('PPM-FILL-SHEET.txt',False); w('PPM-FILL-SHEET.example-ghaliya.txt',True)
