# Shuift — EAS Build Guide (gerar APK Android para Samsung)

## Por que precisa disso?
O Expo Go com Nova Arquitetura em Samsung Galaxy **não renderiza fontes de ícones** (`@expo/vector-icons`). Fazendo um EAS Build de **Development Client** você gera um APK customizado que substitui o Expo Go e **renderiza os ícones perfeitamente**.

## Pré-requisitos
1. **Conta Expo gratuita:** crie em https://expo.dev/signup
2. **Node.js 18+** instalado no seu computador local

## Passo a passo (10 minutos)

```bash
# 1. Clone o projeto pro seu computador (se ainda não tiver)
git clone <repo_url>
cd shuift/frontend

# 2. Instale dependências
yarn install

# 3. Instale o EAS CLI globalmente
npm install -g eas-cli

# 4. Faça login na sua conta Expo
eas login

# 5. Inicialize o projeto (atualiza o projectId em app.json)
eas init
# Confirme com Y quando perguntar

# 6. Faça o build de Development Client (APK Android)
eas build --profile development --platform android

# 7. Aguarde ~10-15 minutos. O EAS vai mandar um link/QR Code
#    no terminal e por e-mail quando terminar.

# 8. Abra o link no seu Samsung Galaxy, baixe o APK e instale
#    (Pode aparecer alerta de "Fonte desconhecida" — autorize.)

# 9. Abra o app instalado — agora vai ter os ÍCONES VISÍVEIS! ✅
#    Não precisa mais do Expo Go.

# 10. Pra desenvolver, no terminal local rode:
yarn start
# Vai mostrar QR code; abra direto no app Shuift instalado.
```

## Quando quiser publicar (Play Store)

```bash
eas build --profile production --platform android
# Gera AAB (.aab) pronto pra subir na Play Console
```

## Iconografia incluída no APK
- **Ícone do app:** `assets/images/icon.png` (1024×1024 — gota com seta)
- **Adaptive icon (Android):** `assets/images/adaptive-icon.png`
- **Splash screen:** `assets/images/adaptive-icon.png` centralizado em fundo preto
- **Logo dentro do app (login/onboarding):** `assets/images/shuift-icon.png`

## Erros comuns

- **"eas command not found"** → rode `npm install -g eas-cli`
- **"You are not authorized"** → rode `eas login` e logue com sua conta Expo
- **"projectId is not configured"** → rode `eas init` antes do build
- **Build falha por causa de keystore** → quando perguntar "Generate a new Android Keystore?", escolha **Yes**.

---
**Bundle identifier configurado:** `app.shuift`
**App name:** Shuift
**Slug:** shuift
