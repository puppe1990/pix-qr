# Pix QR

Fork de `financeiro/qr-code-pix-generator` com conta (signup/signin) e chaves Pix pré-salvas por usuário.

Não edite o gerador original em `financeiro/qr-code-pix-generator`.

## Stack

- Node 20+, Express 5, `@libsql/client` (SQLite em arquivo)
- Senha com `crypto.scrypt` (stdlib)
- Front: HTML do servidor + `script.js` (página de cobrança) + `lib/*.js` no browser via `<script>` + `assets/app.css` (`@import` de `tokens.css` e `charge-ticket.css`). Fontes locais, sem Tailwind, sem Google Fonts.
- Testes: `npm test` (`node --test` + `@faker-js/faker`)

## Rodar

```bash
npm test
npm start
```

Abre `http://127.0.0.1:4174`. `PORT` e `DATABASE_PATH` (default `data/app.db`). Não use a porta 8765.

## Rotas

- `GET /` convidado: criar conta / entrar; logado: chaves + cobrança
- `POST /cadastro` → cookie `pix_qr` + `302 /`
- `POST /entrar` → cookie + `302 /`
- `POST /sair` apaga a sessão
- `POST /keys` guarda chave (apelido, tipo, chave)
- `POST /keys/:id/delete`

Chaves de um usuário não vazam para outro. Sem login não há dashboard.

## Estrutura

- `server.js` — Express, cookie `pix_qr`
- `lib/store.js` — usuários, sessões, chaves SQLite
- `lib/password.js` — scrypt
- `lib/html.js` — home, dashboard, `CHARGE_PAGE_SCRIPTS`
- `lib/pix-key.js` — normaliza/valida chave e formulário
- `lib/pix-payload.js` — EMV BR Code
- `lib/export-gradient.js` — presets do fundo do PNG
- `lib/receipt-export.js` — plano e canvas do recibo
- `lib/save-png.js` — `blobFromPngDataUrl` + `savePngFile` (Web Share na PWA; `a.download` de data: não grava no standalone)
- `lib/pwa.js` — `registerServiceWorker`
- `script.js` — DOM da cobrança (usa globais dos `lib/*.js`)
- `assets/tokens.css` — fontes, paleta, reset
- `assets/app.css` — layout do recibo no balcão
- `assets/charge-ticket.css` — modal do QR e PNG
- `tests/*.test.js` — espelha o módulo (`pix-key.test.js` ↔ `lib/pix-key.js`)

Os `lib/pix-*.js` rodam numa IIFE (classic `<script>` não pode redeclarar `const`/`function` no mesmo realm), exportam CommonJS no Node e copiam a API para `globalThis`. Ordem: `CHARGE_PAGE_SCRIPTS` em `lib/html.js`.

## Deploy

Runtime Node no Cleat. Host `https://pix-qr.apps.gestaobem.com` (id 337, porta 4324, unit `node-pix-qr`, server `gestaobem-cx43`, addon litestream). `DATABASE_PATH=/opt/pix-qr/data/app.db`. Restage `cleat__deploy app=pix-qr ref=main`. noindex. Não edite o gerador original.

## Code style

- Functions: 4-20 lines. Split if longer.
- Files: under 500 lines. Split by responsibility.
- One thing per function, one responsibility per module (SRP).
- Names: specific and unique. Avoid `data`, `handler`, `Manager`.
  Prefer names that return <5 grep hits in the codebase.
- Types: explicit. No `any`, no untyped public functions when the language supports types.
- No code duplication. Extract shared logic into a function/module.
- Early returns over nested ifs. Max 2 levels of indentation for control flow.
- Exception messages must include the offending value and expected shape.

## Comments

- Keep intent/provenance comments. Don't strip them on refactor.
- Write WHY, not WHAT. Skip `// increment counter` above `i++`.
- Docstrings on public functions: intent + one usage example.
- Reference issue numbers / commit SHAs when a line exists because
  of a specific bug or upstream constraint.

## Tests

- Tests run with a single command: `npm test`.
- Every new function gets a test. Bug fixes get a regression test.
- Mock external I/O (API, DB, filesystem) with named fake classes,
  not inline stubs. Canvas export uses `recordingCanvas` in `tests/receipt-export.test.js`.
- Tests must be F.I.R.S.T: fast, independent, repeatable,
  self-validating, timely.
- Require the module under test (`../lib/pix-key`), not `script.js`.

## Dependencies

- Inject the store into `createApp({ store })`.
- Pix payload and receipt export are project-owned; do not add a Pix SDK.
- Config lives in env: `PORT`, `DATABASE_PATH`. `SITE_URL` and `THEME_COLOR` in `lib/html.js`.

## Structure

- Follow the existing Express + `lib/` + `tests/` layout.
- Prefer small focused modules over god files.
- Predictable paths: `lib/pix-key.js` ↔ `tests/pix-key.test.js`.

## Formatting

- No extra formatter. Match surrounding files (2-space indent, CommonJS). Don't discuss style beyond that.

## Logging

- Startup is one plain line: `pix-qr on http://127.0.0.1:${port}`.
- Do not log cookies, passwords, or Pix keys.

## Defensive programming

- Timeouts: none beyond Express defaults; SQLite is local.
- `PORT` 8765 is reserved for the switcher — throw if set.
- Session cookie: httpOnly, SameSite=Lax, 30 days.
- Service worker: network-only for `request.mode === 'navigate'`; skip non-`http` URLs (blob/data); bump `CACHE` in `sw.js` when changing JS/CSS.
- PNG save: `savePngFile` uses Web Share with a File on iOS/Android/standalone PWA; blob object URL + `download` on desktop. Never set `a.href` to a `data:` URL.
