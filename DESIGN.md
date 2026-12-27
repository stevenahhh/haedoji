# 해돋이 Design System

## 0. Research Log

- Embedded refs: `apple.md` (Layer B, color restraint and radius tiers) with `taste-skill.md`. The request names the Apple look, so no other brand was weighed.
- Reference product: Apple Maps. The map fills the window, a floating sidebar on wide screens and a bottom sheet on phones hold everything else.
- StyleGallery: [overlay-stack](https://github.com/changeroa/StyleGallery/blob/main/layout/patterns/overlay-exception/overlay-stack.md), see section 4.
- HIG audit of the first build: 156 causes behind 404 findings. This file describes the design after that audit.
- Skipped lanes: Dribbble, Lazyweb and imagen drafts. The reference product is fixed by the request.

## 1. Atmosphere & Identity

The quiet minutes before sunrise: a muted map, clear glass, one warm light. The signature is the light path. It leaves the chosen point as a dotted neutral line where a ridge blocks the light and turns into a solid orange line where the Sun is seen.

## 2. Color

All tokens live in `src/tokens.css`. The map reads them from there, so it has no colors of its own.

| Role | Token | Light | Dark | More contrast, light / dark |
|---|---|---|---|---|
| Glass, small controls | --glass | rgb(255 255 255 / 0.84) | rgb(30 30 32 / 0.82) | opaque |
| Glass, panel and notices | --panel | rgb(255 255 255 / 0.98) | rgb(30 30 32 / 0.98) | opaque |
| Glass, opaque | --glass-solid | #ffffff | #1e1e20 | same |
| Raised, selected tab | --raised | #ffffff | #636368 | same |
| Fill, hover, pressed | --fill, --fill-hover, --fill-pressed | rgb(118 118 128 / 0.13, 0.2, 0.3) | 0.28, 0.38, 0.5 | 0.2, 0.32, 0.44 / 0.4, 0.55, 0.7 |
| Text | --text | #1d1d1f | #f5f5f7 | same |
| Text, secondary | --text-2 | #47474d | #c9c9cf | --text |
| Hairline | --separator | rgb(60 60 67 / 0.18) | rgb(235 235 245 / 0.18) | --edge |
| Edge of a control or a floating shape | --edge | #82828a | #8e8e96 | #5c5c63 / #b0b0b8 |
| Cannot be pressed now | --unavailable | --edge with 20 percent text | same | same |
| Accent | --accent | #0066cc | #5cb8ff | #004c99 / #8fd0ff |
| Small text in the accent | --accent-text | #004f9e | #5cb8ff | #003d7a / #8fd0ff |
| Accent fill, label on it | --accent-fill, --on-accent | #0066cc, #ffffff | #0a6fd6, #ffffff | #004c99 / #0058b0 |
| Failure | --failure | #b3261e | #ff8f88 | #8f1a13 / #ffb4ae |
| Sun, glyph on it | --sun, --on-sun | #c55300, #ffffff | #ffa056, #1d1d1f | #9a3f00 / #ffbd87 |
| Group of spots, whose small count needs a darker ground | --sun-group | #8f3c00 | #ffa056 | #7a3200 / #ffbd87 |
| Spots behind a chosen point, a group of them, the count | --spot-quiet, --spot-quiet-group, --on-spot-quiet | #9c653b, #6f4527, #ffffff | #a87a54, #d3a880, #1d1d1f | #6f4527, #57351d / #c99a70, #e6c3a3 |
| Chosen point, disc and ring | --point, --point-ring | #ffffff, #1d1d1f | same | same |
| Terrain in the chart | --terrain | #59616b | #b4bcc6 | #3f464e / #d5dae0 |
| Ground and halo of the map | --map-ground, --map-halo | #f2f3f0, #ffffff | #0c0c0c, #1d1d1f | same |

- Orange means the Sun, its light and the spots for watching it. A cloud, a mountain, waiting and a missing forecast are neutral, a failure has its own red.
- Accent marks the main action, links and what is switched on. Every other control is neutral.
- The chosen point is a white disc with a dark ring, on the map and in the chart.
- Small text has at least 7:1, all other text 4.5:1, shapes that carry meaning 3:1.

## 3. Typography

System font on Apple devices, Pretendard elsewhere: `-apple-system, BlinkMacSystemFont, 'Pretendard Variable', Pretendard, sans-serif`. Sizes are in rem and icons in em, so everything follows the text size of the browser. Labels on the map use Noto Sans from the map source and are scaled by the same factor; names beside marks stop at 1.5, so that they still fit on a phone. Where the sheet would cut the label of the ridge, the label leaves.

| Level | Size | Weight | Line height | Usage |
|---|---|---|---|---|
| Answer | 1.5rem | 700 | 1.3 | The answer for the chosen point |
| Title | 1.66rem | 700 | 1.3 | Name of the view |
| Heading | 1.328rem | 700 | 1.35 | Sections, and the name of a place, because its answer is the largest text there |
| Headline | 1.0625rem | 600 | 1.4 | Row titles, buttons, values |
| Body | 1.0625rem | 400 | 1.5 | Text |
| Footnote | 0.9375rem | 400 | 1.45 | Supporting text, chart labels |
| Caption | 0.75rem | 600, credits 400 | 1.15 | Label under a map button, map credits |

Below 768 px all sizes are 10 percent smaller through the root size, also on the map; fields stay at 16 px, because Safari zooms into smaller ones. Numbers are tabular everywhere. Korean wraps with `word-break: keep-all`; 볼 수 있습니다, other verbs with the word before them, a time and a day are joined with no-break spaces. Each size above the body is 1.25 times the next smaller one.

### Words

| Word | Means |
|---|---|
| 명소 | One of the known sunrise spots |
| 지점 | Any place that was chosen, spot or not |
| 지명과 주소 | Results of the place search |
| 해돋이 보기 | The title; the words before it change every 3 seconds and slide upwards |

## 4. Spacing & Layout

Base 4 px: 4, 8, 12, 16, 20, 24, 28, 32, 40. Offsets that line a 44 px target or the handle up with the text beside it follow from its size. Floating parts keep 12 px (`--inset`) from the window edge, panels 16 px inside.

Layout: whole app - controls float over one full-window map -> overlay-stack (https://github.com/changeroa/StyleGallery/blob/main/layout/patterns/overlay-exception/overlay-stack.md); scroll owner: `.panel__body`, or the whole panel when its head would take more than 60 percent; anti-patterns: a page that scrolls, panels stacked over the chosen point, a second scroll area inside the panel

- Wide, 768 px and up: panel on the left, 380 px, below 1000 px 320 px. A button folds it away.
- Narrow: the panel is a sheet with two sizes and no dragging. The small one shows the title with the search field, or a place with its answer and lead whole; 더 보기 above the sheet opens the large one, 접기 closes it. The large one leaves the date bar and that button free, and the map controls and credits leave. A place always opens small, a list comes back as it was left.
- Names on the map never run under a control or the sheet, nor out of the window, and groups of spots give way to marks and their names, the chosen point, the ridge with its label and the mark at the center (`map/space.ts`).
- The head of the panel (title, search, filter, or the name of the place) stays while the body scrolls.
- The camera fits what matters into the area that no control covers, beside or below the map controls, whichever shows more: all spots, a filtered list, or the chosen point with its ridge.
- Reading order: date, notice, panel, map controls, map.

## 5. Components

All components belong to the project; glyphs come from Lucide, map controls for credits and markers from MapLibre.

| Component | Source | Structure | States |
|---|---|---|---|
| Panel | `ui/Panel` | 더 보기 or fold button, head, one scrolling body | small, large, folded |
| View header | `ui/ViewHeader` | Back, name, supporting line, close to the list | - |
| Browse head | `ui/BrowseHead`, `ui/Title` | Changing title, search field, region and kind | empty, typing, filtered |
| Row | `app.css .row`, `ui/PlaceRow` | Glyph, title, supporting line | hover, pressed, focus as a filled row, with an inner ring for the keyboard, and without one only the row someone came back from is marked |
| Search results | `ui/SearchResults` | Spots, names and addresses, spots nearby | waiting, results, none with similar names, failed with the cause |
| Answer | `ui/PlaceView` | Answer and lead, time of the forecast, 가까운 명소 찾기 and 공유, chart, facts | waiting, known, failed |
| Nearby | `ui/Nearby` | Spots where the Sun is seen earlier | counting with a stop, results, none, failed |
| Ridge chart | `ui/RidgeChart` | Terrain along the direction of the Sun, blocked and free part of the light, axis with round distances, labels at the marks | light, held back, blocked |
| Date control | `ui/DateControl` | Previous, day with the native picker, next, New Year as a switch that returns to the day before, also after a reload; it leaves once New Year is the first day, and while a tall notice needs its place | first day, New Year on |
| Notice | `ui/Notice` | Sentence, one action, close; the buttons move below the sentence as soon as its longest word would not fit beside them; under the date bar on wide screens, above the sheet and beside the credits button on phones; on phones up to 740 px high it takes their place while it is shown; it leaves while the credits are open, and lies over the sheet rather than over the date where no room is left | with one step back or several, told with their number |
| Spinner | `ui/Spinner` | Ring that appears after one second, in the ink of its ground; a button keeps its glyph until then, and one that can be stopped gets a cross | turning, breathing with reduced motion |
| Share | `ui/ShareButton` | System sheet, else clipboard, else the link as text | - |
| Map controls | `map/MapControls` | Own location, center, zoom, in three capsules | busy, at the limit, covered |
| Callout | `map/Callout` | Time, short answer, doubts, point that can be dragged and moves the map at its edge | waiting, known, failed, dragged without an answer, folded while it would cover places that were just found |
| Spot marker | `map/spotLayers` | Orange disc; glyph for coast, mountain, island, inland from zoom 8; outlined when the position is approximate. Discs that would touch join in a group with a count, and up to zoom 12 every spot also has a small dot, so the map always shows all of them | hover, pressed, muted behind a chosen point |
| Mark | `map/layers` | Dark disc with a name for suggested places; a name never covers another mark, it leaves when no side is free. Marks that would touch join; up to three of them are still named | - |
| Map status | `map/MapStatus` | Loading, failed with the cause, no graphics; missing parts are told in a notice (without a retry). Without a map its buttons, the callout, the cross and the hint about it leave | - |

### Main screen

- Primary action: choosing a point on the map.
- One prominent button per state: 가까운 명소 찾기, or 다시 시도 after a failure.
- Priorities: 1. will the sun be visible here and how sure is that, 2. what to do next, 3. at what time and in which direction.
- Left out on purpose: saving, comparing, an explanation of the judgement, a chance in percent, a score, seconds.

| State, and what decides it | The user sees | Next action | Must not show |
|---|---|---|---|
| Nothing chosen | All spots in list and map | tap the map, search, pick a spot | an empty result |
| Terrain or forecast on its way | The rows of the result with 계산 중, a spinner after one second | read on, choose another point | an answer |
| Failed, offline, busy, blocked by the browser | What failed and why; what is known stays | 다시 시도 | a sky answer |
| Older forecast, new one failed; or terrain already decides | The answer, the time of its forecast and the cause | 새로 받기 | a failure in place of the answer |
| Late Sun behind a ridge | Full cloud: 보기 어려움 and the time as a condition. Otherwise 늦게 보임 with gaps or disagreement beside it | 가까운 명소 찾기 | a late time without its cloud |
| Fewer than 3 models | 이날의 구름 예보가 없습니다 | other date | a clear sky |
| Beyond 7 days | The day the forecast starts, time and terrain | come back that day | a sky answer |
| Models disagree, early forecast, approximate place | The answer with that doubt, also on the map and in rows | look again the evening before | the answer alone |
| Late: 20 minutes or more behind terrain | 떠오르는 순간은 산에 막힙니다, the late time | spots nearby | 볼 수 있겠습니다 |
| Blocked for 3 hours | 산에 막혀 보기 어렵습니다, no time | spots nearby | a time or a line to the Sun |
| Outside South Korea | A notice, the view stays | choose again | an answer |

A result belongs to the point and date that asked for it. A late answer for another point is dropped. A forecast older than one hour is read again when the page returns or stays open for the place on screen. A position that is uncertain by more than 200 m counts as approximate.

## 6. Motion & Interaction

- Press feedback in the same frame, on the map as well. The choice follows after 500 ms with a mouse and 400 ms by touch, because a second press at the same place is a zoom. A second press elsewhere replaces the first, and opening another view ends the waiting.
- Views and callout fade in over 200 ms, the sheet moves 320 ms with `cubic-bezier(0.2, 0.8, 0.2, 1)`, by its position alone, and can be caught at any time. The panel of a wide window slides out and in along one path, and a notice leaves as it came. With reduced motion sheet and panel fade and the camera jumps.
- Going back returns to the earlier view with its filter, scroll position and focus. A reload keeps the size of the panel, the scroll position and the part of the map. On a phone the filter for region and kind scrolls with the list, so the head leaves room for rows. A new view puts the focus on its title. When a pressed control goes away, the focus moves to the nearest one that is left. A late result takes the focus, or the view, only while nobody has gone on to something else (`src/focus.ts`).

## 7. Depth & Surface

One material: glass with a hairline and a soft shadow `0 8px 28px`, 16 percent black in light and 50 percent in dark. Small controls blur 24 px and lift the saturation; the panel is nearly opaque and blurs 30 px, so orange markers do not stain it. Inside a panel, structure comes from space and hairlines, never from another card.

Corners have a smoothing of 60 percent as in Figma (`src/corners.css`): the radius stays and each end of the arc eases into the side over another 0.6 radii, drawn with `clip-path: shape()`. Panel 26 px, notices 24, callout 20, rows and fields 12. Capsules keep round ends and ease only along their long sides. Full circles stay circles, and a browser without `shape()` shows the plain radius.

## 8. Accessibility Constraints & Accepted Debt

- WCAG 2.2 AA in both themes. Touch targets 44 px. Focus ring 3 px accent.
- Every map action has another way: search, spot list, arrow keys and Enter on the map, 중앙 선택. The center is marked in every view, because both act on it. Under the callout or a mark the cross shows only while the map or that button is in use. A tapped point moves to the center, so the map can be moved without dragging.
- `prefers-reduced-motion`, `prefers-reduced-transparency` and `prefers-contrast` are honored.
- Accepted debt: speech of screen readers, real phones and daylight were not tested, only names, roles, focus and live regions in headless Chromium. A canonical address and an absolute share image need a public address first. Texts exist in Korean only.
