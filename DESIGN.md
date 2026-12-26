# 해돋이 Design System

## 0. Research Log

- Embedded refs: `apple.md` (Layer B, color restraint and radius tiers) with `taste-skill.md`. The request names the Apple look, so no other brand was weighed.
- Reference product: Apple Maps. The map fills the window, a floating sidebar on wide screens and a bottom sheet on phones hold everything else.
- StyleGallery: [overlay-stack](https://github.com/changeroa/StyleGallery/blob/main/layout/patterns/overlay-exception/overlay-stack.md), see section 4.
- HIG rules read before the first draft: design principles, layout, materials, color, typography, writing, accessibility, buttons, maps, sheets, search fields.
- Skipped lanes: Dribbble, Lazyweb and imagen drafts. The reference product is fixed by the request.

## 1. Atmosphere & Identity

The quiet minutes before sunrise: a muted map, clear glass, one warm light. The signature is the light path, an orange line that leaves the chosen point toward the sun and ends where a ridge or the sea horizon decides the sunrise. Orange belongs to the sun and to nothing else.

## 2. Color

| Role | Token | Light | Dark | Usage |
|---|---|---|---|---|
| Glass | --glass | rgb(255 255 255 / 0.84) | rgb(30 30 32 / 0.82) | Floating panels, with blur |
| Glass, opaque | --glass-solid | #ffffff | #1e1e20 | Reduced transparency, more contrast |
| Raised | --raised | #ffffff | #636368 | Selected segment |
| Fill | --fill | rgb(118 118 128 / 0.13) | rgb(118 118 128 / 0.28) | Fields, quiet buttons |
| Fill, hover | --fill-hover | rgb(118 118 128 / 0.2) | rgb(118 118 128 / 0.38) | Hover |
| Fill, pressed | --fill-pressed | rgb(118 118 128 / 0.3) | rgb(118 118 128 / 0.5) | Pressed |
| Text | --text | #1d1d1f | #f5f5f7 | Primary text |
| Text, secondary | --text-2 | #55555b | #b4b4ba | Supporting text |
| Separator | --separator | rgb(60 60 67 / 0.18) | rgb(235 235 245 / 0.18) | Hairlines |
| Control edge | --edge | #82828a | #8e8e96 | Edges that identify a control |
| Accent | --accent | #0066cc | #5cb8ff | Interactive text and icons, focus |
| Accent fill | --accent-fill | #0066cc | #0a6fd6 | The one prominent button |
| On accent | --on-accent | #ffffff | #ffffff | Label on the accent fill |
| Sun | --sun | #c55300 | #ffa056 | Sun glyph, light path, chart sun |
| Terrain | --terrain | #6f7680 | #9aa3ae | Ridge chart, blocked path |

- Accent means "you can act here". Sun means "the sun or its light". Neither is used for the other.
- Every outlook has its own glyph and words. Color only supports them.

## 3. Typography

System font on Apple devices, Pretendard elsewhere: `-apple-system, BlinkMacSystemFont, 'Pretendard Variable', Pretendard, sans-serif`. Sizes are in rem, so browser text size settings apply.

| Level | Size | Weight | Line height | Usage |
|---|---|---|---|---|
| Verdict | 1.75rem | 700 | 1.25 | The answer for the chosen point |
| Title | 1.375rem | 700 | 1.3 | Panel titles |
| Headline | 1.0625rem | 600 | 1.4 | Row titles, buttons |
| Body | 1.0625rem | 400 | 1.5 | Text |
| Footnote | 0.8125rem | 400 | 1.45 | Sources, limits, chart labels, in secondary ink |

Times and numbers use tabular numerals. Korean wraps with `word-break: keep-all`.

## 4. Spacing & Layout

Base 4 px: 4, 8, 12, 16, 20, 24, 32. Panel inset from the window edge 12 px, panel padding 16 px.

Layout: whole app - controls float over one full-window map -> overlay-stack (https://github.com/changeroa/StyleGallery/blob/main/layout/patterns/overlay-exception/overlay-stack.md); scroll owner: `.panel__body`; anti-patterns: a page that scrolls, panels stacked over the chosen point, a second scroll area inside the panel

- Wide, 768 px and up: panel on the left, 380 px wide, full height minus the inset. Map controls top right, date control top center of the free map area. The bottom edge stays free for the map credits.
- Narrow: the panel is a bottom sheet with three heights (peek, half, full), a grabber button and dragging. Date control and map controls sit at the top.
- The camera pads itself by the area the panel covers, so the chosen point stays visible.

## 5. Components

| Component | Structure | States |
|---|---|---|
| Panel | Glass surface, header, one scrolling body | peek, half, full on narrow screens |
| Search field | Icon, input, clear button | empty, typing, searching, results, no result, failed |
| Icon button | 44 px target, one glyph, name and tooltip | default, hover, pressed, focus, disabled, on, busy |
| Button | Capsule, 44 px high, quiet or prominent | the same |
| Segmented control | Two or three peers in a filled track | selected by a raised surface and weight |
| Row | Title, supporting line, trailing glyph | default, hover, pressed, focus, selected with a check |
| Reason | Glyph, statement, supporting line | loading, known, unknown |
| Ridge chart | Terrain silhouette along the sun's azimuth, sun, eye level | loading, drawn; text alternative beside it |
| Date control | Previous day, date with the native picker, next day | first day disables "previous" |
| Map callout | Time and outlook at the chosen point | computing, known, blocked, failed |
| Spot marker | Sun glyph pin; cluster shows a count | default, hover, selected |

### Main screen

- Primary action: choosing a point on the map. Prominent button: only "저장" in the result.
- Priorities: 1. will the sun be visible here, 2. at what time and in which direction, 3. why.
- Required content: verdict, time at this point, KASI-style time, direction, terrain reason, sky reason, horizon estimate marked as unconfirmed, "건물과 나무는 반영하지 않음", time the forecast was read, Open-Meteo link, map credits, ridge chart, save, compare, better spots nearby, every sunrise spot on the map.
- Left out on purpose: percentages, a score, a splash screen, a slogan, seconds, a badge that says models agree.

| State, and what decides it | The user sees | Next action | Requests | Must not show | Leaves by |
|---|---|---|---|---|---|
| Nothing chosen | Spot list and all markers | Tap the map, search, pick a spot | map, spots | an empty result | choosing |
| Terrain pending | Name, "지형을 계산하는 중" | choose another point | terrain tiles | a verdict | settle, 15 s limit |
| Terrain failed | "지형 자료를 불러오지 못했습니다" | 다시 시도 | none | an open horizon | retry |
| Sky pending | Time and terrain, sky line pending | read on | one forecast | "맑음" | settle, 15 s limit |
| Sky failed or busy | Time and terrain, the cause | 다시 시도 | none | a sky verdict | retry |
| Sky unknown: fewer than 3 models | "예보 없음" | other date | none | "맑음" | date |
| Beyond 7 days | Time and terrain, when the forecast starts | none | terrain only | a sky verdict | date |
| Known | Verdict, reasons, chart | 저장, 비교, 근처 추천 | none | a spinner | new point or date |
| Late: the terrain holds the sun back 20 minutes or more | "산에 막혀 떠오르는 순간은 보기 어렵습니다", the late time, the reasons | 근처 추천 | none | "볼 수 있겠습니다" | new point or date |
| Blocked for 3 hours | "산에 막혀 보기 어렵습니다" | 근처 추천 | none | a sunrise time at the point | new point |
| Outside South Korea | "국내 지점을 선택해 주세요" | choose again | none | a verdict | new point |

A result belongs to the point and date that asked for it. A late answer for another point is dropped.

## 6. Motion & Interaction

- Press feedback in the same frame. Panel and callout changes 200 ms ease-out, sheet heights 320 ms `cubic-bezier(0.2, 0.8, 0.2, 1)`, both interruptible.
- The camera eases to a chosen spot. With reduced motion it jumps and surfaces cross-fade.
- A placeholder shows at once; a spinner only after one second.

## 7. Depth & Surface

One material: glass with `blur(24px) saturate(1.8)`, a hairline edge and a soft shadow `0 8px 28px rgb(0 0 0 / 0.16)`. It is supplied by the brief and used for floating surfaces only. Inside a panel, structure comes from space and hairlines, never from another card.

Radius: panel 26 px, field and segment track 12 px, buttons are capsules.

## 8. Accessibility Constraints & Accepted Debt

- WCAG 2.2 AA in both themes. Touch targets 44 px. Focus ring 3 px accent, offset 2 px.
- Every map action has another way: search, spot list, arrow keys and "지도 중앙을 선택".
- `prefers-reduced-motion`, `prefers-reduced-transparency` and `prefers-contrast` are honored.
- Accepted debt: none.
