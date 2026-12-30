# slc.kg — новый фронтенд (Next.js)

Переписывание сайта ОАО «ГЛК» с WordPress на Next.js **с сохранением текущего UX/UI один в один**.

## Как это устроено

Сайт работает без WordPress: страницы, картинки, документы, формы, поиск, RSS и карту сайта отдаёт Next.js.
WordPress нужен только для повторной выгрузки содержимого и скриншотной сверки со старым сайтом.

| Что | Где |
|---|---|
| Маршруты (те же URL, что в WordPress) | `src/app/…` — по папке на URL: `(home-ky)` → `/`, `ru/home` → `/ru/home/`, `en/home-english` → `/en/home-english/` |
| Сборка layout + страница + метаданные для перенесённой страницы | `src/legacy/legacyRoute.tsx` |
| Оболочка темы Avantage: `<html>`, `<body>`, стили в исходном порядке | `src/legacy/LegacyDocument.tsx` |
| Загрузка старых скриптов (jQuery, слайдеры, карта…) после гидратации | `src/legacy/LegacyScripts.tsx` |
| SEO-метаданные из Yoast → Metadata API | `src/legacy/metadata.ts` |
| Разметка, импортированная из WordPress (генерируется, не править руками) | `src/legacy/generated/<lang>/<slug>/` |
| **Переписанные компоненты** (на данных) | `src/components/site/` — шапка: `Header.tsx` |
| **Контент** (выгружен из WordPress) | `src/content/` — JSON-файлы и типы в `types.ts` |
| **Контент, опубликованный из админки** | `cms-content/` (или `CMS_CONTENT_DIR`), читается через `src/content/store.ts` поверх `src/content/` |
| Тесты эквивалентности: компонент выдаёт тот же HTML, что WordPress | `src/components/**/*.test.tsx` (`npm test`) |
| CSS/JS/шрифты темы и плагинов (те же пути) | `public/wp-content/…`, `public/wp-includes/…` |
| Медиафайлы `/wp-content/uploads/…` | `uploads/` (или `UPLOADS_DIR`), не в Git; копирует `npm run uploads:copy` |

### Этапы
1. **Импорт** — страница один раз конвертируется из HTML WordPress в React-компоненты
   (`npm run legacy:import -- /ru/home/ ru home`). Разметка, классы и порядок стилей те же,
   поэтому страница совпадает пиксель в пиксель.
2. **Рефакторинг** — сгенерированные компоненты постепенно переносятся в `src/components`
   и переводятся на данные (меню, тексты, новости — из CMS), jQuery-поведение переписывается на React.
3. **Отключение WordPress** — сделано.

После каждого шага — **скриншотная сверка** с оригиналом.

### Как переписывается блок (на примере шапки)
1. Данные блока выносятся в `src/content/` (для шапки — `scripts/legacy/extract-header.mjs`, один раз).
2. Пишется компонент в `src/components/site/`, который из этих данных строит ту же разметку.
3. Тест сравнивает HTML компонента с импортированной разметкой WordPress на всех языках
   (порядок атрибутов не важен, текст и пробелы — важны: тема верстает меню inline-блоками).
4. Компонент подключается в `src/legacy/legacyRoute.tsx` вместо сгенерированного, затем скриншотная сверка.
   Секцию контента страницы заменяют через `replace` (сгенерированный `Content` принимает
   `replace={{ Section06: … }}`); legacy-скрипты, которые мешают новому компоненту, отключают через `dropScripts`.
   Для главных страниц оба списка — в `src/legacy/home.tsx`.

