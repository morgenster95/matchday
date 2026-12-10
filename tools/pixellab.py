"""MATCHDAY copy of the fronta tool (own ledger in art/pixellab/ledger.jsonl, no fixed palette).
Bezpečné generování v PixelLabu (MCP přes HTTPS). Klíč nikde: v cloudu ho přidá síťová proxy (tajemství prostředí pro api.pixellab.ai).

  python tools/pixellab.py balance
  python tools/pixellab.py anim <character_id> <název> <směr> '<json dalších parametrů>' [--max-cost N]
  python tools/pixellab.py wait
  python tools/pixellab.py pm <character_id> <název> <směr> <herní snímek .png> "<pohyb>" "<kdo to je>"   ← VÝCHOZÍ POSTUP (oprava 3)
  python tools/pixellab.py img <název> <šířka> <výška> "<popis>" [--bg] [--style rekvizita.png] [--palette map]   jeden obrázek (Pro Flash, paleta Trench-24) do art/cine/<název>.png
      (pozadí filmových scén reelů; mimo web/public, web ho nestahuje). Cena podle delší strany: ≤96 px 5, ≤208 px 6, ≤256 px 9 generací.
      Pojistka: stejný název v ledgeru = nic se neodešle; jedno odeslání, čeká se na výsledek (get_image), žádné opakování.

VÝCHOZÍ POSTUP (schválil uživatel 13. 11.: „pohyby jsou lepší a opravdu kvalitní“): pixminimax se startovním snímkem ze SCHVÁLENÉHO
herního spritu (web/public/assets/soldiers/…, ořez 48×48 kolem postavy), krátký popis pohybu, subject_description, 8 snímků, 1 generace.
Styl, barvy a výbava zůstanou jako ve hře. Zbraň řídí startovní snímek: bez pušky → start z pózy bez pušky (granát), puška na zádech →
start z chůze zezadu. Pak import: python tools/import-anim.py <stažené snímky> <klíč> <animace> <směr> --canvas 64 (barvy a kůže stran).

POJISTKY PROTI DUPLIKÁTŮM (pravidlo uživatele 13. 11. 2026, generace jsou omezené):
1. Vždy jen JEDEN směr na volání. Animace s více směry = víc volání za sebou (další směry do stejné skupiny: animation_group_id).
2. Před odesláním se zkontroluje postava (get_character): když už má animaci se stejným názvem a tímto směrem, NIC SE NEODEŠLE.
3. Před odesláním se zkontroluje fronta (list_jobs): když je plno, skript skončí s chybou. Nikdy se neopakuje automaticky.
   Žádné smyčky „zkus znovu“: opakovaný pokus po chybě, která mohla část úlohy přijmout, dělá duplikáty.
4. Každé odeslání se zapíše do art/pixellab/ledger.jsonl (postava, název, směr, skupina, cena, čas) a tam se kontroluje taky.
5. --max-cost (výchozí 4): když odpověď hlásí vyšší cenu za směr, skript to vypíše jako varování (cenu už nejde vrátit, příště snížit).
"""
import base64, json, os, re, sys, time, urllib.request

