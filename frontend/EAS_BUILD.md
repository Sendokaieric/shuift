# Shuift — Guia de Build EAS (passo a passo)

## ✅ Já configurei pra você no projeto:
- `app.json` → `projectId: 45b1a895-8bf5-4ad0-aa73-87935e971616` (o ID que a Expo te deu)
- `eas.json` → 3 perfis (development / preview / production)
- Bundle ID: `app.shuift` (iOS + Android)

---

## 🚀 PASSO 1 — Conectar o projeto local à Expo (1 minuto)

No seu computador, dentro da pasta do projeto:

```bash
cd shuift/frontend
npx eas-cli@latest init --id 45b1a895-8bf5-4ad0-aa73-87935e971616
```

> Esse é o comando exato que a Expo te deu. Ele só confirma o link projeto ↔ conta (já está pré-configurado no `app.json`).

Quando perguntar "Do you want to overwrite this configuration?" responde **Y**.

---

## 🏗️ PASSO 2 — Gerar o APK de desenvolvimento (corrige os ícones no Samsung!)

```bash
# Primeiro logue:
npx eas-cli@latest login
# (use suas credenciais Expo)

# Faça o build (10-15 minutos no servidor da Expo)
npx eas-cli@latest build --profile development --platform android
```

Quando perguntar:
- **"Generate a new Android Keystore?"** → **Yes**
- Aguarde o link aparecer no terminal (também recebe por e-mail)
- Abra o link no Samsung Galaxy → baixa o APK → instala (autorize "Fonte desconhecida" se pedir)

**Pronto!** Agora você tem o app Shuift instalado direto no celular com **TODOS os ícones funcionando**. Não precisa mais do Expo Go.

Para desenvolver, dentro da pasta do projeto rode:
```bash
yarn start
```
E escaneie o QR code com o app Shuift instalado.

---

## 📦 PASSO 3 — Publicar nas lojas (Play Store + App Store)

Quando estiver pronto pra publicar:

```bash
npx eas-cli@latest build --platform all --auto-submit
```

> Esse é o segundo comando que a Expo te deu. Ele gera o build de **produção** para Android (AAB) e iOS (IPA) e **envia automaticamente** para a Play Console e App Store Connect.

### ⚠️ ANTES de rodar esse comando, você precisa:

#### Para a Play Store (Google Play):
1. Criar uma conta de desenvolvedor (taxa única de $25): https://play.google.com/console/signup
2. Criar um app vazio com pacote `app.shuift`
3. Criar uma "Service Account JSON" — siga: https://docs.expo.dev/submit/android/#creating-a-google-service-account-key
4. Quando rodar o comando, o EAS pede o arquivo JSON e salva nas credenciais

#### Para a App Store (Apple):
1. Conta Apple Developer (taxa anual $99): https://developer.apple.com/programs/enroll/
2. Criar um app em App Store Connect com bundle ID `app.shuift`
3. Editar `eas.json` e preencher:
   - `appleId`: seu e-mail Apple
   - `ascAppId`: pega em App Store Connect (na URL: `apps.apple.com/.../app/<id>/info`)
   - `appleTeamId`: pega em https://developer.apple.com/account → Membership

---

## 🔧 Comandos úteis

```bash
# Ver status de builds em andamento
npx eas-cli@latest build:list

# Cancelar um build travado
npx eas-cli@latest build:cancel

# Atualizar dependências do Expo
npx expo install --check

# Ver as credenciais salvas
npx eas-cli@latest credentials
```

---

## 🆘 Se algo der errado

- **"Owner not found"** → rode `npx eas-cli@latest login` e use sua conta Expo
- **"Bundle identifier already in use"** → outra pessoa registrou `app.shuift`. Mude para `app.shuift.<seunome>` em `app.json` linhas `bundleIdentifier` e `package`
- **Build falha no Gradle** → manda o link do build pra eu olhar o log

---

## 📝 Checklist antes de publicar

- [ ] Testar bem o APK de development no Samsung
- [ ] Substituir links em Settings → SOBRE → Termos / Privacidade pelos seus reais
- [ ] Substituir `appleId` / `ascAppId` / `appleTeamId` no `eas.json`
- [ ] Criar screenshots do app (mínimo 2) pra cada loja
- [ ] Escrever descrição curta e longa (PT-BR e EN)
- [ ] Definir categoria (Saúde e Fitness)
- [ ] Configurar política de privacidade publicada online (obrigatório pra ambas as lojas)
