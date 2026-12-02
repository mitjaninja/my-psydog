# my-psydog

Telegram Mini App «Пушок»: клиент психолога выполняет короткие практики между сессиями, заботясь о персонаже Пушке (метафора внутреннего ребёнка из схема-терапии). Психолог назначает практики и видит сводку перед сессией.

- Технический спек (порядок сборки по шагам): [SPEC.md](SPEC.md)
- PRD: https://claude.ai/artifact/DUSmK8seJ3ZQ8Z49fpvw9f
- Дизайн (канвас Claude Design): https://claude.ai/artifact/8jbzMf68cf81Awz1JM64sS

## Локальный запуск

Нужны Node 20+, pnpm 10, Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up                  # Postgres 16 из docker-compose.dev.yml
pnpm prisma migrate dev     # применить миграции
pnpm db:seed                # 16 практик (повторный запуск безопасен — upsert)
pnpm dev                    # web — http://localhost:5173, api — http://localhost:3000
```

Без Docker подойдёт любой локальный Postgres 16 с пользователем и базой `app`/`app`, как в `DATABASE_URL`.

Prisma-команды запускаются из корня через `pnpm prisma <команда>` и читают корневой `.env`. Тексты практик — в `apps/api/prisma/seed.ts`, черновые, ждут проверки схема-терапевтом.

Vite проксирует `/api` на api, проверка: `curl http://localhost:5173/api/health` → `{"ok":true}`.

## Переменные окружения

| Переменная             | Где     | Назначение                                                                                                                                      |
| ---------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOT_TOKEN`            | api     | Токен бота от @BotFather. Подпись initData, бот, уведомления. В production обязателен                                                           |
| `BOT_USERNAME`         | api     | Username бота без `@` — для ссылок `t.me/<bot>/app?startapp=inv_…`                                                                              |
| `WEBAPP_URL`           | api     | HTTPS-адрес Mini App: кнопка меню и кнопки `web_app` в сообщениях бота                                                                          |
| `DATABASE_URL`         | api     | Postgres. В docker-compose собирается из `POSTGRES_PASSWORD`                                                                                    |
| `NOTES_ENCRYPTION_KEY` | api     | 32 байта в base64 (`openssl rand -base64 32`) для AES-256-GCM заметок. В production обязателен; в dev без него используется встроенный dev-ключ |
| `NODE_ENV`             | api     | `development` разрешает `X-Dev-Tg-Id`; в production — `production`                                                                              |
| `ADMIN_TG_IDS`         | —       | Зарезервировано, в MVP не используется (админки нет, практики правятся через сид)                                                               |
| `DOMAIN`               | compose | Домен для Caddy и сертификата                                                                                                                   |
| `POSTGRES_PASSWORD`    | compose | Пароль БД в контейнере                                                                                                                          |
| `PORT`                 | api     | Порт api, по умолчанию 3000                                                                                                                     |

Без `BOT_TOKEN` в dev бот выключен, а уведомления пишутся в лог api строкой `[notify <tgId>] …`.

## Авторизация

Каждый запрос web → api несёт `Authorization: tma <initDataRaw>`; api проверяет подпись по `BOT_TOKEN` и срок (24 ч), затем создаёт или находит пользователя по Telegram ID.

Для разработки в обычном браузере (только `NODE_ENV=development`): открой `http://localhost:5173/?devTgId=42` — web пошлёт `X-Dev-Tg-Id: 42` вместо initData. Без `?devTgId` используется последний введённый ID или `1`. В production этот заголовок не принимается, а api без `BOT_TOKEN` не стартует.

## Тесты

`pnpm test` — юнит- и интеграционные тесты api на `node:test`. Интеграционные ходят в отдельную базу `app_test` из `.env.test` (миграции применяются автоматически, таблицы чистятся перед каждым тестом). Пользователю `app` нужно право `CREATEDB`, либо создай базу `app_test` заранее.

## Бот в @BotFather

Рекомендуемый username: `@pushok_care_bot` (свободен ли — скажет BotFather). Имя, описание и короткое описание api выставляет само при старте из `BOT_PROFILE` в `apps/api/src/bot/bot.ts`, вручную их вводить не нужно. Для `/newapp` BotFather спросит:

- **Title:** Пушок
- **Description:** Практики заботы о себе между встречами с психологом.
- **Photo:** картинка 640×360
- **Web App URL:** `WEBAPP_URL`
- **Short name:** `app` — обязательно, на нём держатся ссылки-приглашения `t.me/<бот>/app?startapp=inv_…`

## Деплой

Один VPS в РФ с Docker. Сервисы в `docker-compose.yml`: `postgres` (данные в volume `pgdata`), `api` (API + бот + крон напоминаний; при старте `prisma migrate deploy`), `caddy` (статика Mini App, `/api/*` → api:3000, авто-HTTPS), `backup` (ежедневный `pg_dump`).

**Сервер:** Ubuntu 22.04 или 24.04, от 2 vCPU / 2 ГБ RAM / 30 ГБ диска (Timeweb Cloud, Selectel, Yandex Cloud).

1. Купи домен и направь A-запись на IP сервера.
2. Зайди на сервер и выполни:
   ```bash
   git clone https://github.com/mitjaninja/my-psydog && cd my-psydog
   sudo bash deploy/install.sh
   ```
   Скрипт ставит Docker из репозитория Ubuntu, прописывает зеркало Docker Hub (`mirror.gcr.io`, своё — через `DOCKER_MIRROR=…`), включает swap при RAM < 3 ГБ и файрвол (22, 80, 443), проверяет доступность Telegram и Let's Encrypt. Затем спрашивает домен, username и токен бота, сам генерирует `POSTGRES_PASSWORD` и `NOTES_ENCRYPTION_KEY` и запускает `docker compose up -d --build`.
3. **Сохрани копию `NOTES_ENCRYPTION_KEY` из `.env`** в надёжном месте: без него старые заметки не расшифровать.
4. В @BotFather: `/myapps` → бот → Edit Web App URL → `https://<домен>`. Имя, описания и кнопку меню бота api ставит само при старте.

Репозиторий приватный — для `git clone` на сервере нужен доступ: Deploy key (GitHub → Settings → Deploy keys, только чтение) или personal access token.

Обновление: `git pull && docker compose up -d --build`. Логи: `docker compose logs -f api`.

**Если Telegram с сервера недоступен** (`install.sh` пишет «api.telegram.org недоступен»): приложение работает, а бот, напоминания и рассылки — нет. Нужен прокси за рубежом только для запросов бота; база и данные остаются в РФ.

1. Возьми самый дешёвый VPS за рубежом (Ubuntu, 1 vCPU / 512 МБ хватит). Скопируй на него скрипт со своего компьютера (из клона репозитория) и запусти:
   ```bash
   scp deploy/telegram-proxy.sh root@<IP зарубежного VPS>:
   ssh root@<IP зарубежного VPS> 'sudo bash telegram-proxy.sh <IP основного сервера>'
   ```
   Скрипт поднимает SOCKS5-прокси с паролем (пускает только основной сервер и только к `api.telegram.org`) и печатает строку `TELEGRAM_PROXY=…`.
2. На основном сервере добавь эту строку в `.env` и выполни `docker compose up -d`. В логах api должно появиться `bot @… started`.

**Бесплатный вариант — Cloudflare Worker** (без своего VPS; Cloudflare из РФ местами замедляют, поэтому надёжность ниже):

1. Зарегистрируйся на cloudflare.com → **Workers & Pages** → **Create** → **Worker** → имя, например `pushok-tg` → **Deploy**.
2. **Edit code** → замени весь код содержимым `deploy/cloudflare-worker.js` → **Deploy**.
3. **Settings** → **Variables and Secrets** → добавь `BOT_ID` = число до двоеточия в токене бота (только число, не весь токен).
4. На сервере в `.env`: `TELEGRAM_API_ROOT=https://pushok-tg.<твой-поддомен>.workers.dev`, затем `docker compose up -d`. В логах api должно появиться `bot @… started`.

**Важно про уведомления психологу:** Telegram не даёт боту писать первым. Психолог должен один раз открыть чат с ботом и нажать «Старт», иначе кризисное уведомление не дойдёт (событие всё равно записывается).

### Бэкап

Сервис `backup` раз в сутки кладёт `app-YYYY-MM-DD.dump` в volume `backups` и удаляет файлы старше 14 дней. Забрать копию на свою машину:

