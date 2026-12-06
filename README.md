# QR Code Pix Generator

Gerador simples de QR Code Pix com formulario reduzido, selecao explicita do tipo de chave, `identificador` opcional e resultado em modal com `Pix Copia e Cola`.

![Preview do app](./assets/preview.png)

## O que faz

- suporta chaves `CPF`, `CNPJ`, `E-mail`, `Telefone` e `Aleatoria`
- valida a chave antes de gerar o payload
- usa um payload mais enxuto com valores internos para os campos minimos de recebedor
- mostra o QR Code em uma modal
- permite copiar o codigo Pix gerado
- card Open Graph `og.png` (1200×630) e PWA instalavel (`manifest.webmanifest`, icones e `sw.js`)

## Como rodar

Como o projeto e estatico, basta servir a pasta:

```bash
python3 -m http.server 4173
```

Depois abra:

```text
http://127.0.0.1:4173
```

## Testes

```bash
npm test
```

## Assets

```bash
bash scripts/render-icons.sh
bash scripts/render-og.sh
```

## Estrutura

- `index.html`: interface, meta OG e PWA
- `og.html` / `og.png`: card 1200×630
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`: PWA
- `script.js`: payload Pix, validacao, UI e registro do service worker
- `tests/pix.test.js`: testes da logica principal
- `tests/chrome.test.js`: testes do OG e da PWA
