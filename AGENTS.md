# Pix QR

Fork multi-tenant de `financeiro/qr-code-pix-generator`. Cada casa tem um slug (`/t/:slug`) e chaves Pix pré-salvas no SQLite.

Não edite o gerador original em `financeiro/qr-code-pix-generator`.

## Stack

- Node 20+, Express 5, `@libsql/client` (SQLite em arquivo)
- Front: HTML do servidor + `script.js` (payload EMV Pix) + Tailwind CDN
- Testes: `npm test` (`node --test` + `@faker-js/faker`)

## Rodar

```bash
npm test
npm start
```

Abre `http://127.0.0.1:4174`. `PORT` e `DATABASE_PATH` (default `data/app.db`). Não use a porta 8765.

## Rotas

- `GET /` cria casa
- `POST /tenants` → `302 /t/:slug`
- `GET /t/:slug` lista chaves e gera QR
- `POST /t/:slug/keys` guarda chave (apelido, tipo, chave)
- `POST /t/:slug/keys/:id/delete`

Chaves de um tenant não vazam para outro. Sem login: o link da casa é o recorte.

## Deploy

Runtime Node no Cleat. Host previsto `pix-qr.apps.gestaobem.com`. Ainda não publicado até pedido. Restage futuro `cleat__deploy app=pix-qr ref=main`.
