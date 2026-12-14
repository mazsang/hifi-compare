# 이어폰 랩 (hifi-compare)

인이어 이어폰 두 개의 **실제 측정 주파수 응답(FR)** 을 겹쳐 보고, 음색 차이를 쉬운 한국어로 읽어 주는 비교 사이트 프로토타입입니다.

- 사이트: https://mazsang.github.io/hifi-compare/
- 정적 페이지(HTML/CSS/JS)만 사용합니다. 빌드 과정 없음, 외부 차트 라이브러리 없음(Canvas 직접 렌더링).

## 데이터

가짜 데이터는 쓰지 않았습니다. 모든 곡선은 [AutoEq](https://github.com/jaakkopasanen/AutoEq)(Jaakko Pasanen, MIT License) 프로젝트가 공개한 실제 측정값입니다.

| 항목 | 내용 |
| --- | --- |
| 측정 | crinacle (IEC 60318-4 / 711 커플러) 17종, Super Review (711 커플러) 1종 |
| 타겟 | Harman in-ear 2019 (AutoEq 타겟 라이브러리) |
| 가공 | AutoEq 웹앱의 `/equalize` API에서 smoothing된 측정 곡선만 요청(타겟·EQ 미적용) → 1/48 옥타브 로그 그리드(20Hz~20kHz, 479점)로 보간 |

수집 스크립트: `tools/fetch_data.py` (다시 실행하면 `data/models.json`, `data/target.json`을 재생성합니다).

### 포함 모델 (18종)

Apple AirPods Pro 2 (ANC), Samsung Galaxy Buds2 Pro, Sony WF-1000XM5, Moondrop Chu, Moondrop Chu II, Moondrop Blessing 3, Moondrop Blessing 2, Truthear x Crinacle Zero:RED, Truthear x Crinacle Zero, Truthear Hexa, Sennheiser IE 200, 7Hz Salnotes Zero, TANGZU Wan'er S.G, Shure SE215, Final Audio E3000, Etymotic ER2XR, DUNU Kima, DUNU Titan S

## 제품 사진

18종 전 모델의 제품 사진을 `assets/products/<모델 id>.webp`로 저장해 사이트에 직접 탑재합니다(외부 핫링크 없음 → 판매처 이미지 교체·차단과 무관하게 항상 표시됨).

- 출처: 각 브랜드 공식 사이트 또는 공식 판매처 제품 이미지(Apple, Samsung, Sony 공식 스토어, Moondrop 공식몰, ShenzhenAudio, Linsoul, HiFiGo, Audio46, final 공식 스토어).
- 가공: `tools/fetch_images.py`가 원본을 내려받고, `tools/build_product_images.py`가 테두리 배경을 카드 타일 색(`#f7f8fa`)으로 바꾸고 제품에 꼭 맞게 잘라 WebP(긴 변 900px)로 저장합니다. 원본 목록은 `fetch_images.py`의 `SOURCES`에 모델 id별로 정리되어 있습니다.
- 사진은 브랜드·모델 식별용이며, 카드에서 누르면 선택 시트가 열립니다.

## 기능

- **A/B 제품 카드**: 제품 사진 + 브랜드·모델·유형·가격대·성향 태그를 한 장에. 카드를 누르면 사진이 함께 보이는 선택 시트가 열립니다.
- **모델 선택 시트**: 이름·브랜드 검색, 유형 필터(전체 / 유선 IEM / TWS), 사진이 붙은 목록, 키보드(↑↓·Enter·Esc) 조작. 선택하면 A/B 카드·그래프·해설·구매 카드가 즉시 갱신됩니다.
- **인기 비교 조합 프리셋 7종** (URL 해시로 공유 가능)
- **FR 그래프**: 20Hz~20kHz 로그 스케일 Canvas, 저음/중역/고음 대역 음영, 호버·터치 툴팁, 정규화 기준(1kHz·중역 평균·타겟 대비) 전환, 하만 타겟 기준선 토글
- **비교 기준 안내**: 현재 정규화 기준을 한 줄로 설명하고, `?` 버튼으로 세 기준·타겟 스위치의 의미를 펼쳐 볼 수 있습니다.
- **자동 음색 해설**: 5개 대역(20–60, 60–250, 250–2k, 2–6k, 6–16kHz)의 dB 차이를 계산해 쉬운 문장으로 변환, 취향·장르 추천, 하만 타겟 대비 성향 표시
- **구매 링크**: 제품 사진이 붙은 구매 카드(네이버쇼핑·쿠팡 검색 링크, 어필리에이트 확장 지점). 그래프 범례에서 구매 섹션으로 바로 이동합니다.
- 다크/라이트 테마, 모바일·데스크톱 반응형 (모바일 390px에서 A/B 카드가 한 줄 높이로 접혀 그래프가 화면 안에 들어옵니다)

## 구조

```
index.html
assets/style.css
assets/app.js                # 선택 시트, Canvas 차트, 대역 분석 엔진
assets/products/*.webp       # 제품 사진 18종
data/models.json             # 18종 측정 곡선 + 메타데이터
data/target.json             # Harman in-ear 2019 타겟
tools/fetch_data.py          # AutoEq 데이터 수집 스크립트
tools/fetch_images.py        # 제품 사진 원본 다운로드(출처 목록 포함)
tools/build_product_images.py# 사진 정규화(배경 정리·크롭·WebP)
screenshots/                 # QA 스크린샷(저장소에는 커밋하지 않음)
```

## 고지

측정값은 측정자·이어팁·착용 상태에 따라 달라질 수 있습니다. 그래프와 해설은 선택을 돕기 위한 참고 자료이며 실제 청감과 다를 수 있습니다. 가격대 표기는 참고용입니다. 제품 사진의 권리는 각 브랜드에 있으며, 이 사이트는 제품 식별 목적으로만 사용합니다.
