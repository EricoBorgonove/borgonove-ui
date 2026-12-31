# @borgonove/ui

Menu, rodapé, tema e componentes usados pelas aplicações da Borgonove Tech: o
[site](https://github.com/EricoBorgonove/borgonove.com), os
[certificados](https://github.com/EricoBorgonove/certificado), o assinador e as próximas (blog).
Uma mudança aqui chega a cada aplicação quando ela atualiza a versão.

## Mudar o menu ou o rodapé

- Links do menu: `src/apps.js`. Textos em português e inglês: `src/locales/`.
- Menu, rodapé e aviso de cookies: `src/layout/`. Cores e fundo: `src/styles.css`.

Depois:

1. Suba a versão no `package.json` (por exemplo, `1.0.1`), faça o commit e o push na `main`.
2. Copie o código completo do commit (`git rev-parse HEAD`). Em cada aplicação, instale
   por ele e faça o push. O Dokploy publica.

   ```bash
   npm install -D https://github.com/EricoBorgonove/borgonove-ui/archive/CODIGO_DO_COMMIT.tar.gz
   ```

O código do commit fixa a versão: cada aplicação só muda quando for atualizada.

Para testar antes do push, rode `npm pack` aqui e, na aplicação,
`npm install --no-save ../borgonove-ui/borgonove-ui-1.0.1.tgz`.

## Usar em uma aplicação nova

Precisa de React 19, Vite e Tailwind 3. Inclua o endereço dela em `APPS` (`src/apps.js`).

```js
// vite.config.js
import borgonoveUi from "@borgonove/ui/vite";
export default defineConfig({ plugins: [react(), borgonoveUi()] });

// tailwind.config.js
import { uiContent } from "@borgonove/ui/tailwind";
export default { content: ["./index.html", "./src/**/*.{js,jsx}", uiContent] };
```

```jsx
// main.jsx
import { CookieBanner, Footer, Navbar, setupI18n, UiProvider } from "@borgonove/ui";
import "./index.css"; // as três linhas @tailwind
import "@borgonove/ui/styles.css";

setupI18n();

<UiProvider app="certificados">
  <BrowserRouter>
    <div className="app-shell bg-slate-950 text-white overflow-x-hidden glow min-h-screen">
      <Navbar />
      <main className="pt-28">…</main>
      <CookieBanner />
      <Footer />
    </div>
  </BrowserRouter>
</UiProvider>
```

- **Avisos**: `<Toast notice={{ text, tone }} onClose={…} />` mostra o resultado de uma ação na
  lateral da tela. `Notice` fica no meio da página, para o que faz parte do conteúdo dela.
- **Texto formatado**: `<RichTextEditor id value onChange labelledBy />`, de `@borgonove/ui/RichTextEditor`, edita, e
  `<RichText>{markdown}</RichText>`, de `@borgonove/ui/RichText`, mostra. O texto é salvo em Markdown. Usado no blog e nos
  cursos. Com `uploadImage={async (file) => ({ url }) ou ({ message })}`, o editor ganha o botão Imagem e aceita imagens
  coladas e arrastadas; onde guardar é da aplicação. Carregue o editor com `lazy()`: ele é pesado.
- **Links entre aplicações**: `<AppLink app="site" to="/contato">` usa a rota local quando a
  página é da própria aplicação e o endereço completo quando é de outra. `<ContentCard app="assinador" to="/">` faz o
  mesmo com um cartão.
- **Aplicação sem React nas páginas** (assinador): o menu e o rodapé são montados sobre o HTML do servidor. Use uma chave que
  não existe em `APPS` (`<UiProvider app="externo">`), para todo link abrir a página de verdade.
- **Tema, idioma e cookies** acompanham o visitante: por um cookie em `*.borgonove.com` e, a
  partir de outro domínio (borgonove.tech), pelo link.
- **Busca**: fora do site, o menu lê `https://www.borgonove.com/busca/pt.json`. Se a aplicação
  usa Content-Security-Policy, libere o site em `connect-src`.