URL = "https://api.pixellab.ai/mcp"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER = os.path.join(ROOT, "art", "pixellab", "ledger.jsonl")
H = {"Authorization": "Bearer proxy-injected", "Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
_sid = None


def _post(body, sid=None):
    h = dict(H)
    if sid:
        h["Mcp-Session-Id"] = sid
    req = urllib.request.Request(URL, json.dumps(body).encode(), h)
    with urllib.request.urlopen(req, timeout=600) as r:
        sid2 = r.headers.get("Mcp-Session-Id")
        raw = r.read().decode()
    out = None
    for line in raw.splitlines():
        if line.startswith("data:"):
            out = json.loads(line[5:])
    if out is None and raw.strip().startswith("{"):
        out = json.loads(raw)
    return out, sid2


def call(tool, args):
    global _sid
    if not _sid:
        _, _sid = _post({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": "matchday", "version": "1"}}})
        if _sid:
            _post({"jsonrpc": "2.0", "method": "notifications/initialized"}, _sid)
    r, _ = _post({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": tool, "arguments": args}}, _sid)
    c = (r or {}).get("result", {}).get("content") or []
    return "\n".join(x.get("text", "") for x in c if x.get("type") == "text") or json.dumps(r)


def ledger():
    if not os.path.exists(LEDGER):
        return []
    return [json.loads(l) for l in open(LEDGER) if l.strip()]


def existing_dirs(char_id, name):
    """směry, které už postava má v animaci s tímto názvem (i ve skupinách name-xxxx)"""
    text = call("get_character", {"character_id": char_id})
    dirs = set()
    for m in re.finditer(r"^  ([\w-]+) — \d+ dir \(([^)]*)\)", text, re.M):
        nm = m.group(1)
        if nm == name or re.fullmatch(re.escape(name) + r"-[0-9a-f]{8}", nm):
            dirs |= {d.strip() for d in m.group(2).split(",")}
    return dirs


def anim(char_id, name, direction, extra, max_cost):
    for e in ledger():
        if e.get("character") == char_id and e.get("name") == name and e.get("direction") == direction:
            sys.exit(f"STOP: {name}/{direction} už je v ledgeru ({e['time']}, skupina {e.get('group')}). Nic neodesláno.")
    have = existing_dirs(char_id, name)
    if direction in have:
        sys.exit(f"STOP: postava už má {name}/{direction}. Nic neodesláno.")
    jobs = call("list_jobs", {})
    m = re.match(r"(\d+) jobs", jobs.strip())
    if m and int(m.group(1)) >= 8:
        sys.exit("STOP: fronta PixelLabu je plná (8). Počkej (python tools/pixellab.py wait) a spusť znovu ručně.")
    args = dict(extra, character_id=char_id, animation_name=name, directions=[direction])
    out = call("animate_character", args)
    g = re.search(r"group: ([0-9a-f-]{36})", out)
    cost = re.search(r"cost: (\d+) generation", out)
    err = re.search(r"^error: (.*)$", out, re.M)
    entry = {"time": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "character": char_id, "name": name, "direction": direction,
             "group": g.group(1) if g else None, "cost": int(cost.group(1)) if cost else None, "error": err.group(1) if err else None}
    if g or not err:  # cokoli, co mohlo být přijato, se zapíše (i s chybou), aby se to znovu neodeslalo
        with open(LEDGER, "a") as f:
            f.write(json.dumps(entry) + "\n")
    print(out)
    if entry["cost"] and entry["cost"] > max_cost:
        print(f"VAROVÁNÍ: cena {entry['cost']} za směr je víc než --max-cost {max_cost}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] == "balance":
        print(call("get_balance", {}))
    elif a[0] == "wait":
        print(call("wait_for_jobs", {"timeout_seconds": 540}))
    elif a[0] == "pm":
        import base64, io
        from PIL import Image
        ch, name, d, start, motion, subj = a[1:7]
        p = start if os.path.exists(start) else os.path.join(ROOT, "web", "public", "assets", "soldiers", start)
        im = Image.open(p).convert("RGBA")
        if im.width > 48:
            bb = im.getbbox(); cx, cy = (bb[0] + bb[2]) // 2, (bb[1] + bb[3]) // 2
            im = im.crop((cx - 24, cy - 24, cx + 24, cy + 24))
        b = io.BytesIO(); im.save(b, "PNG")
        anim(ch, name, d, {"mode": "pixminimax", "action_description": motion, "frame_count": 8,
                           "custom_start_frame_base64": base64.b64encode(b.getvalue()).decode(), "subject_description": subj}, 4)
    elif a[0] == "img":
        name, w, h, desc = a[1], int(a[2]), int(a[3]), a[4]
        if any(e.get("kind") == "img" and e.get("name") == name for e in ledger()):
            sys.exit(f"{name}: už v ledgeru (art/pixellab/ledger.jsonl), nic se neodesílá. Jiný název = vědomě nový obrázek.")
        TRENCH = ["#0e0d0c", "#1c1a17", "#2b2722", "#3d3730", "#524a3f", "#6b6152", "#857a68", "#a39782", "#c4b8a0", "#e3d9c3", "#8a9295", "#666d70",
                  "#8c8a5c", "#6f7148", "#52543a", "#3f4230", "#7e3b2a", "#5c2a22", "#a85a36", "#d98f3f", "#c9c26a", "#2a3138", "#141a2c", "#4b4560"]
        # --palette map: zelené a modré odstíny pro mapu tažení (web/src/campaign.js, 21. 11.)
        MAP = ["#0e0d0c", "#1d2a1f", "#2a3b2a", "#3a4f34", "#4f6640", "#6b7f4f", "#8a9a62", "#b0b98a", "#d8d8b0", "#1c2a3a", "#2a4258", "#3f6280",
               "#6a8fa8", "#9cbccc", "#5a4a3a", "#7a6248", "#a08060", "#c4a882", "#e3d9c3", "#8a9295", "#5c5f62", "#7e3b2a", "#d98f3f", "#c9c26a"]
        usemap = "--palette" in a and a[a.index("--palette") + 1] == "map"
        args = {"description": desc, "width": w, "height": h, "no_background": "--bg" not in a, }
        if "--palette" in a: args.update({"palette": MAP if usemap else TRENCH, "palette_name": "Map-24" if usemap else "Trench-24"})  # matchday: no fixed palette by default
        if "--style" in a:  # stylový obrázek (např. schválená rekvizita ze hry), ať nový kus drží stejný vzhled
            with open(a[a.index("--style") + 1], "rb") as fh: args["style_image"] = {"base64": base64.b64encode(fh.read()).decode()}
        out = call("create_image_pro_flash", args)
        if "validation error" in out and not re.search(r"\b[0-9a-f]{8}-[0-9a-f-]{27}\b", out):
            sys.exit("odmítnuto při kontrole (nic se neodeslalo ani nezaplatilo): " + out[:400])
        job = (re.search(r"job[_ ]id[\"': ]+([\w-]+)", out) or re.search(r"\b([0-9a-f]{8}-[0-9a-f-]{27})\b", out))
        with open(LEDGER, "a") as f:
            f.write(json.dumps({"kind": "img", "name": name, "w": w, "h": h, "job": job and job.group(1), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "desc": desc[:200]}) + "\n")
        print(out[:800])
        if not job:
            sys.exit("job id nenalezen v odpovědi, zkontroluj ručně (NEOPAKOVAT odeslání)")
        for _ in range(60):
            time.sleep(10)
            r = call("get_image", {"job_id": job.group(1)})
            m = re.search(r"https://\S+?\.png", r) or re.search(r"download: (https://\S+)", r)
            if m:
                os.makedirs(os.path.join(ROOT, "art", "pixellab"), exist_ok=True)
                dst = os.path.join(ROOT, "art", "pixellab", f"{name}.png")
                urllib.request.urlretrieve(m.group(1) if m.lastindex else m.group(0), dst)
                print("uloženo", dst)
                break
            if "fail" in r.lower() or "error" in r.lower():
                sys.exit(r[:600])
        else:
            sys.exit("výsledek zatím není, zkus: python tools/pixellab.py get_image '{\"job_id\": \"%s\"}'" % job.group(1))
    elif a[0] == "anim":
        mc = int(a[a.index("--max-cost") + 1]) if "--max-cost" in a else 4
        anim(a[1], a[2], a[3], json.loads(a[4]) if len(a) > 4 and not a[4].startswith("--") else {}, mc)
    else:
        print(call(a[0], json.loads(a[1]) if len(a) > 1 else {}))