Сделано: **шапка** (меню, логотипы, соцсети, подсветка текущего пункта меню), **подвал** (`src/components/site/Footer.tsx` + `src/content/footer.ts`; блоки Bold Builder — `src/components/bb/BoldBuilder.tsx`, переиспользуются для контента страниц),
**«Наши реализованные проекты»** и **«Последние новости»** на главных (`ProjectsSection.tsx`, `NewsSection.tsx` с общей оболочкой `HomeSection.tsx` в `src/components/site/`;
данные — `src/content/home.ts`, `projects.ts`; новости — 6 последних записей из `src/content/posts`, `news.ts`).
В WordPress плитки проектов подгружались AJAX-запросом с nonce, который в импортированной разметке устаревал, и сетка оставалась пустой.
Теперь они рендерятся на сервере, а от скрипта темы оставлена только раскладка masonry (`src/components/bb/PortfolioTiles.tsx`).
Данные извлечены `scripts/legacy/extract-projects.mjs`; там же сохраняются ответы WordPress для теста (`src/test/fixtures/portfolio-tiles/`).

### Движок Bold Builder (`src/components/bb/engine/`)
Страницы WordPress собраны из шорткодов Bold Builder (`[bt_bb_section][bt_bb_row][bt_bb_column]…`).
Вместо ручного переписывания каждой секции контент берётся из базы как данные, и движок рендерит его так же, как плагин:
- `scripts/legacy/export-bb-pages.mjs` выгружает шорткоды страниц в `src/content/pages/<lang>/<slug>.json`,
  а используемые картинки — в `src/content/media.json` (размеры, srcset, наличие .webp);
- `shortcodes.mjs` — парсер шорткодов (как в WordPress); `layout.tsx`, `content.tsx` — элементы, перенесённые из PHP
  плагина и темы Avantage; `media.tsx` — `wp_get_attachment_image` + `<picture>` с WebP; `formatting.ts` — `wpautop`/`wptexturize`;
- `render.test.tsx` сверяет каждую секцию с импортированной разметкой WordPress. Неподдержанный элемент
  выбрасывает `UnsupportedError`, поэтому секция подключается (`BbSection` в `src/legacy/home.tsx`), только когда тест зелёный.

Поддержано: section (фоны, покрывающие картинки), row, row_inner, column, column_inner (фоны), headline, separator,
floating_element, floating_image, image, button, text, service (+ иконки), accordion, counter, raw_content, content_slider.
Главные страницы (все три языка) целиком рендерятся движком, кроме двух динамических блоков — «Проекты» и «Новости»
(отдельные компоненты на данных, см. выше). Импортированная разметка контента главных больше не используется.
`BB_REPORT=<файл> npm test` пишет отчёт: какие секции совпадают и какой элемент ещё не поддержан.

### Остальные страницы
`node scripts/legacy/export-bb-pages.mjs` выгружает **все** страницы Bold Builder: контент → `src/content/pages/<lang>/<имя>.json`
(вместе с SEO-тегами Yoast, JSON-LD, классами `<body>` и ссылками переключателя языков), список — `manifest.json`,
снимок контента из WordPress → `src/test/fixtures/pages/` (эталон для теста).
- `src/content/pages/served.ts` — `SERVED`: страницы, которые отдаёт Next.js. `src/proxy.ts` переписывает их адрес
  на внутренний маршрут `src/app/(bb)/bb-page/[id]`; все прочие адреса по-прежнему уходят в WordPress.
- Оформление страницы (`src/legacy/bbPage.tsx`): стили и скрипты темы — от импортированной главной того же языка
  (они одинаковы на всех страницах), шапка/подвал/хвост (`BodyTail` с переключателем языков) — компоненты на данных.
- `pages.test.tsx` сверяет каждую страницу из `SERVED` со снимком WordPress посекционно;
  `BB_PAGES_REPORT=<файл> npm test` — отчёт по всем страницам (что совпадает, чего не хватает).
- После повторного экспорта перезапустить `npm run dev`: Turbopack не всегда подхватывает изменённые JSON.

### Страницы без Bold Builder, поиск, старые адреса, формы
- `node scripts/legacy/export-plain-pages.mjs` (после `export-bb-pages.mjs`) выгружает простые страницы (`text` вместо дерева,
  `plain: true` в `manifest.json`), сведения о страницах для поиска (`pages/info.json`) и шаблоны страницы поиска (`search.json`).
