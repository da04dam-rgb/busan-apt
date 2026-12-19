# -*- coding: utf-8 -*-
"""
국토교통부 아파트 매매·전월세 실거래가 수집기 (부산 관심단지)

사용법
  SERVICE_KEY=발급받은키 python collect.py          # 수집 + 대시보드 데이터 생성
  python collect.py --build-only                     # API 호출 없이 데이터만 다시 생성
  SERVICE_KEY=... python collect.py --refetch        # 캐시 무시하고 처음부터 다시 수집

필요한 API (공공데이터포털 data.go.kr 에서 각각 '활용신청')
  - 국토교통부_아파트 매매 실거래가 자료
  - 국토교통부_아파트 전월세 실거래가 자료
"""
import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

import requests

import config

try:
    sys.stdout.reconfigure(line_buffering=True)   # 진행 상황을 바로 출력
except Exception:
    pass

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
OUT = ROOT / "docs" / "data"

KST = dt.timezone(dt.timedelta(hours=9))
TODAY = dt.datetime.now(KST).date()

ENDPOINTS = {
    "T": "https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade",
    "R": "https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent",
}
START = {"T": config.TRADE_START, "R": config.RENT_START}

# 신규 API(영문 태그)와 구 API(한글 태그)를 모두 지원
FIELDS = {
    "apt": ["aptNm", "아파트"],
    "dong": ["umdNm", "법정동"],
    "area": ["excluUseAr", "전용면적"],
    "floor": ["floor", "층"],
    "y": ["dealYear", "년"],
    "m": ["dealMonth", "월"],
    "d": ["dealDay", "일"],
    "price": ["dealAmount", "거래금액"],
    "deposit": ["deposit", "보증금액"],
    "rent": ["monthlyRent", "월세금액"],
    "cancel": ["cdealType", "해제여부"],
    "ctype": ["contractType", "계약구분"],
    "jibun": ["jibun", "지번"],
}


class ApiFatal(Exception):
    pass


# ───────────────────────── 유틸 ─────────────────────────
def norm(s):
    return re.sub(r"[\s()\[\]·.,\-_/]", "", (s or "")).upper()


def months(start, end):
    y, m = int(start[:4]), int(start[4:])
    ey, em = int(end[:4]), int(end[4:])
    while (y, m) <= (ey, em):
        yield f"{y:04d}{m:02d}"
        m += 1
        if m > 12:
            y, m = y + 1, 1


def ym_minus(ym, n):
    y, m = int(ym[:4]), int(ym[4:]) - n
    while m <= 0:
        y, m = y - 1, m + 12
    return f"{y:04d}{m:02d}"


def num(s):
    s = (s or "").replace(",", "").strip()
    try:
        return float(s) if "." in s else int(s)
    except ValueError:
        return None


def get(item, key):
    for tag in FIELDS[key]:
        el = item.find(tag)
        if el is not None and el.text is not None:
            return el.text.strip()
    return ""


def target_match(t, lawd, dong, apt):
    if lawd not in t["lawd"]:
        return False
    if t.get("dong") and dong not in t["dong"]:
        return False
    n = norm(apt)
    if any(norm(x) in n for x in t.get("exclude", [])):
        return False
    return any(all(norm(k) in n for k in group) for group in t["match"])


def matched_targets(lawd, dong, apt):
    return [t["id"] for t in config.TARGETS if target_match(t, lawd, dong, apt)]


# ───────────────────────── API ─────────────────────────
def service_key():
    key = os.environ.get("SERVICE_KEY", "").strip()
    if not key:
        raise ApiFatal("환경변수 SERVICE_KEY 가 없습니다.")
    # 'Encoding' 키를 넣어도 동작하도록 한 번 디코딩
    if "%" in key:
        key = urllib.parse.unquote(key)
    return key


def call(kind, lawd, ym, key, page):
    params = {"serviceKey": key, "LAWD_CD": lawd, "DEAL_YMD": ym,
              "pageNo": page, "numOfRows": 1000}
    last = None
    for attempt in range(3):
        try:
            r = requests.get(ENDPOINTS[kind], params=params, timeout=20)
            text = r.text
            if "SERVICE_KEY" in text or "SERVICE KEY" in text:
                raise ApiFatal(f"인증키 오류: {text[:300]}")
            if "LIMITED_NUMBER_OF_SERVICE_REQUESTS" in text:
                raise ApiFatal("일일 호출 한도 초과 — 내일 이어서 수집됩니다.")
            root = ET.fromstring(text)
            code = (root.findtext(".//resultCode") or "").strip()
            if code not in ("00", "000"):
                msg = root.findtext(".//resultMsg") or root.findtext(".//returnAuthMsg") or text[:200]
                if code in ("22", "30", "31", "32"):
                    raise ApiFatal(f"API 오류 {code}: {msg}")
                raise RuntimeError(f"API 오류 {code}: {msg}")
            total = int(root.findtext(".//totalCount") or 0)
            return root.findall(".//item"), total
        except ApiFatal:
            raise
        except Exception as e:  # 네트워크·일시 오류는 재시도
            last = e
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"{kind} {lawd} {ym} 실패: {last}")


