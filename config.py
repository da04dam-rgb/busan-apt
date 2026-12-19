# -*- coding: utf-8 -*-
"""
관심 단지 설정 파일
--------------------------------------------------------------------
- lawd : 국토부 API 시군구코드(5자리). 여러 구에 걸칠 수 있으면 여러 개 넣으세요.
- dong : (선택) 법정동 이름. '자이', '더샵'처럼 흔한 이름은 동으로 한 번 더 거릅니다.
- match: 국토부 단지명(공백 제거, 대문자)에 들어있어야 할 키워드 묶음 목록.
         [["래미안","아이파크"]] → 두 단어가 모두 들어있으면 일치
         [["SK뷰"],["에스케이뷰"]] → 둘 중 한 묶음만 맞아도 일치
- exclude: 이 단어가 들어간 단지명은 제외

※ 국토부 데이터의 단지명은 실제 브랜드명과 다를 수 있습니다.
   수집 후 docs/data/name_report.json 을 열면 단지별로 어떤 국토부 단지명이
   매칭됐는지, 각 구에 어떤 단지명이 있는지 확인할 수 있으니 필요하면 여기를 고치세요.
"""

# 시군구 코드
GU = {
    "부산진구": "26230",
    "동래구": "26260",
    "남구": "26290",
    "해운대구": "26350",
    "금정구": "26410",
    "연제구": "26470",
    "수영구": "26500",
}

# 평형 필터: 전용면적(㎡) 기준
#   24평형 ≈ 전용 59㎡, 32~34평형 ≈ 전용 84㎡, 42평형 ≈ 전용 110~115㎡
AREA_MIN = 55.0
AREA_MAX = 120.0

# 수집 시작 연월 (2024년 1월부터)
TRADE_START = "202401"
RENT_START = "202401"

# 한 번 실행할 때 API별 최대 호출 수 (개발계정 일일 한도 안에서)
MAX_CALLS_PER_API = 900

# 매번 다시 받는 최근 개월 수 (신고기한 30일 + 해제 신고 반영)
REFRESH_MONTHS = 3

T = lambda gu: [GU[g] for g in gu]