- **Поиск** (`/?s=…`, `/ru/page/2/?s=…`): `src/lib/search.ts` ищет как WordPress — новости, проекты и страницы языка, совпадения
  в заголовке выше, затем по дате; `src/proxy.ts` переписывает адрес на `src/app/(bb)/bb-search`. `SearchResults.test.tsx`
  сверяет первые две страницы на трёх языках.
- **Старые адреса** (`/ky/<страница>/`, `/faq/`, `/ru/2025/` …) ведут на нынешние с кодом 301: `src/lib/redirects.ts`.
- **Формы заявок** (`/ru/submit-a-request/`, `/en/apply-now/`, `/тапшыруу/`): разметка и скрипт Contact Form 7 прежние, но отвечает
  им `src/app/wp-json/contact-form-7/…` (`src/lib/applications.ts`): проверяет поля и файлы, сохраняет заявку в админку и, если
  настроена почта, отправляет уведомление. **Для работы форм нужна база админки** (`DATABASE_URL`, `PAYLOAD_SECRET`).

### Новости (записи)
- `node scripts/legacy/export-posts.mjs` → `src/content/posts/<lang>/<id>.json` (текст, дата, рубрики, теги, галерея,
  SEO/шапка страницы) и снимки WordPress → `src/test/fixtures/posts/`.
- Разметка — `src/components/site/Post.tsx` (шаблоны темы `single.php`, `views/prev_next.php`, `sidebar.php`):
  текст через `wptexturize`/`wpautop` с типографикой языка (в RU — «ёлочки» и длинное тире), «Назад/Вперёд» и
  боковая колонка (архив по месяцам, облако тегов) вычисляются из списка записей.
- Маршрут `src/app/(bb)/bb-post/[id]`, адреса записей переписывает `src/proxy.ts`; исключения — `NOT_SERVED`
  в `src/content/posts/served.ts`. `Post.test.tsx` сверяет все записи со снимками.

### Страницы проектов
- `node scripts/legacy/export-posts.mjs portfolio` → `src/content/cases/` (тот же формат, что у записей), снимки →
  `src/test/fixtures/cases/`. Разметка — `src/components/site/Case.tsx` (`views/portfolio/single/standard.php`):
  галерея (слайдер), текст, «Назад/Вперёд»; маршрут `src/app/(bb)/bb-case/[id]`; `Case.test.tsx` сверяет все 36.

### Ленты новостей
- `node scripts/legacy/export-lists.mjs` (после экспорта записей) → `src/content/lists/manifest.json`: лента новостей и её
  страницы, архивы по месяцам, рубрики, теги — по каждому языку, с SEO и шапкой; снимки → `src/test/fixtures/lists/`.
- Какие записи в ленте — вычисляется из записей (`listPosts`), так что новые записи попадают в ленты без повторного экспорта.
- Разметка — `src/components/site/PostList.tsx` (`views/post/list/standard.php`): заголовок и кнопка карточки — элементы
  движка Bold Builder (как в теме), выжимка — 55 слов текста и «...», пагинация по 10.
- Маршрут `src/app/(bb)/bb-list/[id]`, адреса — `src/content/lists/served.ts`; `PostList.test.tsx` сверяет все ленты.
- Ленивую загрузку логотипов подвала WordPress решает по счёту картинок на странице, включая картинки в текстах записей
  (смайлики), даже если текст идёт только на выжимку: см. `contentImageCount`.

### Лизинговый калькулятор
- Расчёты — `src/lib/leasing.ts` (перенос `calculator.js` плагина); `leasing.test.ts` прогоняет оригинальные
  функции из `public/wp-content/plugins/leasing-calculator/assets/js/calculator.js` рядом с портом на 1 120 наборах
  параметров — результаты совпадают бит в бит.
