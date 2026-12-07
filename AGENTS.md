# Pix QR

Fork de `financeiro/qr-code-pix-generator` com conta (signup/signin) e chaves Pix pré-salvas por usuário.

Não edite o gerador original em `financeiro/qr-code-pix-generator`.

## Stack

- Node 20+, Express 5, `@libsql/client` (SQLite em arquivo)
- Senha com `crypto.scrypt` (stdlib)
- Front: HTML do servidor + `script.js` (payload EMV Pix) + `assets/app.css` (fontes locais, sem Tailwind)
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

## Deploy

Runtime Node no Cleat. Host `https://pix-qr.apps.gestaobem.com` (id 337, porta 4324, unit `node-pix-qr`, server `gestaobem-cx43`, addon litestream). `DATABASE_PATH=/opt/pix-qr/data/app.db`. Restage `cleat__deploy app=pix-qr ref=main`. noindex. Não edite o gerador original.
