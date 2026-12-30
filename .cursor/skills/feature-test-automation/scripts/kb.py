#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
kb.py - quản lý kho tri thức nghiệp vụ / test case cho skill feature-test-automation.
Chỉ dùng thư viện chuẩn của Python 3.8+.

Lệnh:
  init                     Tạo cấu trúc thư mục qa/ và chép template
  index                    Quét spec + test case, ghi qa/INDEX.md và qa/index.json
  check [--strict]         Kiểm tra truy vết BR <-> TC <-> test code và phát hiện lệch (drift)
  stamp FEATURE            Ghi nhận "test case đã rà soát khớp với nghiệp vụ hiện tại"
  impact FEATURE           Liệt kê tính năng bị ảnh hưởng (phụ thuộc trực tiếp / gián tiếp)
  record-run --junit FILE  Nạp kết quả chạy test (JUnit XML) và map về TC-ID
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

SKILL_DIR = Path(__file__).resolve().parent.parent
ASSETS = SKILL_DIR / "assets"

ID_CORE = r"[A-Z0-9]+(?:-[A-Z0-9]+)*"
BR_LINE = re.compile(r"^\s*[-*]\s+\**(BR-" + ID_CORE + r"-\d{2,3})\**\s*[:：]\**\s*(.+?)\s*$")
BR_ANY = re.compile(r"BR-" + ID_CORE + r"-\d{2,3}")
TC_HEAD = re.compile(r"^###\s+(TC-" + ID_CORE + r"-\d{3})\s*[·:–—-]?\s*(.*)$")
TC_KEY = re.compile(r"^\s*-\s*(br|type|priority|automation|test_file|status)\s*:\s*(.*?)\s*$", re.I)
# Tên test có thể viết TC-ACC-AUTH-001 hoặc TC_ACC_AUTH_001 (PHPUnit, pytest...)
TC_IN_NAME = re.compile(r"TC[-_][A-Z0-9]+(?:[-_][A-Z0-9]+)*[-_]\d{3}(?![0-9A-Za-z])")


# ----------------------------------------------------------------- helpers
def read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def parse_frontmatter(text: str):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if not m:
        return {}, text
    meta = {}
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith("#") or ":" not in line:
            continue
        k, v = line.split(":", 1)
        v = re.sub(r"\s+#.*$", "", v).strip()  # bỏ comment cuối dòng
        if v.startswith("[") and v.endswith("]"):
            meta[k.strip()] = [x.strip().strip("'\"") for x in v[1:-1].split(",") if x.strip()]
        else:
            meta[k.strip()] = v.strip("'\"")
    return meta, m.group(2)


def as_list(v):
    if v is None or v == "":
        return []
    return v if isinstance(v, list) else [v]


def h(text: str) -> str:
    return hashlib.sha256(" ".join(text.split()).encode("utf-8")).hexdigest()[:12]


def load_json(p: Path, default):
    if p.exists():
        try:
            return json.loads(read(p))
        except Exception:
            return default
    return default


def save_json(p: Path, data):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def norm_tc(s: str) -> str:
    return s.replace("_", "-").upper()


