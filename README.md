# Pix QR

Fork multi-tenant do [gerador QR Code Pix](https://github.com/puppe1990/qr-code-pix-generator). Cada casa ganha um link. As chaves Pix ficam pré-salvas. Na cobrança, escolhe a chave, informa o valor e gera o QR com copia e cola.

## Rodar

```bash
npm install
npm start
```

Abre [http://127.0.0.1:4174](http://127.0.0.1:4174). Banco em `data/app.db` (`DATABASE_PATH` para outro arquivo).

## Testes

```bash
npm test
```

## Uso

1. Crie uma casa (nome vira o slug, `Loja da Edna` → `/t/loja-da-edna`).
2. Guarde chaves com apelido, tipo e valor (CPF, CNPJ, e-mail, telefone ou aleatória).
3. Em **Cobrar com Pix**, escolha a chave salva e gere o QR.

## Estrutura

- `server.js`: Express, rotas da casa
- `lib/store.js`: tenants e chaves no SQLite
- `lib/html.js`: home e página da casa
- `script.js`: payload Pix, modal, PWA e preenchimento da chave salva