def parse(kind, lawd, item):
    apt, dong = get(item, "apt"), get(item, "dong")
    area = num(get(item, "area"))
    if area is None or not (config.AREA_MIN <= area <= config.AREA_MAX):
        return None, apt, dong
    if not matched_targets(lawd, dong, apt):
        return None, apt, dong
    y, m, d = num(get(item, "y")), num(get(item, "m")), num(get(item, "d"))
    rec = {
        "k": kind, "date": f"{y:04d}-{m:02d}-{d:02d}", "apt": apt, "dong": dong,
        "jibun": get(item, "jibun"), "area": area, "floor": num(get(item, "floor")),
        "cancel": get(item, "cancel") in ("O", "o"),
    }
    if kind == "T":
        rec["price"] = num(get(item, "price"))
    else:
        rec["price"] = num(get(item, "deposit"))
        rec["rent"] = num(get(item, "rent")) or 0
        rec["ctype"] = get(item, "ctype")
    return rec, apt, dong


def rkey(r):
    return "|".join(str(r.get(x)) for x in ("k", "date", "apt", "area", "floor", "price", "rent"))


def fetch_month(kind, lawd, ym, key):
    """한 달치 전체 페이지 수집. (매칭된 거래, 단지명 집계, 호출 수) 반환"""
    recs, names, calls, page = [], {}, 0, 1
    while True:
        items, total = call(kind, lawd, ym, key, page)
        calls += 1
        for it in items:
            rec, apt, dong = parse(kind, lawd, it)
            nk = f"{dong}|{apt}"
            names[nk] = names.get(nk, 0) + 1
            if rec:
                recs.append(rec)
        if page * 1000 >= total or not items:
            break
        page += 1
    return recs, names, calls


def cache_path(kind, lawd, ym):
    return CACHE / kind / lawd / f"{ym}.json"


def collect(refetch=False):
    key = service_key()
    lawds = sorted({l for t in config.TARGETS for l in t["lawd"]})
    cur = TODAY.strftime("%Y%m")
    refresh = set(months(ym_minus(cur, config.REFRESH_MONTHS - 1), cur))

    for kind in ("T", "R"):
        jobs = []
        all_months = list(months(START[kind], cur))
        for ym in reversed(all_months):          # 최근 달부터
            for lawd in lawds:
                p = cache_path(kind, lawd, ym)
                if refetch or ym in refresh or not p.exists():
                    jobs.append((ym in refresh, ym, lawd))
        jobs.sort(key=lambda j: (not j[0], -int(j[1])))  # 갱신 대상 먼저

        used, fails, done = 0, 0, 0
        label = "매매" if kind == "T" else "전월세"
        print(f"[{label}] 대상 {len(jobs)}건 (구 {len(lawds)}개)")
        for _, ym, lawd in jobs:
            if used >= config.MAX_CALLS_PER_API:
                print(f"[{label}] 호출 한도 {config.MAX_CALLS_PER_API}회 도달 — 남은 기간은 다음 실행 때 이어서 받습니다.")
                break
            p = cache_path(kind, lawd, ym)
            old = json.loads(p.read_text("utf-8")) if p.exists() else None
            try:
                recs, names, n = fetch_month(kind, lawd, ym, key)
            except ApiFatal as e:
                print(f"중단: {e}")
                return False
            except RuntimeError as e:
                print(f"건너뜀: {e}")
                used += 1
                fails += 1
                if fails >= 5 and done == 0:
                    print("중단: 국토부 서버에 계속 연결되지 않습니다.")
                    return False
                continue
            used += n
            done += 1
            if done == 1 or done % 25 == 0:
                print(f"[{label}] {ym} {lawd} … {done}/{len(jobs)} (거래 {len(recs)}건)")
            # 최초 확인일(seen) 유지 — 이미 받아둔 달에서 새로 생긴 거래만 오늘 날짜로 표시
            prev = {rkey(r): r.get("seen") for r in (old or {}).get("items", [])}
            for r in recs:
                k = rkey(r)
                r["seen"] = prev.get(k) if k in prev else (TODAY.isoformat() if old else None)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps({"fetched": TODAY.isoformat(), "items": recs, "names": names},
                                    ensure_ascii=False, separators=(",", ":")), "utf-8")
        print(f"[{label}] 호출 {used}회")
    return True