# -------------------------------------------------------------------- load
def load(root: Path):
    """Trả về (features, tcs, duplicates)."""
    feats, tcs, br_owner = {}, {}, {}
    dup_br, dup_tc = [], []
    fdir = root / "knowledge" / "features"
    for p in sorted(fdir.glob("*.md")):
        if p.name.startswith("_"):
            continue
        meta, body = parse_frontmatter(read(p))
        fid = meta.get("id") or p.stem
        brs, open_q, section = {}, 0, ""
        for line in body.splitlines():
            if line.startswith("## "):
                section = line[3:].strip().lower()
            m = BR_LINE.match(line)
            if m:
                bid, text = m.group(1), m.group(2)
                if bid in br_owner:
                    dup_br.append(bid)
                br_owner[bid] = fid
                brs[bid] = {"text": text, "deprecated": "[DEPRECATED]" in text.upper()}
            if "open question" in section and re.match(r"^\s*-\s*\[ \]", line):
                open_q += 1
        feats[fid] = {"file": str(p), "meta": meta, "brs": brs, "tcs": [], "open_questions": open_q}

    for p in sorted((root / "testcases").glob("*.md")):
        if p.name.startswith("_"):
            continue
        meta, body = parse_frontmatter(read(p))
        fid = meta.get("feature") or p.stem
        cur = None
        for line in body.splitlines():
            m = TC_HEAD.match(line)
            if m:
                cur = {"id": m.group(1), "title": m.group(2).strip(), "feature": fid, "br": [],
                       "type": "", "priority": "", "automation": "manual", "test_file": [],
                       "status": "active", "file": str(p)}
                if cur["id"] in tcs:
                    dup_tc.append(cur["id"])
                tcs[cur["id"]] = cur
                continue
            if line.startswith("## ") or line.startswith("# "):
                cur = None
                continue
            if cur:
                k = TC_KEY.match(line)
                if not k:
                    continue
                key, val = k.group(1).lower(), k.group(2).strip()
                if key == "br":
                    cur["br"] = BR_ANY.findall(val)
                elif key == "test_file":
                    cur["test_file"] = [x.strip().strip("`'\"") for x in val.split(",")
                                        if x.strip().strip("`'\"")]
                elif key == "priority":
                    cur["priority"] = val.upper()
                else:
                    cur[key] = val.lower()
    for tid, tc in tcs.items():
        if tc["feature"] in feats:
            feats[tc["feature"]]["tcs"].append(tid)
    return feats, tcs, {"dup_br": dup_br, "dup_tc": dup_tc}


def active(tc):
    return tc["status"] not in ("obsolete", "deprecated")


def drift(feats, state):
    out = {}
    for fid, f in feats.items():
        cur = {b: h(v["text"]) for b, v in f["brs"].items()}
        old = state.get(fid)
        if old is None:
            out[fid] = {"unstamped": True, "added": [], "changed": [], "removed": []}
            continue
        out[fid] = {
            "unstamped": False,
            "added": sorted(set(cur) - set(old)),
            "changed": sorted(b for b in cur if b in old and cur[b] != old[b]),
            "removed": sorted(set(old) - set(cur)),
        }
    return out


def has_drift(d):
    return bool(d["unstamped"] or d["added"] or d["changed"] or d["removed"])


# ---------------------------------------------------------------- commands
def cmd_init(args):
    root = Path(args.root)
    for sub in ("knowledge/features", "testcases", "runs", "templates", ".state"):
        (root / sub).mkdir(parents=True, exist_ok=True)
    for tpl in ("feature-spec.template.md", "testcases.template.md"):
        dst = root / "templates" / tpl
        if not dst.exists():
            shutil.copy(ASSETS / tpl, dst)
    glossary = root / "knowledge" / "_glossary.md"
    if not glossary.exists():
        glossary.write_text(
            "# Thuật ngữ & vai trò\n\n"
            "| Thuật ngữ / vai trò | Định nghĩa |\n|---|---|\n| Guest | Người chưa đăng nhập |\n",
            encoding="utf-8")
    env = root / "knowledge" / "_environments.md"
    if not env.exists():
        env.write_text(
            "# Môi trường & cách chạy test\n\n"
            "> KHÔNG ghi mật khẩu/secret ở đây. Chỉ ghi tên biến môi trường.\n\n"
            "- Stack test: (điền: Playwright / Jest / PHPUnit / pytest ...)\n"
            "- Lệnh chạy toàn bộ: (điền)\n"
            "- Lệnh chạy theo tên/tag TC: (điền)\n"
            "- Lệnh xuất JUnit XML: (điền)\n"
            "- URL môi trường test: (điền, tuyệt đối không dùng production)\n"
            "- Cách nạp dữ liệu mẫu / reset DB: (điền)\n"
            "- Tài khoản test theo vai trò: (điền tên biến môi trường chứa thông tin đăng nhập)\n",
            encoding="utf-8")
    print(f"Đã khởi tạo {root}/ (knowledge/features, testcases, runs, templates, .state)")
    print("Bước tiếp: điền qa/knowledge/_environments.md, rồi nạp nghiệp vụ vào qa/knowledge/features/<ID>.md")


