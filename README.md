# Pix QR

Fork do [gerador QR Code Pix](https://github.com/puppe1990/qr-code-pix-generator). Cria uma conta, guarda as chaves Pix e na cobrança escolhe a chave, informa o valor e gera o QR com copia e cola.

## Rodar

```bash
npm install
npm start
```

Abre [http://127.0.0.1:4174](http://127.0.0.1:4174). Banco em `data/app.db` (`DATABASE_PATH` para outro arquivo).

No ar: [https://pix-qr.apps.gestaobem.com](https://pix-qr.apps.gestaobem.com). Restage `cleat__deploy app=pix-qr ref=main`.

## Testes

```bash
npm test
```

## Uso

1. Crie uma conta (email + senha de pelo menos 8 caracteres).
2. Guarde chaves com apelido, tipo e valor (CPF, CNPJ, e-mail, telefone ou aleatória).
3. Em **Cobrar com Pix**, escolha a chave salva e gere o QR.

## Estrutura

- `server.js`: Express, sessão em cookie
- `lib/store.js`: usuários, sessões e chaves no SQLite
- `lib/html.js`: home e dashboard
- `lib/pix-key.js` / `lib/pix-payload.js`: chave e EMV
- `lib/receipt-export.js` / `lib/export-gradient.js` / `lib/save-png.js`: PNG do recibo (Web Share na PWA)
- `assets/app.css` + `tokens.css` + `charge-ticket.css`: visual de recibo, fontes em `/fonts`
- `script.js`: DOM da cobrança (carrega os `lib/*.js` no dashboard)
