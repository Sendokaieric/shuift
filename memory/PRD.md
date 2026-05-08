# HydroQuest — PRD

## Overview
Aplicativo mobile gamificado de hidratação diária. Usuário sobe de nível, ganha XP, mantém streak e (em fases futuras) compete com amigos.

## Stack
- **Backend:** FastAPI + MongoDB (motor) + JWT (PyJWT)
- **Frontend:** Expo SDK 54 + Expo Router + React Native Reanimated + Nunito (Google Fonts)
- **Auth:** Email/senha com JWT (Bearer header), token armazenado em `expo-secure-store` (web → AsyncStorage)

## Phase 1 — Implementado ✅

### Autenticação
- POST `/api/auth/register` — cria usuário, retorna `{token, user}`
- POST `/api/auth/login` — valida credenciais, retorna `{token, user}`
- GET `/api/auth/me` — retorna usuário autenticado

### Onboarding (3 telas)
1. **Welcome** — logo animado da gota d'água com ondas, CTA "Começar aventura"
2. **Profile setup** — peso, nível de atividade (4 cards), horários de acordar/dormir, cidade. Cálculo em tempo real da meta: `peso × 35 × fator_atividade` (Sedentário ×1.0, Moderado ×1.1, Ativo ×1.2, Atleta ×1.35)
3. **Ready** — celebração com confetes animados, resumo da meta, badge "Semente 🌱"

### Home
- Header com saudação por horário, badge de nível, barra XP horizontal
- **Anel de progresso animado** com gradiente vermelho→amarelo→verde→ciano
- **Avatar reativo** (gota d'água com emoji-rosto) que muda conforme hidratação: 🥺 (0-30%) → 🙂 (31-69%) → 😊 (70-99%) → 🤩 (100%+) com glow e animação de respiração
- Botão "Registrar água" que abre **bottom sheet animado** com 250/400/500ml + personalizado
- Animação flutuante "+XP ⭐" e haptic feedback no registro
- 3 cards de stats: streak 🔥, XP total ⭐, meta hoje %
- Lista do histórico de hoje
- Pull-to-refresh

### Sistema de XP / Nível / Streak
- +5 XP por registro de água
- +20 XP ao cruzar 50% da meta diária (1× por dia)
- +50 XP ao cruzar 100% da meta diária (1× por dia)
- 8 níveis nomeados: Semente 🌱 → Broto 🌿 → Riacho 💧 → Surfista 🌊 → Cristal 💎 → Maré Alta ⚡ → Tempestade ⛈️ → Oceano 👑
- Streak incrementa em dias consecutivos batendo a meta

### Perfil
- Hero com avatar gota d'água, nome, @username, nível
- Stats: streak atual / maior streak / XP total
- Editar perfil (nome, peso, atividade)
- Toggle de tema dark ↔ light
- Logout

### Tabs (5)
🏠 Home | 🎯 Missões* | 👥 Amigos* | 📊 Histórico (gráfico 14 dias) | 👤 Perfil
*Missões e Amigos são placeholders nesta fase.

## API Endpoints (todos prefixados `/api`)
- `auth/register`, `auth/login`, `auth/me`, `auth/logout`
- `users/me` (PUT), `users/onboarding` (POST), `users/level-info` (GET)
- `water/log` (POST), `water/today` (GET), `water/history?days=N` (GET), `water/log/{id}` (DELETE)

## Arquivos-chave
```
/app/backend/server.py            ← API completa
/app/frontend/app/                ← rotas Expo Router
  ├── _layout.tsx                 ← AuthProvider + ThemeProvider + fontes Nunito
  ├── index.tsx                   ← redirect inteligente
  ├── login.tsx, register.tsx
  ├── onboarding/{welcome,profile,ready}.tsx
  └── (tabs)/{home,missions,friends,history,profile}.tsx
/app/frontend/src/
  ├── AuthContext.tsx, ThemeContext.tsx
  ├── api.ts, storage.ts, types.ts, theme.ts
  └── components/
      ├── ProgressRing.tsx        ← SVG + Reanimated
      ├── WaterDropAvatar.tsx     ← gota reativa
      ├── AnimatedLogo.tsx        ← logo com ondas
      ├── BubblesBackground.tsx
      ├── FloatingXP.tsx          ← "+5 XP ⭐" flutuante
      └── GradientButton.tsx      ← scale 0.96 ao pressionar
```

## Fases Futuras (sugestões)
- **F2:** Missões diárias/semanais com recompensas extras
- **F3:** Amigos (rank, duelos, desafios), WebSockets/polling p/ tempo real
- **F4:** Notificações push reais (lembretes inteligentes baseados em wake/sleep)
- **F5:** Conquistas, badges, integração climática (cidade) com aumento dinâmico de meta em dias quentes
- **Monetização:** Streak Protector premium, temas exclusivos, avatares colecionáveis
