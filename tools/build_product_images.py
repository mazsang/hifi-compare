"""_img_tmp/*.png → assets/products/<id>.webp (제품 비율 유지, 라이트 스튜디오 배경).

- 투명 PNG 는 배경색 위에 합성
- 흰 배경 컷아웃은 테두리에서 이어진 배경만 타일 색으로 치환 (제품 안쪽 흰색은 보존)
- 물체 기준으로 꼭 맞게 잘라 카드 안에서 최대한 크게 보이도록 한다
"""
import glob
import os
from collections import deque

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "_img_tmp")
OUT = os.path.join(ROOT, "assets", "products")
os.makedirs(OUT, exist_ok=True)

BG = (247, 248, 250)          # 카드 타일과 같은 색
PAD_RATIO = 0.03              # 잘라낸 뒤 돌려주는 여백
TOL = 16                      # 배경으로 볼 색 차이
MAX_SIDE = 900                # 저장 해상도 상한 (레티나 카드 2배까지 충분)


def flatten_transparent(im, bg=BG):
    base = Image.new("RGBA", im.size, bg + (255,))
    base.alpha_composite(im)
    return base.convert("RGB")


def replace_border_bg(im, bg=BG, tol=TOL):
    """테두리에서 시작해 배경색과 이어진 영역만 bg 로 바꾼다(제품 내부 흰색 보존)."""
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    h, w, _ = a.shape
    border = np.concatenate([a[0, :, :], a[-1, :, :], a[:, 0, :], a[:, -1, :]])
    base = np.median(border, axis=0)
    diff = np.abs(a - base).sum(axis=2)
    near = diff <= tol

    visited = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if near[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if near[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and near[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    out = a.copy()
    out[visited] = bg
    residual = np.abs(out - np.array(bg)).sum(axis=2)
    return Image.fromarray(out.astype(np.uint8)), residual


def trim_by_diff(im, tol=18):
    a = np.asarray(im.convert("RGB")).astype(np.int16)
    bg = np.array(BG, dtype=np.int16)
    mask = np.abs(a - bg).sum(axis=2) > tol
    ys, xs = np.where(mask)
    if len(xs) == 0:
        return im
    return im.crop((max(xs.min() - 4, 0), max(ys.min() - 4, 0), min(xs.max() + 5, im.width), min(ys.max() + 5, im.height)))


def build(path):
    im = Image.open(path)
    if im.mode == "RGBA" and im.getchannel("A").getextrema()[0] < 250:
        im = trim_by_diff(flatten_transparent(im))
    else:
        im, _ = replace_border_bg(im.convert("RGB"))
        im = trim_by_diff(im)

    w, h = im.size
    pad_x = int(w * PAD_RATIO)
    pad_y = int(h * PAD_RATIO)
    out_im = Image.new("RGB", (w + pad_x * 2, h + pad_y * 2), BG)
    out_im.paste(im.convert("RGB"), (pad_x, pad_y))
    out_im.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    name = os.path.basename(path)[:-4] + ".webp"
    out = os.path.join(OUT, name)
    out_im.save(out, "WEBP", quality=86, method=6)
    print(name, out_im.size, os.path.getsize(out))


if __name__ == "__main__":
    for p in sorted(glob.glob(os.path.join(SRC, "*.png"))):
        if "sheet" in p:
            continue
        build(p)