# ───────────────────────── 대시보드 데이터 생성 ─────────────────────────
def build():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "apt").mkdir(exist_ok=True)
    per = {t["id"]: [] for t in config.TARGETS}
    names_by_gu = {}
    matched_names = {t["id"]: {} for t in config.TARGETS}
    coverage = {"T": set(), "R": set()}
    inv_gu = {v: k for k, v in config.GU.items()}

    for kind in ("T", "R"):
        for p in sorted((CACHE / kind).glob("*/*.json")):
            lawd, ym = p.parent.name, p.stem
            coverage[kind].add(ym)
            data = json.loads(p.read_text("utf-8"))
            g = names_by_gu.setdefault(inv_gu.get(lawd, lawd), {})
            for nk, c in data.get("names", {}).items():
                g[nk] = g.get(nk, 0) + c
            for r in data["items"]:
                if r.get("cancel"):
                    continue
                if kind == "R" and r.get("rent"):
                    continue                      # 월세 제외, 전세만
                for tid in matched_targets(lawd, r["dong"], r["apt"]):
                    per[tid].append(r)
                    mn = matched_names[tid]
                    nk = f'{r["dong"]} {r["apt"]}'
                    mn[nk] = mn.get(nk, 0) + 1

    idx = {"updated": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M"),
           "coverage": {k: [min(v), max(v)] if v else None for k, v in coverage.items()},
           "area": [config.AREA_MIN, config.AREA_MAX], "targets": [], "new": []}
    cutoff = (TODAY - dt.timedelta(days=14)).isoformat()

    for t in config.TARGETS:
        rows = sorted(per[t["id"]], key=lambda r: (r["date"], r["k"]))
        out = [[r["k"], r["date"], r["area"], r["floor"], r["price"], r.get("seen"), r["dong"], r["apt"]]
               for r in rows]
        (OUT / "apt" / f'{t["id"]}.json').write_text(json.dumps(
            {"id": t["id"], "name": t["name"], "trades": out}, ensure_ascii=False,
            separators=(",", ":")), "utf-8")
        lastT = next((r for r in reversed(rows) if r["k"] == "T"), None)
        lastR = next((r for r in reversed(rows) if r["k"] == "R"), None)
        idx["targets"].append({
            "id": t["id"], "name": t["name"], "region": t["region"],
            "nT": sum(r["k"] == "T" for r in rows), "nR": sum(r["k"] == "R" for r in rows),
            "lastT": [lastT["date"], lastT["area"], lastT["price"]] if lastT else None,
            "lastR": [lastR["date"], lastR["area"], lastR["price"]] if lastR else None,
            "matched": sorted(matched_names[t["id"]]),
        })
        for r in rows:
            if r.get("seen") and r["seen"] >= cutoff:
                idx["new"].append([t["id"], t["name"], r["k"], r["date"], r["area"], r["floor"], r["price"], r["seen"]])

    idx["new"].sort(key=lambda x: (x[7], x[3]), reverse=True)
    (OUT / "index.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), "utf-8")

    report = {"매칭결과": {t["name"]: sorted(matched_names[t["id"]]) or ["(매칭 없음 — config.py 확인)"]
                          for t in config.TARGETS},
              "구별_단지명": {g: sorted(v, key=lambda x: -v[x]) for g, v in names_by_gu.items()}}
    (OUT / "name_report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), "utf-8")
    empty = [t["name"] for t in config.TARGETS if not per[t["id"]]]
    print(f"생성 완료: 단지 {len(config.TARGETS)}개, 신규 {len(idx['new'])}건")
    if empty:
        print("거래 없음(단지명 확인 필요):", ", ".join(empty))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--build-only", action="store_true")
    ap.add_argument("--refetch", action="store_true")
    a = ap.parse_args()
    ok = True
    if not a.build_only:
        try:
            ok = collect(refetch=a.refetch)
        except ApiFatal as e:
            print(f"중단: {e}")
            ok = False
    build()
    sys.exit(0 if ok or a.build_only else 0)