def cmd_index(args):
    root = Path(args.root)
    feats, tcs, _ = load(root)
    state = load_json(root / ".state" / "br-hashes.json", {})
    last = load_json(root / ".state" / "last-run.json", {})
    dr = drift(feats, state)
    rows, data = [], {}
    for fid, f in feats.items():
        ft = [tcs[t] for t in f["tcs"] if active(tcs[t])]
        act_brs = [b for b, v in f["brs"].items() if not v["deprecated"]]
        covered = {b for t in ft for b in t["br"]}
        auto = [t for t in ft if t["automation"] == "auto"]
        res = [last.get(t["id"], {}).get("status") for t in auto]
        if not auto:
            lr = "-"
        elif any(r == "failed" for r in res):
            lr = f"FAIL ({sum(r == 'failed' for r in res)})"
        elif all(r == "passed" for r in res):
            lr = "PASS"
        elif all(r is None for r in res):
            lr = "chưa chạy"
        else:
            lr = "một phần"
        d = dr[fid]
        if d["unstamped"]:
            dtxt = "chưa stamp"
        elif has_drift(d):
            dtxt = "lệch"
        else:
            dtxt = "khớp"
        pct = f"{round(100 * len(auto) / len(ft))}%" if ft else "-"
        rows.append((fid, f["meta"].get("name", ""), f["meta"].get("status", ""),
                     f"{len(covered & set(act_brs))}/{len(act_brs)}", str(len(ft)), pct, lr, dtxt,
                     str(f["open_questions"])))
        data[fid] = {"name": f["meta"].get("name", ""), "status": f["meta"].get("status", ""),
                     "br_total": len(act_brs), "br_covered": len(covered & set(act_brs)),
                     "tc_total": len(ft), "tc_auto": len(auto), "last_run": lr, "drift": dtxt,
                     "open_questions": f["open_questions"]}
    hdr = ("Feature", "Tên", "Trạng thái", "BR có TC", "TC", "Auto", "Lần chạy gần nhất", "Spec vs TC", "Open Q")
    md = [f"# Chỉ mục QA (tự sinh lúc {datetime.now():%Y-%m-%d %H:%M})", "",
          "| " + " | ".join(hdr) + " |", "|" + "---|" * len(hdr)]
    md += ["| " + " | ".join(r) + " |" for r in rows]
    (root / "INDEX.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    save_json(root / "index.json", data)
    print("\n".join(md))
    print(f"\nĐã ghi {root}/INDEX.md và {root}/index.json")


def cmd_check(args):
    root = Path(args.root)
    feats, tcs, dups = load(root)
    state = load_json(root / ".state" / "br-hashes.json", {})
    errors, warns, notes = [], [], []
    all_br = {b for f in feats.values() for b in f["brs"]}
    for b in dups["dup_br"]:
        errors.append(f"BR trùng ID: {b}")
    for t in dups["dup_tc"]:
        errors.append(f"TC trùng ID: {t}")
    for tid, tc in tcs.items():
        if tc["feature"] not in feats:
            errors.append(f"{tid}: thuộc feature '{tc['feature']}' chưa có spec trong knowledge/features/")
        if not tc["br"] and active(tc):
            errors.append(f"{tid}: chưa gắn BR nào (- br: ...)")
        for b in tc["br"]:
            if b not in all_br:
                errors.append(f"{tid}: tham chiếu {b} không tồn tại trong spec")
        if not tid.startswith(f"TC-{tc['feature']}-"):
            warns.append(f"{tid}: ID nên bắt đầu bằng TC-{tc['feature']}-")
        if tc["automation"] == "auto" and active(tc):
            if not tc["test_file"]:
                warns.append(f"{tid}: automation=auto nhưng thiếu test_file")
            for tf in tc["test_file"]:
                p = Path(tf)
                if not p.exists():
                    warns.append(f"{tid}: test_file không tồn tại: {tf}")
                elif tid not in read(p).replace("_", "-").upper():
                    warns.append(f"{tid}: file {tf} không chứa tag {tid} trong tên test (mất truy vết)")
    for fid, f in feats.items():
        covered = {b for t in f["tcs"] if active(tcs[t]) for b in tcs[t]["br"]}
        for b, v in f["brs"].items():
            if not v["deprecated"] and b not in covered:
                errors.append(f"{b}: chưa có test case nào phủ")
        for dep in as_list(f["meta"].get("depends_on")):
            if dep not in feats:
                warns.append(f"{fid}: depends_on '{dep}' chưa có spec")
        if f["open_questions"]:
            notes.append(f"{fid}: còn {f['open_questions']} open question chưa đóng")
    drift_msgs = []
    for fid, d in drift(feats, state).items():
        if d["unstamped"]:
            drift_msgs.append(f"{fid}: chưa stamp lần nào -> rà soát TC rồi chạy: kb.py stamp {fid}")
            continue
        if not has_drift(d):
            continue
        touched = d["changed"] + d["removed"]
        linked = sorted({t for t in feats[fid]["tcs"] for b in touched if b in tcs[t]["br"]})
        parts = []
        if d["added"]:
            parts.append("BR mới " + ", ".join(d["added"]))
        if d["changed"]:
            parts.append("BR đổi " + ", ".join(d["changed"]))
        if d["removed"]:
            parts.append("BR bị bỏ " + ", ".join(d["removed"]))
        drift_msgs.append(f"{fid}: " + "; ".join(parts) +
                          (f" -> rà soát TC: {', '.join(linked)}" if linked else "") +
                          f" (xong thì: kb.py stamp {fid})")
    for title, items in (("LỖI", errors), ("CẢNH BÁO", warns),
                         ("LỆCH SPEC vs TEST CASE", drift_msgs), ("GHI CHÚ", notes)):
        if items:
            print(f"\n== {title} ({len(items)}) ==")
            for i in items:
                print(" -", i)
    if not (errors or warns or drift_msgs):
        print("OK: truy vết đầy đủ, spec và test case khớp nhau.")
    bad = bool(errors) or (args.strict and bool(drift_msgs or warns))
    sys.exit(1 if bad else 0)


def cmd_stamp(args):
    root = Path(args.root)
    feats, _, _ = load(root)
    if args.feature not in feats:
        sys.exit(f"Không thấy feature {args.feature}. Có: {', '.join(feats) or '(trống)'}")
    p = root / ".state" / "br-hashes.json"
    state = load_json(p, {})
    state[args.feature] = {b: h(v["text"]) for b, v in feats[args.feature]["brs"].items()}
    save_json(p, state)
    print(f"Đã stamp {args.feature}: {len(state[args.feature])} BR.")


def cmd_impact(args):
    root = Path(args.root)
    feats, tcs, _ = load(root)
    if args.feature not in feats:
        sys.exit(f"Không thấy feature {args.feature}.")
    rev = {}
    for fid, f in feats.items():
        for d in as_list(f["meta"].get("depends_on")):
            rev.setdefault(d, set()).add(fid)
    seen, stack = set(), [args.feature]
    while stack:
        cur = stack.pop()
        for n in sorted(rev.get(cur, ())):
            if n not in seen:
                seen.add(n)
                stack.append(n)
    print(f"Feature thay đổi: {args.feature}")
    if not seen:
        print("Không có feature nào khai báo depends_on tới nó -> chỉ cần chạy test của chính nó.")
        print("(Nếu biết có ảnh hưởng, hãy bổ sung depends_on trong spec của feature phụ thuộc.)")
    for fid in sorted(seen):
        auto = [tcs[t] for t in feats[fid]["tcs"] if active(tcs[t]) and tcs[t]["automation"] == "auto"]
        files = sorted({f for t in auto for f in t["test_file"]})
        print(f"- {fid}: {len(auto)} TC auto; test file: {', '.join(files) or '(chưa có)'}")


def cmd_record_run(args):
    root = Path(args.root)
    feats, tcs, _ = load(root)
    tree = ET.parse(args.junit)
    per_tc, unmapped = {}, []
    for tc in tree.getroot().iter("testcase"):
        name = tc.get("name", "")
        text = f"{tc.get('classname', '')} {name}"
        ids = sorted({norm_tc(m.group(0)) for m in TC_IN_NAME.finditer(text)})
        fail = tc.find("failure")
        if fail is None:
            fail = tc.find("error")
        if fail is not None:
            status, msg = "failed", (fail.get("message") or fail.text or "").strip()[:300]
        elif tc.find("skipped") is not None:
            status, msg = "skipped", ""
        else:
            status, msg = "passed", ""
        if not ids:
            unmapped.append(name)
            continue
        for i in ids:
            r = per_tc.setdefault(i, {"statuses": [], "tests": [], "messages": []})
            r["statuses"].append(status)
            r["tests"].append(name)
            if msg:
                r["messages"].append(msg)
    results = {}
    for i, r in per_tc.items():
        st = r["statuses"]
        # failed nếu có bất kỳ ca fail; passed nếu có ít nhất 1 ca pass; còn lại skipped
        overall = "failed" if "failed" in st else ("passed" if "passed" in st else "skipped")
        results[i] = {"status": overall, "tests": r["tests"], "messages": r["messages"]}
    now = datetime.now().isoformat(timespec="seconds")
    run_name = f"{datetime.now():%Y%m%d-%H%M%S}-{args.feature or 'all'}.json"
    summary = {s: sum(1 for r in results.values() if r["status"] == s) for s in ("passed", "failed", "skipped")}
    save_json(root / "runs" / run_name, {"at": now, "feature": args.feature, "junit": str(args.junit),
                                          "summary": summary, "results": results,
                                          "unmapped_tests": unmapped})
    lp = root / ".state" / "last-run.json"
    last = load_json(lp, {})
    for tid, r in results.items():
        last[tid] = {"status": r["status"], "at": now, "run": run_name}
    save_json(lp, last)
    print(f"Run {run_name}: pass={summary['passed']} fail={summary['failed']} skip={summary['skipped']}")
    for tid, r in sorted(results.items()):
        if r["status"] == "failed":
            print(f"  FAIL {tid}: {' | '.join(r['messages'])[:200]}")
    unknown = sorted(t for t in results if t not in tcs)
    if unknown:
        print("Cảnh báo - test mang TC-ID chưa có trong test case:", ", ".join(unknown))
    if unmapped:
        print(f"Cảnh báo - {len(unmapped)} test không gắn TC-ID (mất truy vết), ví dụ: {unmapped[0]}")
    if args.feature and args.feature in feats:
        miss = [t for t in feats[args.feature]["tcs"]
                if active(tcs[t]) and tcs[t]["automation"] == "auto" and t not in results]
        if miss:
            print("Cảnh báo - TC automation=auto nhưng không có kết quả trong lần chạy này:", ", ".join(miss))
    sys.exit(1 if summary["failed"] else 0)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default="qa", help="thư mục kho tri thức (mặc định: qa)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("init")
    sub.add_parser("index")
    c = sub.add_parser("check")
    c.add_argument("--strict", action="store_true", help="coi cảnh báo và lệch spec là lỗi (dùng cho CI)")
    s = sub.add_parser("stamp")
    s.add_argument("feature")
    i = sub.add_parser("impact")
    i.add_argument("feature")
    r = sub.add_parser("record-run")
    r.add_argument("--junit", required=True)
    r.add_argument("--feature")
    args = ap.parse_args()
    {"init": cmd_init, "index": cmd_index, "check": cmd_check, "stamp": cmd_stamp,
     "impact": cmd_impact, "record-run": cmd_record_run}[args.cmd](args)


if __name__ == "__main__":
    main()