```bash
docker compose cp backup:/backups ./backups
```

Восстановление в пустую базу:

```bash
docker compose cp ./backups/app-2026-01-01.dump postgres:/tmp/restore.dump
docker compose exec postgres pg_restore -U app -d app --clean --if-exists /tmp/restore.dump
```

Volume с бэкапами живёт на том же сервере — периодически копируй дампы во внешнее хранилище.

## Структура

```
apps/web         Mini App (React 18 + Vite + Tailwind v4 + shadcn/ui)
apps/api         Fastify + Prisma + grammY + node-cron
packages/shared  общие типы и схемы
```

## UI

Интерфейс собран на [shadcn/ui](https://ui.shadcn.com) (стиль radix-nova, иконки lucide). Компоненты лежат в `apps/web/src/components/ui` и принадлежат проекту — их можно править. Новый компонент: `cd apps/web && pnpm dlx shadcn@latest add <name>`.

Токены shadcn (`--background`, `--primary`, `--card`, `--muted-foreground`…) в `apps/web/src/index.css` берутся из темы Telegram (`--tg-theme-*`), поэтому светлая и тёмная тема Telegram работают без отдельной палитры. Класс `.dark` ставится по теме Telegram для `dark:`-вариантов внутри компонентов. Красного в палитре нет: `--destructive` нейтральный.

## Скрипты

`pnpm dev` · `pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm format`

Если после правки `packages/shared` web в dev ругается на отсутствующий экспорт — перезапусти `pnpm dev` (Vite кэширует модуль пакета).

## Отчёт и день запуска (шаги 15, 19, 24)

Команды для команды продукта; Telegram ID не печатают, только счётчики и коды лидов.

- `pnpm --filter @psydog/api report` — отчёт за 7 дней: старты по меткам, ветки, клиенты без психолога, опрос (доля «часто» про вину), психологи от клиентов и коллег.
- `pnpm --filter @psydog/api report quotes` — анонимные цитаты из опроса, только с согласием.
- `pnpm --filter @psydog/api launch psy` — ответы анкет психологов (необязательная анкета в боте).
- `pnpm --filter @psydog/api launch plan` — сколько человек в какой дорожке дня запуска.
- `pnpm --filter @psydog/api launch send` — рассылка дня запуска: каждому своё сообщение, один раз, порциями. Повторный запуск дошлёт только тем, кому ещё не ушло.
- `pnpm --filter @psydog/api launch delay "25 ноября"` — если запуск сдвигается: одно честное сообщение с новой датой.

- `docker compose exec api pnpm exec tsx src/reset-user-cli.ts <Telegram ID>` — сбросить человека, чтобы он прошёл всё с начала: удаляет профиль (психолога или клиента) и след в боте; клиенты психолога остаются с Пушком без психолога.

На сервере переменные уже в контейнере, поэтому без dotenv: `docker compose exec api pnpm exec tsx src/launch-cli.ts plan` (так же `src/report-cli.ts`).

## Проверка перед пилотом (шаг 12)

- [x] UI-тексты и тексты бота без «должен», «пропустил», «не забудь»; нет красных цветов, стриков и очков.
- [x] Светлая и тёмная тема Telegram (цвета `--tg-theme-*`) — проверено на всех экранах клиента и психолога.
- [x] Ширина 360 px — без горизонтального скролла на всех экранах.
- [x] Психолог A не видит клиентов психолога B — тест `apps/api/test/psychologist.test.ts`.
- [x] Заметки в БД зашифрованы (AES-256-GCM, префикс `v1:`) — тесты и проверка БД.
- [x] Удаление данных клиентом удаляет чек-ины, практики, заметки, согласия, назначения и профиль — тест `client.test.ts`.
- [x] Кризисный экран открывается в одно нажатие с главного экрана.
- [ ] **Номера на кризисном экране проверены человеком** — `apps/web/src/config/crisis.ts`, помечены `TODO`.
- [ ] Тексты практик, потребностей, фраз и списка кризисных слов проверены схема-терапевтом (`TODO` в коде).
- [ ] Прогон в настоящем Telegram на телефоне по боевому домену (шаг 11): нужен бот, VPS и домен.
- [ ] Юридическая проверка и уведомление Роскомнадзора (152-ФЗ, данные о здоровье) — из PRD.
