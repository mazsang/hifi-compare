#!/usr/bin/env python3
"""Fetch real in-ear frequency response measurements from the AutoEq project.

Data source: https://github.com/jaakkopasanen/AutoEq (MIT license)
The public AutoEq webapp exposes the same measurement database that the
project's results are computed from. We request the smoothed curve only
(no target, no EQ), which is the measured frequency response of each model.

Output: data/models.json, data/target.json
"""
import json
import math
import urllib.request

API = "https://autoeq.app/equalize"
GRID_STEP = math.log10(2) / 48  # 1/48 octave in log10 units

# name in AutoEq DB -> site metadata
MODELS = [
    # id, autoeq name, source, rig, brand, display, group, priceBand, tags
    ("airpods-pro-2", "Apple AirPods Pro 2 (ANC mode)", "crinacle", "711",
     "Apple", "AirPods Pro 2", "TWS", "30만원대",
     ["ANC 최상급", "공간음향", "아이폰 궁합", "무난한 튜닝"]),
    ("galaxy-buds2-pro", "Samsung Galaxy Buds2 Pro", "crinacle", "711",
     "Samsung", "Galaxy Buds2 Pro", "TWS", "20만원대",
     ["ANC", "갤럭시 궁합", "작은 착용감", "밝은 고음"]),
    ("wf-1000xm5", "Sony WF-1000XM5", "Super Review", "711",
     "Sony", "WF-1000XM5", "TWS", "30만원대",
     ["ANC 최상급", "LDAC", "풍성한 저음", "노이즈캔슬링"]),
    ("moondrop-chu", "Moondrop Chu", "crinacle", "711",
     "Moondrop", "Chu", "유선 IEM", "2만원대",
     ["입문 갓성비", "메탈 하우징", "하만 근접", "고정 케이블"]),
    ("moondrop-chu-2", "Moondrop Chu 2", "crinacle", "711",
     "Moondrop", "Chu II", "유선 IEM", "2만원대",
     ["입문 갓성비", "탈착 케이블", "저음 강화", "데일리"]),
    ("moondrop-blessing-3", "Moondrop Blessing 3", "crinacle", "711",
     "Moondrop", "Blessing 3", "유선 IEM", "30만원대",
     ["하이브리드", "분석적", "넓은 무대", "준레퍼런스"]),
    ("moondrop-blessing-2", "Moondrop Blessing 2", "crinacle", "711",
     "Moondrop", "Blessing 2", "유선 IEM", "30만원대",
     ["하이브리드", "중립적", "인기 스테디", "보컬"]),
    ("truthear-zero-red", "Truthear x Crinacle Zero RED", "crinacle", "711",
     "Truthear", "Zero:RED", "유선 IEM", "7만원대",
     ["하만 타겟", "저음 임팩트", "입문 추천", "2DD"]),
    ("truthear-zero", "Truthear x Crinacle Zero", "crinacle", "711",
     "Truthear", "Zero", "유선 IEM", "7만원대",
     ["하만 타겟", "저음 강조", "2DD", "입문 추천"]),
    ("truthear-hexa", "Truthear Hexa", "crinacle", "711",
     "Truthear", "Hexa", "유선 IEM", "10만원대",
     ["중립 모니터", "3드라이버", "선명한 중역", "분석적"]),
    ("sennheiser-ie-200", "Sennheiser IE 200 (long nozzle)", "crinacle", "711",
     "Sennheiser", "IE 200", "유선 IEM", "20만원대",
     ["부드러운 음색", "착용감", "장시간 청취", "편안한 고음"]),
    ("7hz-salnotes-zero", "7Hz Salnotes Zero", "crinacle", "711",
     "7Hz", "Salnotes Zero", "유선 IEM", "2만원대",
     ["초가성비", "메탈", "중립 성향", "탈착 케이블"]),
    ("tangzu-waner", "TANGZU Wan'er S.G", "crinacle", "711",
     "TANGZU", "Wan'er S.G", "유선 IEM", "2만원대",
     ["초가성비", "보컬 친화", "부드러운 고음", "데일리"]),
    ("shure-se215", "Shure SE215", "crinacle", "711",
     "Shure", "SE215", "유선 IEM", "10만원대",
     ["베이스 강조", "무대용", "차음성", "스테디셀러"]),
    ("final-e3000", "Final Audio E3000", "crinacle", "711",
     "Final", "E3000", "유선 IEM", "5만원대",
     ["부드러운 고음", "따뜻한 음색", "보컬", "장시간"]),
    ("etymotic-er2xr", "Etymotic ER2XR", "crinacle", "711",
     "Etymotic", "ER2XR", "유선 IEM", "20만원대",
     ["깊은 착용", "최고 차음", "모니터", "저음 강화형"]),
    ("dunu-kima", "DUNU Kima", "crinacle", "711",
     "DUNU", "Kima", "유선 IEM", "10만원대",
     ["메탈 하우징", "탄탄한 저음", "올라운드", "착용감"]),
    ("dunu-titan-s", "DUNU Titan S", "crinacle", "711",
     "DUNU", "Titan S", "유선 IEM", "10만원대",
     ["메탈", "밝은 고음", "선명도", "디자인"]),
]

