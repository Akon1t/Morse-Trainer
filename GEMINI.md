# GEMINI.md — Тренажёр Морзе (`morse-trainer`)

Одностраничное офлайн-PWA для изучения азбуки Морзе (латиница A–Z, цифры 0–9, знаки `.,?/=` и служебные `AR/SK/BT/KN/BK`) на русском языке. Без сборки и внешних CDN; использует обычные `<script src>` с общим пространством имён `window.MT` (совместимо с `file://`).

## Запуск
- Напрямую: двойной клик по `index.html` (работает всё, кроме установки PWA и Service Worker).
- Как PWA / офлайн-кэш: любой статический HTTP-сервер в папке `f:\Projects\morse-trainer`.

## Карта файлов
- `index.html` — каркас приложения, шапка, секции вкладок, нижняя навигация, лампа, тост.
- `styles.css` — тёмная тема и стили всех режимов.
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA-манифест, Service Worker (`morse-trainer-v3`) и иконки.
- `js/data.js` — `MORSE`/`REVERSE` (41 символ), `KOCH_ORDER`, `PROSIGNS`, `CONFUSABLE_GROUPS`, русские мнемоники, `WORDS`, `QCODES`, `ACHIEVEMENTS`, `QSO_NAMES`, `QSO_CITIES`, `makeCallsign`.
- `js/core.js` — чистые функции: `timing`, `buildSchedule`, `encodeText`, `decodeMorse`, `renderWav`, `vibrationPattern`, `dateKey`, `computeStreak`, `alignGroups`, `analyzeRhythm`, `updateSrs`.
- `js/storage.js` — `localStorage` (`morseTrainer.v2`, миграция из `v1`), строгое правило Коха (общая + новый символ), SRS, `maybeAutoSpeed`, `checkAchievements`, шина `MT.on`/`MT.emit`.
- `js/audio.js` — Web Audio (тоны, QSB, полосовой шум эфира, `playPileup`), вибрация, лампа, экспорт WAV.
- `js/ui.js` — `morseVisual`, `toast`, `lamp`, `weightedPick` (буст нового символа + SRS + время реакции), `kochStatusText`, `updateHeader`.
- `js/modes/alphabet.js` — сетка (буквы, цифры, знаки и служебные, режим «Только звук») + SVG-дерево.
- `js/modes/learn.js` — контейнер вкладки «Учёба» (`MT.modes.learn.open(sub, arg)`).
- `js/modes/learn-daily.js` — 5-этапный «Урок дня».
- `js/modes/learn-listen.js` — на слух (варианты / ввод, замер времени реакции, буст нового символа).
- `js/modes/learn-icr.js` — мгновенное узнавание на время (0.8–2.0 с).
- `js/modes/learn-headcopy.js` — приём в уме (слова, Q-коды, фразы).
- `js/modes/learn-read.js` — чтение кода (не влияет на Коха).
- `js/modes/learn-copy.js` — приём групп Коха с diff и автоповышением скорости.
- `js/modes/learn-confusables.js` — похожие пары + «Сравнить все».
- `js/modes/learn-words.js` — слова, позывные, Q-коды, служебные.
- `js/modes/learn-qso.js` — симулятор радиосвязи (QSO) и пайлап (1–3 станции).
- `js/modes/keyer.js` — прямой ключ (адаптивный порог), ямбический манипулятор, режимы Задание/Эхо/Свободный, разбор ритма.
- `js/modes/translator.js` — переводчик текст ⇄ Морзе, озвучка, копирование, WAV.
- `js/modes/progress.js` — Кох, сегодня/SRS, рекорды, достижения, SVG-график за 14 дней, топ ошибок, таблица.
- `js/modes/settings.js` — звук, обучение («Только звук», автоскорость), шум, QSB, вибрация, лампа, ключ, цель, PWA.
- `js/pwa.js`, `js/app.js` — PWA и главный контроллер.

## Схема `localStorage` (`morseTrainer.v2`)
`{ version: 2, unlocked, stats: { listen, read, key }, confusion, recent, recentNew, newCharRemaining, srs, achievements, daily, records: { copyWpm, keyWpm, bestStreak, icrStreak, qsosCompleted, dailyLessons }, keyer: { dotEst }, ui, settings }`

## События шины (`MT.on` / `MT.emit`)
- `unlock (char)` — открыт новый символ по методу Коха.
- `goal` — впервые за день выполнена дневная цель.
- `speedup ({ wpm, farnsworth })` — автоповышение скорости.
- `achievement (ach)` — получено достижение.
- `stats` — обновилась статистика/активность.
