# -*- coding: utf-8 -*-
"""
핫딜 가격 기준표 가져오기 스크립트
HotDeal2.0/PriceGuide 의 완성본 index.html 을 pages/hotdeal-price-guide.html 로 변환한다.
(가격 데이터 갱신은 PriceGuide 의 update.py 가 하고, 여기서는 사이트에 맞게 머리글과 색만 바꾼다)

사용법: python update_price_guide.py [원본 index.html 경로]
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / "HotDeal2.0" / "PriceGuide" / "index.html"
TARGET = ROOT / "pages" / "hotdeal-price-guide.html"

# 사이트 공통 색(css/common.css)에 맞추고 핫딜 메뉴로 돌아가는 머리글을 꾸민다
SITE_STYLE = """<style>
/* HelpDaegu 사이트에 맞춘 색과 머리글 (update_price_guide.py 가 넣음) */
:root[data-theme="dark"]{--bg:#0d1117;--surface:#161b22;--ink:#e6edf3;--muted:#8b949e;--line:#2a313b;--chip:#1c2333}
.site-nav{display:flex;align-items:center;justify-content:space-between;gap:12px}
.site-nav img{width:44px;height:44px;border-radius:10px;display:block}
.site-nav a{display:inline-flex;align-items:center;color:var(--muted);text-decoration:none;font-size:14px}
.site-nav .back{padding:9px 16px;border:1px solid var(--line);border-radius:8px;background:var(--surface)}
.site-nav .back:hover{color:var(--ink)}
</style>
"""
SITE_NAV = """<div class="wrap">
  <nav class="site-nav" aria-label="사이트 이동">
    <a href="../index.html"><img src="../LOGO1.png" alt="메인으로"></a>
    <a class="back" href="hotdeal-menu.html" id="back-btn">← 핫딜 메뉴</a>
  </nav>
"""

REPLACEMENTS = [
    ('<html lang="ko">', '<html lang="ko" data-theme="dark">'),
    ('<title>핫딜 가격 기준표</title>\n', ''),
    ('<meta name="claude:viewport-fit-sides" content="cover">\n', ''),
    ('</head>', '<title>핫딜 가격 기준표 - 상품별 초대박·대박 가격</title>\n</head>'),
    ('<div class="wrap">\n', SITE_STYLE + SITE_NAV),
]


def main():
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE
    html = source.read_text(encoding="utf-8")
    for old, new in REPLACEMENTS:
        # 원본 틀이 바뀌었으면 잘못된 페이지를 만들지 않고 멈춘다
        if html.count(old) != 1:
            sys.exit(f"원본 구조가 예상과 다릅니다 ({html.count(old)}회 발견): {old!r}")
        html = html.replace(old, new)
    TARGET.write_text(html, encoding="utf-8", newline="\n")
    print(f"완료: {TARGET} ({len(html):,}자)")


if __name__ == "__main__":
    main()