TARGET_FILE = "targets/Harman in-ear 2019.csv"
TARGET_URL = "https://raw.githubusercontent.com/jaakkopasanen/AutoEq/master/targets/Harman%20in-ear%202019.csv"


def log_grid(lo=20.0, hi=20000.0, step=GRID_STEP):
    n = int(round(math.log10(hi / lo) / step)) + 1
    return [round(lo * (10 ** (i * step)), 2) for i in range(n)]


GRID = log_grid()


def interp_log(freqs, vals, grid):
    """Interpolate dB values onto a log-frequency grid (linear in log f)."""
    out = []
    lx = [math.log10(f) for f in freqs]
    ly = vals
    j = 0
    for g in grid:
        lg = math.log10(g)
        while j < len(lx) - 2 and lx[j + 1] < lg:
            j += 1
        # handle boundaries
        if lg <= lx[0]:
            out.append(ly[0])
            continue
        if lg >= lx[-1]:
            out.append(ly[-1])
            continue
        k = j
        while k < len(lx) - 2 and lx[k + 1] < lg:
            k += 1
        x0, x1 = lx[k], lx[k + 1]
        y0, y1 = ly[k], ly[k + 1]
        t = 0.0 if x1 == x0 else (lg - x0) / (x1 - x0)
        out.append(y0 + (y1 - y0) * t)
    return out


def post(payload):
    req = urllib.request.Request(
        API,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "User-Agent": "hifi-compare-prototype"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def fetch_model(name, source, rig):
    data = post({
        "name": name,
        "source": source,
        "rig": rig,
        "response": {"fr_fields": ["frequency", "raw", "smoothed"], "fr_f_step": 0.02},
    })
    fr = data["fr"]
    return fr["frequency"], fr["smoothed"]


def main():
    models = []
    for mid, name, source, rig, brand, display, group, price, tags in MODELS:
        freqs, vals = fetch_model(name, source, rig)
        curve = [round(v, 2) for v in interp_log(freqs, vals, GRID)]
        models.append({
            "id": mid,
            "name": display,
            "brand": brand,
            "autoeqName": name,
            "group": group,
            "priceBand": price,
            "tags": tags,
            "source": source,
            "rig": rig,
            "sourceUrl": "https://github.com/jaakkopasanen/AutoEq/blob/master/measurements/",
            "curve": curve,
        })
        print(f"ok {display:16s} {source:14s} n={len(curve)} 1k={curve[GRID.index(min(GRID, key=lambda g: abs(g-1000)))]:.1f}dB")

    with open("data/models.json", "w") as f:
        json.dump({"grid": GRID, "models": models}, f, ensure_ascii=False, separators=(",", ":"))

    # target curve, same grid
    with urllib.request.urlopen(TARGET_URL, timeout=60) as r:
        lines = r.read().decode().strip().splitlines()[1:]
    tf, tv = [], []
    for line in lines:
        a, b = line.split(",")
        tf.append(float(a))
        tv.append(float(b))
    tcurve = [round(v, 2) for v in interp_log(tf, tv, GRID)]
    with open("data/target.json", "w") as f:
        json.dump({"grid": GRID, "name": "Harman in-ear 2019", "curve": tcurve}, f,
                  ensure_ascii=False, separators=(",", ":"))
    print("target points", len(tcurve))


if __name__ == "__main__":
    main()