- Разметка и тексты — `src/content/leasingCalculator.ts` (извлечены `scripts/legacy/extract-calculator.mjs` из PHP-шаблона,
  байт в байт), поведение — `src/components/calculator/` (старый скрипт на страницах движка отключён).
- Скачивание графика — `POST /api/leasing-schedule/` (тот же .xls, что отдавал WordPress, но без nonce WordPress).

### Подвал на кыргызском
Внизу подвала на KY-страницах — главное кыргызское меню (верхний уровень, без id). Импортированная KY-главная показывала
русское меню: локальный WordPress отдаёт вместо KY-главной другую страницу, поэтому эталон для KY-подвала —
обычная KY-страница (`src/test/fixtures/footer/`).

### Страница 404
- `node scripts/legacy/export-404.mjs` → `src/content/notFound.json`: страница «не найдено» на каждом языке
  (шаблон темы `404.php` с настройками темы), маршрут `src/app/(bb)/bb-404/[lang]`.
- На неизвестные адреса `src/proxy.ts` отдаёт эту страницу со статусом 404. `notFound()` в маршруте не используется:
  при собственном корневом layout Next.js отдал бы вместо страницы свою аварийную оболочку.
- Сравнение адресов, которые у WordPress и Next.js разные: `npm run visual:compare -- /ru/нет-такой/=/bb-404/ru/`.

### Работа без WordPress
- **Медиафайлы** `/wp-content/uploads/…` — из папки `uploads/` (`src/app/bb-media`, `src/lib/media.ts`; другая папка — `UPLOADS_DIR`).
  `npm run uploads:copy -- [папка uploads WordPress]` копирует туда только то, что использует сайт (картинки со всеми размерами,
  документы), и только если содержимое файла соответствует типу. Папка (~830 МБ) не в Git: на новой машине её копируют отдельно.
  Отдаются только картинки, PDF, DOCX/XLSX и CSS Elementor; `.php`, `.html` и прочее — 404.
- **Карта Кыргызстана** на главных: `node scripts/legacy/export-kmap.mjs` → `src/content/kmap.json` (айыл аймаки, их
  показатели, иерархия областей/районов) и ответы WordPress → `src/test/fixtures/kmap/`. AJAX-запросы карты
  (`admin-ajax.php?action=kmap_…`) отвечает `src/app/api/kmap` (`src/lib/kmap.ts`, перенос `includes/data.php`);
  `kmap.test.ts` сверяет все 106 ответов. SVG карты — в `public/`.
  В копии `map.js` одна правка: статистика страны запрашивается после того, как скрипт построил раскладку карты.
  Медленный WordPress всегда отвечал позже, быстрый ответ приходил раньше, и карта получала не тот масштаб,
  а дата отчёта не показывалась.
- **Карта сайта Yoast и robots.txt**: `node scripts/legacy/export-sitemaps.mjs` → `src/content/sitemaps.json`
  и стиль `main-sitemap.xsl` в `public/`. Отдаёт `src/app/bb-sitemap` (`src/lib/sitemap.ts`), `/sitemap.xml` → 301 на
  `/sitemap_index.xml`. Адреса, которых Next.js не отдаёт (страницы айыл аймаков плагина карты, автор, `/cases/`,
  служебные страницы темы), из карт убираются, пустые карты — из индекса.
- **RSS**: `node scripts/legacy/export-feeds.mjs` (после `export-sitemaps.mjs`) обходит все отдаваемые страницы
  в WordPress и сохраняет ссылки на ленты из их `<head>` (`src/content/feeds.json`, их выводит `legacyMetadata`) и сами ленты (`feedBodies.json`, отдаёт `src/app/bb-feed`). Ленты комментариев WordPress
  объявляет, но отвечает на них 404 — без WordPress так же.
- Если задать `LEGACY_ORIGIN` (адрес WordPress) при сборке и запуске, карта Кыргызстана, медиа, карты сайта, RSS, robots.txt
  и неизвестные адреса снова пойдут к нему.

