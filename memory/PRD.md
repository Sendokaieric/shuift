# HydroQuest — PRD

## Overview
App mobile gamificado de hidratação. Usuário sobe de nível, ganha XP, mantém streak, completa missões, desbloqueia conquistas, compete em liga semanal e duela com amigos em tempo real.

## Stack
- **Backend:** FastAPI + MongoDB + JWT + WebSockets + Expo Push (httpx)
- **Frontend:** Expo SDK 54 + Expo Router + Reanimated + Nunito + react-native-qrcode-svg + expo-notifications

---

## Phase 1 ✅ Auth, Onboarding, Home, XP/Streak, Profile, Theme

## Phase 2 ✅ Missões (daily/weekly/special), 15 Conquistas, Liga semanal, Level-up modal, Streak risk, Avatar 4-states

## Phase 3 ✅ — Sistema Social Completo

### Amizades
- Buscar por `@username` em tempo real (debounce 300ms)
- Pedido pendente → aceitar/recusar
- Endpoints: `POST /api/friends/request`, `GET /api/friends/pending`, `POST /api/friends/{id}/accept|decline`, `DELETE /api/friends/{id}`, `GET /api/friends`, `GET /api/friends/search`

### Ranking em Tempo Real
- 3 períodos: hoje (% da meta), semana, todos os tempos
- WebSocket `/api/ws?token=<jwt>` empurra `ranking_update` quando amigo registra água
- Polling 30s como fallback
- Cards contextuais: "X está N% na sua frente!", "Você está dominando!", "X ainda não bebeu nada hoje"

### Duelos (24h/48h)
- Criar/aceitar/recusar
- Placar atualiza em tempo real via WS `duel_update`
- Vencedor recebe +150 XP automaticamente quando `ends_at` passa
- Banner de duelo ativo na home com placar
- Histórico de duelos com W/L

### Cutucadas (Pokes)
- 3 tipos: poke 👉, cheer 💪, trash_talk 😎
- Rate-limit: 1× por amigo a cada 2h
- Gera notificação push + in-app

### Notificações
- Central com bell + badge na home
- Tipos: friend_request, friend_accepted, duel_*, poke, friend_levelup
- WebSocket evento `notification` push em tempo real
- Expo Push Token registrado em `/api/push/register` → notificação push real em build nativo

### Perfil de Amigo
- Rota `/friend/[id]` — protegida (apenas amigos)
- Hero gradient + stats (streak, longest, total L)
- Gráfico de 7 dias
- 3 conquistas recentes
- Histórico de duelos (W vs L)
- Ações: Desafiar / Cutucar / Remover

### QR Code
- Compartilhar perfil via `react-native-qrcode-svg`
- QR + texto `@username#0000` + botão Share nativo

---

## Estrutura de arquivos

```
/app/backend/server.py             ← API completa (P1+P2+P3 + WebSocket)
/app/frontend/app/
  ├── _layout.tsx                  ← Auth+Theme+Rewards+WSPushBoot
  ├── index.tsx, login.tsx, register.tsx
  ├── notifications.tsx            ← NEW P3
  ├── friend/[id].tsx              ← NEW P3
  ├── onboarding/{welcome,profile,ready}.tsx
  └── (tabs)/{home,missions,friends,history,profile}.tsx
/app/frontend/src/
  ├── AuthContext, ThemeContext, RewardsContext.tsx
  ├── api.ts, storage.ts, types.ts, theme.ts
  ├── ws.ts                        ← NEW P3 (WebSocket client)
  ├── push.ts                      ← NEW P3 (Expo Push registration)
  └── components/
      ├── ProgressRing, WaterDropAvatar, AnimatedLogo
      ├── BubblesBackground, FloatingXP, GradientButton
      ├── AchievementUnlockModal, LevelUpModal
```

## API Endpoints (Phase 3 highlights)
- **Friends:** `/friends/{search,request,pending,accept,decline,list,/{id}}`
- **Ranking:** `/ranking?period=today|week|alltime`
- **Duels:** `/duels`, `/duels/{id}/{accept,decline}`, `/duels/{active,pending,history}`
- **Pokes:** `POST /pokes/{user_id}` body `{type}`
- **Notifications:** `/notifications`, `/notifications/unread-count`, `/notifications/read-all`, `/notifications/{id}/read`
- **Push:** `POST /push/register` body `{token}`
- **Friend Profile:** `GET /users/{id}/profile`
- **WebSocket:** `WS /api/ws?token=<jwt>` events: `ranking_update`, `duel_update`, `notification`

## Próximas Fases (sugestões)
- **P4:** Reset semanal automático de liga (cron), achievements king_rank/invite/league_legend wiring
- **P5:** Integração climática + meta dinâmica em dias quentes
- **P6:** Streaks compartilhados (grupos de amigos), missões cooperativas
- **Monetização:** Streak Protector premium, avatares colecionáveis, temas/badges exclusivos por liga, custom poke messages, duelos torneios
