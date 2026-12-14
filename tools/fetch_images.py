"""제품 사진 다운로드 → assets/products/*.webp 정규화.

소스: 제조사 공식몰/공식 리테일러 제품 이미지(화이트 배경 컷아웃 위주).
브랜드·모델이 맞는지 확인한 뒤 반영한다.
"""
import os
import sys
import requests
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.path.join(ROOT, "_img_tmp")
OUT = os.path.join(ROOT, "assets", "products")
os.makedirs(TMP, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

UA = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Accept": "image/avif,image/webp,image/*,*/*;q=0.8",
    "Referer": "https://www.google.com/",
}

SOURCES = {
    "airpods-pro-2": "https://www.apple.com/v/airpods-pro/t/images/meta/og__c0ceegchesom_overview.png",
    "galaxy-buds2-pro": "https://images.samsung.com/kdp/st/1/5ab39f9a-9f76-4be5-b7e2-ecf40795aade.png",
    "moondrop-chu": "https://cdn.prod.website-files.com/627128d862c9a44234848dda/641d56d5c09aba2bbfecaf13_CHU.jpg",
    "moondrop-chu-2": "https://cdn.prod.website-files.com/627128d862c9a44234848dda/64a67decb6354a3471c0d4cd_CHU2.jpg",
    "moondrop-blessing-3": "https://cdn.shopify.com/s/files/1/0013/3896/6076/products/8bfa23dd10ebe5f6fc3747b267247040_762c9170-3ff1-4a27-8d54-15e7bf0db997.jpg",
    "truthear-zero-red": "https://cdn.shopify.com/s/files/1/0013/3896/6076/files/604a5883e7b16781dd21978cc8754605.jpg",
    "truthear-zero": "https://cdn.shopify.com/s/files/1/0013/3896/6076/products/fce748f572934a5e659fe7e80bfaa730.jpg",
    "truthear-hexa": "https://cdn.shopify.com/s/files/1/0013/3896/6076/products/0806b453a26a44f0be4647d6c7ee7351_41d02bac-79b6-4cb2-8d89-3c9dc4972fb8.jpg",
    "sennheiser-ie-200": "https://cdn.shopify.com/s/files/1/0065/4432/6771/products/sennheiserie200.jpg",
    "7hz-salnotes-zero": "https://cdn.shopify.com/s/files/1/0040/7201/3924/products/1_5_76abebe9-16ab-44c6-b17d-25a941c8f96e.jpg",
    "tangzu-waner": "https://cdn.shopify.com/s/files/1/0040/7201/3924/files/1_1_6de22a9c-f831-4360-8118-a3efa7fe26b3.jpg",
    "shure-se215": "https://cdn.shopify.com/s/files/1/0065/4432/6771/products/5ba96cfdb59f6e94bee527c2054fa23f.jpg",
    "etymotic-er2xr": "https://cdn.shopify.com/s/files/1/0065/4432/6771/files/er2xrearphones-1copy.jpg",
    "dunu-titan-s": "https://cdn.shopify.com/s/files/1/0031/0453/8673/products/dunu-titan-s-iems-hifigo-929835.jpg",
}


def download(key, url):
    r = requests.get(url, headers=UA, timeout=45)
    r.raise_for_status()
    raw = os.path.join(TMP, key + ".bin")
    with open(raw, "wb") as f:
        f.write(r.content)
    im = Image.open(raw)
    print(key, im.format, im.size, len(r.content))
    im.save(os.path.join(TMP, key + ".png"))
    return im


def main(keys):
    for k in keys:
        try:
            download(k, SOURCES[k])
        except Exception as e:
            print("ERR", k, type(e).__name__, str(e)[:120])


if __name__ == "__main__":
    main(sys.argv[1:] or list(SOURCES))