### Подвал на записях, лентах и проектах
Эти страницы собраны не Bold Builder, и WordPress пропускает шаблон подвала через `wpautop`: нет обёртки `bt_bb_wrapper`,
вокруг секций и внутри текстовых блоков появляются пустые `<p>` (подвал выше на 36–56 px). `SiteFooter` с `autop`
воспроизводит это (`SiteShell` в `src/legacy/bbPage.tsx`); эталон — `src/test/fixtures/footer/ru-post-6683.html`.

Тесты запускать из пути с заглавной буквой диска (`cd C:\Users\…\frontend`): если VS Code открыл папку как `c:\…`, vitest загружается дважды и падает с `Cannot read properties of undefined (reading 'config')`.

## Разработка

Нужны папка `uploads/` (`npm run uploads:copy`) и база админки (см. ниже). Локальный WordPress на `http://localhost:8080`
(`../docker-compose.local.yml`) — только для выгрузки и скриншотной сверки.

```powershell
npm install
npx playwright install chromium   # один раз, для сверки
npm run dev                       # http://localhost:3000/ru/home/
```

Импорт / обновление страницы из WordPress:

```powershell
npm run legacy:import -- /ru/home/ ru home
```

Перенести новую страницу: импортировать её, затем создать папку маршрута с тем же URL
и три файла по образцу `src/app/ru/home/` (`legacy-page.ts`, `layout.tsx`, `page.tsx`).
Каждая перенесённая страница — отдельный корневой layout (у страниц разные `<html lang>` и классы `<body>`).

Перенесены: главные `/` (KY), `/ru/home/` (RU), `/en/home-english/` (EN).

Тесты (эквивалентность разметки):

```powershell
npm test
```

Скриншотная сверка (WordPress vs Next.js, ширины 375 / 768 / 1440):

```powershell
npm run visual:compare -- /ru/home/
```

Результат — `visual-diff/*-diff.png` (красным — отличающиеся пиксели, пурпурным — разница в высоте)
и `visual-diff/report.json`.

