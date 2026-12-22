# Развёртывание: Next.js перед WordPress

Next.js сам отдаёт переписанные страницы, записи, ленты новостей и проекты. Остальное он проксирует в WordPress:
формы заявок, поиск, архивы по годам, RSS, карту сайта Yoast, медиафайлы `/wp-content/uploads` и админку.
Посетитель видит один сайт на одном домене.

```
посетитель ──► nginx (TLS) ──► Next.js :3000 ──┬─► готовые страницы (собраны заранее)
                                                └─► всё остальное ──► WordPress (внутренний адрес)
```

## До запуска (обязательно)

1. **Очистить боевой WordPress.** Сайт взломан: найден бэкдор в одном из плагинов (подробности — у администратора). Нужно:
   - удалить плагин;
   - проверить остальные плагины и `uploads` на `.php`;
   - сменить все пароли (WordPress, база, FTP/SSH, хостинг) и ключи `wp-config.php`;
   - обновить ядро и плагины.

   Next.js закрывает доступ к `.php` в `wp-content` (`src/proxy.ts`), но заражённый WordPress остаётся опасен сам по себе.
2. **Выгрузить контент с боевой базы**, а не с локальной копии. Скрипты нужен локальный WordPress с боевым дампом базы
   и `uploads`:
   ```
   node scripts/legacy/export-bb-pages.mjs
   node scripts/legacy/export-posts.mjs
   node scripts/legacy/export-posts.mjs portfolio
   node scripts/legacy/export-lists.mjs
   node scripts/legacy/extract-projects.mjs
   node scripts/legacy/extract-suppliers.mjs
   node scripts/legacy/export-404.mjs
   node scripts/legacy/export-kmap.mjs
   node scripts/legacy/export-sitemaps.mjs
   node scripts/legacy/export-feeds.mjs      # ~15 минут: обходит все страницы
   npm test        # все страницы сверяются со снимками WordPress
   ```
3. В WordPress `home`/`siteurl` должны указывать на публичный домен (`https://slc.kg`). Иначе редиректы WordPress
   поведут посетителя на внутренний адрес.

## Сборка и запуск

Адрес WordPress «вшивается» в сборку (правила прокси Next.js), поэтому его передают при сборке:

```
docker build -t slc-frontend --build-arg LEGACY_ORIGIN=http://wordpress:80 .
docker run -d --name slc-frontend -p 3000:3000 slc-frontend
```

| Переменная | Где | Значение |
|---|---|---|
| `LEGACY_ORIGIN` | сборка | внутренний адрес WordPress, например `http://wordpress:80` |
| `NEXT_PUBLIC_SITE_URL` | сборка | публичный адрес для canonical/OG и ссылок «Поделиться» (по умолчанию `https://slc.kg`) |
| `DATABASE_URL` | запуск | PostgreSQL админки, `postgres://user:pass@host:5432/db` (при сборке не нужен) |
| `PAYLOAD_SECRET` | запуск | длинная случайная строка для подписи сессий админки (при сборке не нужен) |

Админка (`/admin`) в бою пока не включается: для боевой базы не настроены миграции. Когда включим — сразу
после первого запуска зайти на `/admin` и создать администратора: до этого форма первого пользователя
открыта всем. Доступ к `/admin` и `/cms-api` снаружи закрыть так же, как к `/wp-admin` (по IP или VPN).

Образ весит около 830 МБ, из них ~430 МБ — заранее собранные страницы (273 шт., в каждой, как и в WordPress,
встроенные стили темы). Посетителю они уходят сжатыми. Проверено: образ собирается, контейнер отдаёт страницы,
записи, ленты и калькулятор, остальное проксирует в WordPress, `/wp-content/plugins/*.php` → 404.

Перед контейнером нужен nginx (или другой обратный прокси) с TLS, который передаёт `Host`, `X-Forwarded-Proto` и
**обязательно** адрес посетителя:

```
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Forwarded-For $remote_addr;
```

Без `X-Forwarded-For` WordPress видит всех посетителей с адреса прокси. Плагин All-In-One Security тогда может заблокировать
вход сразу всем, а если этот адрес `127.0.0.1` — ещё и на каждом запросе ищет внешний IP через сторонние сайты: без доступа к
ним страница отвечает дольше 30 секунд, и Next.js отдаёт 500. WordPress тоже должен доверять этому заголовку от Next.js
(в образе `wordpress:*-apache` модуль `remoteip` уже настроен). Проверка: в журнале WordPress видны настоящие адреса посетителей.
Прямой доступ к WordPress снаружи лучше закрыть: кроме `/wp-admin` и `/wp-login.php` для редакторов,
а их — по IP или VPN.

## Проверка после запуска

- Открываются главные `/`, `/ru/home/`, `/en/home-english/`, внутренние страницы, новость, лента `/ru/blog/`, проект.
- Отдаёт WordPress, но через этот домен: `/ru/submit-a-request/` (форма), `/?s=лизинг` (поиск),
  `/wp-content/uploads/...` (картинки).
- `/wp-content/plugins/любой.php` → 404.
- Калькулятор `/ru/cost-calculator/`: результаты считаются, «Скачать график» отдаёт файл `.xls`.

## Без WordPress (на будущее, пока не для боевого сайта)

```
docker build -t slc-frontend --build-arg LEGACY_ORIGIN=none .
docker run -d -p 3000:3000 -e UPLOADS_DIR=/uploads -v /srv/slc/uploads:/uploads:ro slc-frontend
```

- Неизвестные адреса получают страницу 404 темы. Карта на главных работает на выгруженных данных.
- В `/srv/slc/uploads` копировать **только медиа** (картинки, PDF, документы), не всю папку: в uploads
  взломанного сайта лежат `.php`-файлы. Next.js их не отдаёт, но хранить их незачем.
- Карта сайта (`/sitemap_index.xml`) и `robots.txt` — выгруженные из Yoast, только с адресами, которые отдаёт Next.js.
- RSS-ленты (`/ru/feed/`, ленты рубрик, меток и записей) — выгруженные из WordPress.
- Ещё не работает без WordPress: формы заявок, поиск, админка.

## Обновление контента

Страницы пока правят в WordPress. Новости уже можно вести в админке (`npm run cms:news -- export`
вместо экспорта из WordPress, см. README), но в бою она ещё не включена. Затем:
1. повторяют экспорт (п. 2 выше);
2. прогоняют тесты;
3. пересобирают образ.

Всё, что ещё не переписано, WordPress отдаёт сразу, без пересборки.