TARGETS = [
    # ── 금정구 · 동래구 ──────────────────────────────
    {"id": "myeongryun-xi", "name": "명륜자이", "region": "금정·동래",
     "lawd": T(["동래구"]), "dong": ["명륜동"], "match": [["자이"]]},
    {"id": "dongnae-raemian-ipark", "name": "동래래미안아이파크", "region": "금정·동래",
     "lawd": T(["동래구"]), "match": [["래미안", "아이파크"]]},
    {"id": "myeongryun-tradium", "name": "명륜트라디움", "region": "금정·동래",
     "lawd": T(["동래구"]), "match": [["트라디움"]]},
    {"id": "jangjeon-raemian", "name": "장전래미안", "region": "금정·동래",
     "lawd": T(["금정구"]), "dong": ["장전동"], "match": [["래미안"]]},
    {"id": "busan-raemian-forestige", "name": "부산래미안포레스티지", "region": "금정·동래",
     "lawd": T(["동래구"]), "match": [["포레스티지"]]},
    {"id": "sajik-lotte-classic", "name": "사직롯데캐슬더클래식", "region": "금정·동래",
     "lawd": T(["동래구"]), "match": [["롯데캐슬", "클래식"]]},
    {"id": "sajik-asiad-ssangyong", "name": "사직아시아드쌍용", "region": "금정·동래",
     "lawd": T(["동래구"]), "dong": ["사직동"], "match": [["아시아드"], ["쌍용"]]},

    # ── 연제구 · 부산진구 ────────────────────────────
    {"id": "geoje-raycounty", "name": "거제레이카운티", "region": "연제·부산진",
     "lawd": T(["연제구"]), "match": [["레이카운티"]]},
    {"id": "yangjeong-skview-thesharp-xi", "name": "양정SK뷰더샵자이", "region": "연제·부산진",
     "lawd": T(["부산진구"]), "dong": ["양정동"],
     "match": [["자이", "더샵"], ["자이", "SK"], ["더샵", "SK"]]},
    {"id": "kcc-yangjeong-switzen", "name": "KCC양정스위첸", "region": "연제·부산진",
     "lawd": T(["부산진구", "연제구"]), "match": [["양정", "스위첸"], ["KCC", "스위첸"]]},
    {"id": "yeonsan-lotte-goldforet", "name": "연산롯데캐슬골드포레", "region": "연제·부산진",
     "lawd": T(["연제구"]), "match": [["골드포레"]]},
    {"id": "yangjeong-lotte-frontiel", "name": "양정롯데캐슬프론티엘", "region": "연제·부산진",
     "lawd": T(["부산진구"]), "match": [["프론티엘"]]},

    # ── 남구 ─────────────────────────────────────────
    {"id": "dil", "name": "디아이엘", "region": "남구",
     "lawd": T(["남구"]), "match": [["디아이엘"], ["DIL"]]},
    {"id": "daeyeon-hillstate", "name": "대연혁신힐스테이트", "region": "남구",
     "lawd": T(["남구"]), "dong": ["대연동"], "match": [["힐스테이트"]], "exclude": ["써밋"]},
    {"id": "daeyeon-summit", "name": "대연써밋", "region": "남구",
     "lawd": T(["남구"]), "match": [["써밋"]]},
    {"id": "daeyeon-skview-hills", "name": "대연SK뷰힐스", "region": "남구",
     "lawd": T(["남구"]), "match": [["SK뷰"], ["에스케이뷰"]]},
    {"id": "daeyeon-lotte-legend", "name": "대연롯데캐슬레전드", "region": "남구",
     "lawd": T(["남구"]), "match": [["롯데캐슬", "레전드"]]},

    # ── 수영구 ───────────────────────────────────────
    {"id": "namcheon-thesharp", "name": "남천더샵", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["남천동"], "match": [["더샵"]]},
    {"id": "namcheon-xi", "name": "남천자이", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["남천동"], "match": [["자이"]]},
    {"id": "namcheon-kcc-kolon", "name": "남천KCC코오롱하늘채", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["남천동"], "match": [["하늘채"], ["코오롱"]]},
    {"id": "namcheon-kumho", "name": "남천금호어울림", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["남천동"], "match": [["어울림"], ["금호"]]},
    {"id": "gwangan-xi", "name": "광안자이", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["광안동"], "match": [["자이"]]},
    {"id": "gwangan-ssangyong", "name": "광안쌍용", "region": "수영구",
     "lawd": T(["수영구"]), "dong": ["광안동"], "match": [["쌍용"]]},
    {"id": "define-gwangan", "name": "드파인광안", "region": "수영구",
     "lawd": T(["수영구"]), "match": [["드파인"]]},
    {"id": "centum-vista-dongwon", "name": "센텀비스타동원", "region": "수영구",
     "lawd": T(["수영구", "해운대구"]), "match": [["센텀비스타"]]},
    {"id": "thesharp-centum-foret", "name": "더샵센텀포레", "region": "수영구",
     "lawd": T(["수영구", "해운대구"]), "match": [["센텀포레"]]},

    # ── 해운대구 ─────────────────────────────────────
    {"id": "haeundae-xi-1", "name": "해운대자이1차", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["해운대자이"]], "exclude": ["2차", "2단지"]},
    {"id": "haeundae-xi-2", "name": "해운대자이2차", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["해운대자이2"]]},
    {"id": "dongbu-olympic", "name": "동부올림픽", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["동부", "올림픽"]]},
    {"id": "centum-leel", "name": "센텀르엘", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["르엘"]]},
    {"id": "venuev", "name": "베뉴브", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["베뉴브"]]},
    {"id": "centum-park", "name": "센텀파크", "region": "해운대구",
     "lawd": T(["해운대구"]), "match": [["센텀파크"]]},
]