### Переменные окружения
- `UPLOADS_DIR` — картинки и документы старого сайта (по умолчанию `uploads`)
- `LEGACY_ORIGIN` — адрес WordPress за сайтом (по умолчанию `none` — его нет); скрипты выгрузки и сверки берут `http://localhost:8080`
- `NEXT_PUBLIC_SITE_URL` — публичный адрес сайта для canonical/OG (по умолчанию `https://slc.kg`)
- `DATABASE_URL`, `PAYLOAD_SECRET` — админка и формы заявок (см. ниже); локально в `frontend/.env.local`
- `CMS_CONTENT_DIR` — куда админка публикует (по умолчанию `cms-content`; пустое значение выключает публикацию)
- `CMS_MEDIA_DIR`, `CMS_PRIVATE_DIR` — изображения медиатеки и документы заявок (`cms-media`, `cms-private/applications`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `APPLICATIONS_EMAIL` — письма о заявках
- `RECAPTCHA_SECRET` — проверка reCAPTCHA в формах (без него действует только ограничение частоты: 5 заявок за 10 минут с адреса)

## Админка (Payload CMS)

Админка — http://localhost:3000/admin (интерфейс на русском), её API — `/cms-api`. База — PostgreSQL
(сервис `cms-db` в `../docker-compose.local.yml`, пароль `SLC_CMS_DB_PASSWORD` в `../.env`).

```powershell
docker compose -f ../docker-compose.local.yml up -d cms-db
# frontend/.env.local:
#   DATABASE_URL=postgres://slc_cms:<SLC_CMS_DB_PASSWORD>@127.0.0.1:5433/slc_cms
#   PAYLOAD_SECRET=<длинная случайная строка>
npm run payload -- migrate         # создать таблицы (и после каждого обновления кода)
npm run cms:import                 # новости, проекты, страницы, поставщики, меню → админка; можно повторять
npm run dev            # при первом входе /admin предлагает создать пользователя — он станет администратором
```

| Что | Где |
|---|---|
| Конфигурация | `src/payload.config.ts` |
| Разделы | `src/cms/collections/` — заявки и их документы, новости и проекты (`News.ts`), страницы, поставщики, меню и контакты, медиатека, документы, пользователи |
| Роли и права | `src/cms/access.ts`: администратор, редактор (публикует), автор (только черновики), оператор заявок |
| Маршруты админки | `src/app/(payload)/` — отдельный корневой layout |
| Новости ↔ файлы сайта | `src/cms/newsMapping.ts`, `scripts/cms/news.ts` |
| Шапка страницы новости (заголовок, SEO, JSON-LD, языки) | `src/cms/postHead.ts` |
| Архивы новых месяцев и новые страницы лент | `src/cms/newsLists.ts` |
| Изображения → файлы сайта | `src/cms/mediaMapping.ts`, `scripts/cms/exportMedia.ts` |
| Визуальный редактор → HTML | `src/cms/richText.ts` |
| Публикация на сайт | `src/cms/publish.ts`, `src/cms/publishHooks.ts` |
| Миграции базы | `src/migrations/` |

**Главная админки** (`src/cms/components/Dashboard.tsx`): новые заявки, черновики, последние изменения и посещаемость за 30 дней;
каждый видит только то, к чему у его роли есть доступ. Цвета и меню — в `src/app/(payload)/custom.css`.

**Аналитика сайта** — `/admin/analytics` (`src/cms/components/AnalyticsView.tsx`, `src/cms/analytics/`). Сайт считает посещения сам:
`VisitTracker` на каждой странице отправляет адрес на `/api/visit/` (`src/lib/visits.ts`), строка попадает в таблицу `visits`.
Без cookie и сторонних сервисов; IP-адрес и поисковые слова не сохраняются, посетитель — хеш, который меняется каждый день, поэтому
за период показана сумма посетителей по дням. Не считаются роботы и сотрудники, вошедшие в админку. Документы на чужих сайтах
не считаются. Записи старше 800 дней удаляются. Прокси-сервер должен передавать `X-Forwarded-For`, иначе посетители с одинаковым
браузером сливаются в одного.

**Публикация — без пересборки.** Сохранение опубликованной записи проверяется сразу (если сайт не сможет её показать, админка
откажет с объяснением), затем в `cms-content/releases/<время>/` пишется новый выпуск контента, `current.json` переключает сайт на него,
и страницы собираются заново при следующем открытии. Хранятся три последних выпуска. До импорта новостей (или проектов) сайт показывает
выгруженные записи плюс новые из админки; после импорта состав записей определяет только админка.

```powershell
npm run cms:import                # всё содержимое сайта → админка; уже существующие записи не трогает (--force перезаписывает)
npm run cms:media                 # картинки и документы из WordPress → «Медиатека» и «Документы»; можно повторять
npm run cms:news -- publish       # опубликовать всё из админки вручную (например, после импорта)
npm run cms:news -- export        # новости из админки → src/content/posts (чтобы сохранить их в git)
```

`newsMapping.test.ts` проверяет, что каждая из 104 новостей проходит путь «файл → админка → файл» без единого
изменённого байта (с учётом того, что PostgreSQL `jsonb` переставляет ключи: поэтому `head` хранится текстом).

**Новая новость.** Обязательны заголовок, язык, дата и текст. Адрес, если его не указать, составляется из даты и
заголовка латиницей. Без рубрики новость попадает в основную («Новости»). Версии на разных языках связывает одинаковая
«Группа переводов». После публикации новость появляется на своей странице, в лентах, архиве месяца (для нового месяца он
создаётся), на главной, в «Назад/Вперёд», в поиске, RSS и карте сайта. Номер у неё — 1 000 000 + id в админке.
- Тексты страниц (`HtmlField.tsx`, `htmlEditing.ts`) правятся визуально прямо в разметке темы: классы и контейнеры остаются,
  лишнее от браузера и Word убирается, удалить блок вёрстки нельзя. Сервер проверяет то же самое (`pagesMapping.ts`).
- Заголовок и фото шапки страниц меняются в готовой разметке WordPress (`pageHead.ts`); пустое поле фото — собственное фото страницы.
  Картинки для выбора, фото шапки и адрес на сайте форма берёт из `/cms-api/page-form` (только для сотрудников).
- Шапка страницы вычисляется из полей (`postHead.ts`); `postHead.test.ts` сверяет её с WordPress на всех 104 новостях.
  У перенесённой новости остаётся шапка из WordPress, пока не изменились заголовок, дата, обложка, рубрика, адрес или
  переводы; после такой правки она собирается заново.
- Изображения загружаются в «Медиатеку» (jpg, png, webp, gif, avif). Оригиналы лежат в `cms-media/` (или `CMS_MEDIA_DIR`) —
  **в git их нет, нужна своя резервная копия**. Сайт отдаёт их оттуда сразу после загрузки (`src/app/bb-media`).
- PDF, Word (.docx) и Excel (.xlsx) для посетителей загружаются в «Документы» (`Documents.ts`, папка `cms-media/documents/`). Форма
  показывает адрес `/wp-content/uploads/cms/documents/…` — его вставляют ссылкой; файл открыт всем, у кого есть адрес.
- Файлы WordPress перенёс `scripts/cms/media.ts`: одинаковые взяты один раз, номера и имена из WordPress — в поле `wordpress`. Нужны
  папка uploads старого сайта (`--uploads`) и его база. Снимки HEIC — только с готовыми JPEG-копиями (`--converted`, `<id>.jpg`).
  Страницы и старые новости по-прежнему берут картинки из `uploads/`.
- Карта на главной: раздел «Показатели на карте» (`MapFigures.ts`, запись на населённый пункт) и «Дата отчёта карты»; публикуются в
  `kmap.json` (`mapMapping.ts`). Области и районы заданы в `mapRegions.ts`: карта ищет их по кыргызским названиям.
- Текст пишется в визуальном редакторе, картинки вставляются из медиатеки. Режима HTML нет: тексты
  WordPress переведены в редактор (`htmlToRichText.ts`, `npm run cms:news -- editor`), исходный HTML остаётся в скрытом поле `content`.
- Через «+» в текст вставляются картинка и таблица, кнопкой блоков рядом — галерея, документы, график, крупные цифры, кнопка, видео YouTube и «Читайте также»;
  стили текста — «Лид», «Крупная цифра», «Врезка», «Примечание» (`articleBlocks.ts`; на сайте их рисуют
  `components/site/PostBlocks.tsx` и `ArticleStyles.tsx`). Предпросмотр сохранённого черновика — `/bb-preview/…`, только для вошедших в админку.
- **Страницы**: правятся только тексты, ссылки и SEO; блоки и их порядок изменить нельзя, поэтому вёрстка не ломается.
- **Заявки**: видят администратор и оператор. Документы хранятся вне `public/` и отдаются только им.
- Тесты сравнивают со снимками только записи из WordPress. Если править перенесённую новость, её сверка со снимком
  перестанет сходиться — это ожидаемо.

Особенности:
- Импорты в `payload.config.ts` и `src/cms/` — с расширением `.ts`: CLI Payload запускается без tsx
  (`npm run payload -- <команда>`, флаг `--disable-transpile`), потому что tsx на кириллическом пути проекта
  загружает модули дважды (`undici`: `Illegal constructor`). По той же причине выключена автогенерация типов:
  после изменения коллекций — `npm run payload -- generate:types` и `npm run payload -- generate:importmap`.
- Схема базы меняется только миграциями: после правки коллекций — `npm run cms:migration -- <имя>`, затем
  `npm run payload -- migrate`. На боевом сервере новые миграции применяются сами при первом обращении к админке.

Ещё не сделано: двухфакторный вход; связь обложек перенесённых записей с медиатекой (там пока id вложения WordPress).
