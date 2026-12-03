# Jun Jin · 金君

Academic homepage at the School of Mathematical Sciences, Yangzhou University.

Website: https://junjin17116.github.io/

## Structure

Home · Papers · Grants · Group · Teaching · [Time & Markets](time-markets.html)

Static HTML and CSS; no framework or package installation required. GitHub Pages publishes from the main branch, repository root.

## Update

Edit `site-data.json`, run `python3 build.py`, and commit the regenerated HTML pages. To use a photograph, add `assets/photo.jpg` and change the `portrait` field.

Publication lists, book reviews (`book_reviews`), editorial appointments (`editorial_service`), grants, students and formal course listings may be extended in the data file. Current details are also linked to the official university profile.

Official profile: https://teacher.yzu.edu.cn/JJ1234567/zh_CN/index/496567/list/index.htm

The layout follows the academic site structure of https://xingcaigithub.github.io/index.html using original HTML/CSS and responsive styling.


Book reviews appear in the Papers year list. The former `book_reviews.html` URL redirects to the book review in Papers.


## New Year countdowns and views

The Time & Markets page has two festive image cards with live days/hours/minutes/seconds. All deadlines use Asia/Shanghai (UTC+8). Gregorian New Year advances annually; Lunar New Year prioritizes the Hong Kong Observatory dates for 2025–2034 and uses the browser's Chinese calendar for later years. On each holiday, greetings display for that Beijing calendar day.

The footer uses Busuanzi's shared site page-view count (not unique visitors and not localStorage). It counts page loads across the site; a repeated visit can add another view. Network failure or blocking displays an unavailable message rather than a made-up number. Service: https://busuanzi.ibruce.info/

Calendar reference: https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf

Illustrations: assets/new-year-fireworks.webp and assets/lunar-new-year-lanterns.webp. Generated with the built-in image generation tool; live numbers are HTML, not baked into the images. See assets/IMAGE-CREDITS.md for prompts.

## Market indices

Below the countdowns, the Time & Markets page refreshes SSE Composite (`sh000001`), Shenzhen Component (`sz399001`), STAR Composite (`sh000680`), ChiNext (`sz399006`), Dow Jones Industrial Average (`us.DJI`), S&P 500 (`us.INX`), Nasdaq Composite (`us.IXIC`) and Nasdaq-100 (`us.NDX`) from Tencent Finance, plus KOSPI from NAVER Finance, every 30 seconds while the page is visible. Visitors may also refresh manually. Tencent quotes are read with CORS and parsed as text (never evaluated); NAVER's public JSONP callback supplies KOSPI. No API keys or account credentials are used.

Each card retains the source timestamp and time zone. The retrieval time is labeled separately and does not substitute for a quote timestamp. Quote delays remain possible; closed markets show the latest available quote. Failed requests preserve an already loaded value with a warning, or display an unavailable state, never a made-up number. Index names link to their source pages.

The nine indices are grouped into China, US and Korea. Nasdaq-100 is labeled as a technology-heavy representative, not a pure technology sector index. Tencent symbols are taken from the generated cards so that query and error-state counts stay aligned with the displayed list.
