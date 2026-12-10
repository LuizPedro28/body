# BodyTrack no GitHub Pages — versão simples (sem build)

v0.4.0: Alimentação (diário), Evolução (peso, medidas e fotos), Atividades e Relatórios já funcionam.
Se você já instalou a versão anterior, basta enviar os arquivos de novo (substituindo os antigos). Seus dados atuais são mantidos.

Esta versão é só arquivos soltos: index.html, app.js, styles.css, sw.js, manifest.webmanifest e a pasta icons.

## 1) Enviar os arquivos
1. Extraia o zip no celular/PC.
2. No repositório, vá em **Add file → Upload files** e envie TODOS os arquivos e a pasta `icons` (os de dentro do zip, direto na raiz do repositório, não dentro de outra pasta).
3. **Commit changes**.

Se você já tinha enviado a versão antiga: tudo bem, o `index.html` novo substitui o velho. As outras pastas antigas (src, public etc.) ficam sem uso e não atrapalham.

## 2) Apagar o arquivo antigo de publicação
Abra `.github/workflows/deploy.yml` no repositório → ícone de lixeira (🗑) → **Commit changes**.
(Ele era da versão antiga e deixaria um ❌ vermelho nas Actions.)

## 3) Ativar o Pages
Settings → Pages → **Source: Deploy from a branch** → Branch: **main** e pasta **/ (root)** → **Save**.

## 4) Instalar no celular
Espere ~1 minuto, abra `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/` no Chrome, com internet, e use ⋮ → **Instalar app**.
Depois funciona offline.

## Atualizações
Quando eu mandar uma versão nova, é só enviar os arquivos de novo. O app instalado baixa a atualização sozinho e ela aparece na segunda vez que você abrir (feche e abra o app).

## Backup
Configurações → **Exportar backup** de vez em quando. Se limpar os dados do Chrome ou desinstalar o app, os registros são apagados.
