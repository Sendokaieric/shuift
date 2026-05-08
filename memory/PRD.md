# HydroQuest — PRD

## Overview
Aplicativo mobile gamificado de hidratação. Usuário sobe de nível, ganha XP, mantém streak, completa missões, desbloqueia conquistas e compete em liga semanal.

## Stack
- **Backend:** FastAPI + MongoDB + JWT
- **Frontend:** Expo SDK 54 + Expo Router + Reanimated + Nunito
- **Auth:** Email/senha com JWT (Bearer header)

---

## Phase 1 ✅
Auth, Onboarding (3 telas), Home (anel de progresso, avatar reativo, registro de água, bottom sheet, histórico), XP/streak system, Profile, dark/light theme.

## Phase 2 ✅ — Gamificação Completa

### Sistema de Missões
- **Diárias:** 5 missões geradas automaticamente todo dia (sempre inclui `daily_goal` e `morning_glass` + 3 aleatórias)
- **Semanais:** 2 missões (Imparável 7-dias-streak, Semana Produtiva 5x/semana)
- **Especiais:** Permanentes (Primeira Gota, Recruta)
- Tela `(tabs)/missions.tsx` com 3 abas, barras de progresso, badges de XP, highlight da missão mais próxima de completar
- Card de **Missão em destaque** na home

### Sistema de Conquistas (15 badges)
- 4 raridades: Common (cinza), Rare (azul), Epic (roxo), Legendary (dourado)
- **Modal animado de unlock** com partículas, brilho, gradiente por raridade, botão "Incrível! 🎉"
- Auto-verificadas após cada `/api/water/log`
- Endpoints: `/api/achievements`, `/api/achievements/pending`, `/api/achievements/seen`
- Conquistas implementadas: first_drop, morning_bird, streak_7/30/100, level_10/20, total_100l/1000l, flash, missions_30
- Conquistas placeholder (P3): king_rank, invite_1/5, league_legend

### Sistema de Liga Semanal
- 6 ligas: Bronze 🥉 → Prata 🥈 → Ouro 🥇 → Platina 💠 → Diamante 💎 → Lendária 🏆
- Cada usuário entra automaticamente na semana atual
- 8 membros por grupo (usuário + 7 bots determinísticos seeded por user_id+week)
- 3 zonas: **Promoção** (1-3, verde), **Neutra** (4-5, dourado), **Rebaixamento** (6-8, vermelho)
- Tela em `(tabs)/friends.tsx` aba Liga: hero card + ranking + zone chip + legenda
- XP semanal acumula automaticamente em cada water log

### Animação de Level Up
- Modal full-screen com confetes, gradiente, badge gigante do novo nível
- Botão bloqueado por 2 segundos
- Disparado pelo `WaterLogResult.leveled_up`

### Streak em Risco
- Banner vermelho na home quando: streak > 0, meta não batida, < 3h até meia-noite
- Mensagem: "⚠️ Seu streak de N dias vai acabar em Xh!"
- Botão de quick-log direto

### Avatar Reativo (4 estados)
- 0-30%: 🥺 cores apagadas + animação lenta
- 31-69%: 🙂 normal
- 70-99%: 😊 brilho leve + escala 1.04
- 100%+: 🤩 escala 1.08 + glow + animação especial

---

## API Endpoints (todos `/api`)

### Auth
- POST `auth/register`, `auth/login`, `auth/logout`
- GET `auth/me`

### Users
- GET/PUT `users/me`
- POST `users/onboarding`
- GET `users/level-info`

### Water
- POST `water/log` → response inclui `mission_xp`, `achievement_xp`, `completed_missions`, `new_achievements`, `leveled_up`, `level_name`
- GET `water/today`, `water/history?days=N`
- DELETE `water/log/{id}`

### Phase 2
- GET `missions/daily`, `missions/weekly`, `missions/special`, `missions/featured`, `missions/summary`
- GET `achievements`, `achievements/pending` | POST `achievements/seen`
- GET `league/me`, `league/history`
- GET `streak/risk`

---

## Estrutura de arquivos

```
/app/backend/server.py             ← API completa (P1+P2)
/app/frontend/app/
  ├── _layout.tsx                  ← Auth + Theme + Rewards providers
  ├── login.tsx, register.tsx
  ├── onboarding/{welcome,profile,ready}.tsx
  └── (tabs)/{home,missions,friends,history,profile}.tsx
/app/frontend/src/
  ├── AuthContext, ThemeContext, RewardsContext.tsx
  ├── api.ts, storage.ts, types.ts, theme.ts
  └── components/
      ├── ProgressRing, WaterDropAvatar, AnimatedLogo
      ├── BubblesBackground, FloatingXP, GradientButton
      ├── AchievementUnlockModal.tsx     ← NEW P2
      └── LevelUpModal.tsx               ← NEW P2
```

## Próximas Fases (sugestões)
- **P3:** Sistema de amigos real (convites, ranking pessoal, duelos), wiring de invite_*/king_rank achievements
- **P4:** Notificações push reais (lembretes inteligentes baseados em wake/sleep, alertas de streak)
- **P5:** Job semanal de reset de liga (promoção/rebaixamento automático), histórico de ligas
- **P6:** Integração climática (cidade) com aumento dinâmico de meta em dias quentes
- **Monetização:** Streak Protector premium, avatares colecionáveis, temas exclusivos por liga
