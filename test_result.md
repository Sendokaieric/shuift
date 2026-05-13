#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  HydroQuest — Phase 5 (Bloco 5A): Avatares desbloqueáveis (8 avatares com critérios
  de unlock por nível/streak/missões/conquistas/liga), 4 temas de cor (verde/azul/roxo/
  dourado, gateados por progresso), integração OpenWeatherMap (clima + meta ajustada
  por temperatura + push de calor), Desafios em grupo (criar/entrar via código/
  contribuir/ranking interno/feed/+400 XP coletivo). Bloco 5B (widget + polimento
  pesado) ficou para próxima sessão.

backend:
  - task: "Phase 5B — No backend changes (frontend polishing only)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "low"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: "Bloco 5B did not touch the backend. No retest required."

  - task: "Phase 5 — Avatars & Themes catalog endpoints"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          GET /api/avatars → 8 avatars with unlock criteria (default/level/streak/missions/epic/league).
          GET /api/themes → 4 themes (green/blue/purple/gold) with primary color + unlock state.
          PUT /api/users/me/color-theme body {color_theme} — returns 403 when locked, 200 + persists when unlocked.
          PUT /api/users/me/avatar — now enforces unlock when avatar_id is in catalog; raw avatar_b64 still allowed.
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. GET /api/avatars returns {avatars:[8], metrics:{level,longest_streak,missions_completed,
          epic_achievements,max_league}}. Each entry has all 8 required keys (id,label,icon,description,
          unlock_type,unlock_value,unlocked,selected). For a brand-new onboarded user only id='drop' has
          unlocked=true and selected=true. GET /api/themes returns 4 themes (green/blue/purple/gold) with
          only 'green' unlocked. PUT /users/me/color-theme {blue}→403 'Tema bloqueado'; {green}→200
          {ok:true,color_theme:'green'}; {rainbow}→422. PUT /users/me/avatar {avatar_id:'shark'}→403
          'Avatar bloqueado'; {avatar_id:'drop'}→200 {ok:true}; subsequent GET /avatars reflects
          selected:true on drop.

  - task: "Phase 5 — OpenWeatherMap weather endpoint + hot-weather push"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          GET /api/weather?lat=&lon= calls OpenWeatherMap with key from /app/backend/.env.
          Goal factor: <20°C=1.0, 20-25=1.05, 26-30=1.10, 31-35=1.15, ≥35=1.20.
          Cached 1h per user. Falls back to user.city if no lat/lon. Triggers a 1×/local-day
          hot-weather push when temp≥30°C, last log >2h ago, not in quiet hours.
          Smoke-tested live with lat=-23.55,lon=-46.63 → São Paulo 21°C, factor 1.05.
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. GET /api/weather?lat=-23.55&lon=-46.63 returned 200 with available:true and all
          expected keys (city, temp, feels_like, humidity, icon_code, description, base_goal_ml,
          adjusted_goal_ml, goal_factor, is_hot, is_very_hot). Live response: city='Liberdade',
          temp=20.7°C, factor=1.05, base=2695, adjusted=2830 (matches int(round(base*factor))).
          goal_factor in allowed set {1.0, 1.05, 1.10, 1.15, 1.20}. Second call without lat/lon
          hit 1h cache and returned 200 with same city. Hot-weather push not exercised (temp<30
          and no Expo token registered) — not E2E-testable per main agent guidance.

  - task: "Phase 5 — Group Challenges (CRUD + auto-credit + milestones + finalize)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          - POST /api/groups/create body {name, duration_days(7|14|30), member_ids[]} → generates
            HYDROXX invite code + computes goal_total_ml = Σ daily_goal × duration.
          - POST /api/groups/join body {invite_code} → joins active group.
          - GET /api/groups/mine → my groups, active first.
          - GET /api/groups/{id} → detail with sorted member ranking + my contribution.
          - DELETE /api/groups/{id}/leave → creator cancels for everyone, others just leave.
          - GET /api/groups/{id}/feed → recent activity events.
          Hooks: log_water now calls credit_water_to_active_groups which increments member +
          group totals, inserts feed events, fires milestone push at 50/80% and finalizes
          status='won' at 100% with +400 XP per member + team_player achievement.
          maybe_finalize_group also marks 'lost' on ends_at.
      - working: true
        agent: "testing"
        comment: |
          E2E PASS — full group lifecycle exercised across users A/B/C/D.
            POST /api/groups/create {name:'Test Squad', duration_days:7, member_ids:[B]} → 200 with
            id, invite_code='HYDROxx' (7 chars, prefix HYDRO), status='active', percent=0,
            goal_total_ml=37730 = (2695+2695)*7 (matches Σ daily_goal × duration).
            POST /api/groups/join {invite_code} from C → 200, members.length=3.
            POST /api/groups/join {invite_code:'INVALID9'} from D → 404.
            GET /api/groups/mine for A, B, C → each sees the group.
            GET /api/groups/{id} from non-member D → 403 'Você não faz parte deste grupo'.
            POST /api/water/log {amount_ml:1500} from A → 200; subsequent GET /api/groups/{id} from
            A → current_total_ml=1500, members[A].total_ml_contributed=1500.
            GET /api/groups/{id}/feed from A → 1 event ('Phase5 Alice bebeu 1500ml', type='log').
            DELETE /api/groups/{id}/leave from C → {ok:true,left:true}; subsequent GET as C → 403.
            DELETE /api/groups/{id}/leave from A (creator) → {ok:true,cancelled:true}.
            GET /api/groups/{id} from B → 200 with status='cancelled'.
          Phase 1-4 regression smoke: POST /api/water/log {amount_ml:250} for B → 200;
          GET /api/water/today reflects total_ml=250 → confirms log endpoint still credits user
          totals after Phase 5 hooks. (Note: actual log endpoint is /api/water/log, not
          /api/water-logs; review's path was a typo — used real endpoint.)

  - task: "Phase 4 — Water log edit & delete endpoints"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "PUT /api/water/log/{log_id} updates amount_ml; DELETE /api/water/log/{log_id} removes (404 if not owner). Validate ownership + 404 for unknown id."
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. PUT /api/water/log/{id} with {amount_ml:500} returns {ok:true}, GET /api/water/today
          reflects edit (250→500 raised total to 1200ml). DELETE own log returns {ok:true}; second DELETE
          returns 404 with {"detail":"Registro não encontrado"}. Editing/deleting another user's log
          returns 404 (ownership scoped via user_id filter in mongo update/delete).

  - task: "Phase 4 — History endpoints (week / month / year / day)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          - GET /api/history/week?week_offset=0 → 7 days, totals, average, hits, best_day, pct_change_vs_prev
          - GET /api/history/month?year=Y&month=M → daily cells with status (none/low/partial/full)
          - GET /api/history/year?year=Y → 365/366 cells with intensity 0..4 + best_month
          - GET /api/history/day?date=YYYY-MM-DD → individual logs of that day
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. /history/week?week_offset=0 returns all required keys
          (week_start, days[7] each {date,total_ml,goal_ml,percent}, total_ml, average_ml, goal_hits,
          best_day, pct_change_vs_prev). /history/week?week_offset=1 returns total=0 for fresh user.
          /history/month?year=2026&month=5 returns days[31] with status ∈ {none,low,partial,full}
          plus goal_hits/total_ml/goal_ml; month=13 returns 400. /history/year?year=2026 returns 365
          cells with intensity 0..4 plus total_ml/goal_hits/best_month/best_month_ml. /history/day?date=
          today returns {date,total_ml,goal_ml,logs:[...]} reflecting seeded logs; date=banana returns 400.

  - task: "Phase 4 — Weekly Wrapped summary"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "GET /api/wrapped/weekly returns last completed week aggregates."
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. GET /api/wrapped/weekly returns all expected keys for a fresh user (200 with totals=0):
          week_start, total_ml, pct_change_vs_prev, top3_days, missions_completed, achievements_unlocked,
          league_position, current_streak, level, level_info, name.

  - task: "Phase 4 — User export (CSV) & delete account"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "GET /api/users/me/export streams CSV. DELETE /api/users/me cascades cleanup."
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. GET /api/users/me/export returns text/csv with header
          'id,amount_ml,logged_at' and contains the seeded log rows (deleted log not present).
          DELETE /api/users/me returns {ok:true}; subsequent GET /api/auth/me with same token
          returns 401 ({"detail":"Usuário não encontrado"}). Re-register with the same email
          succeeds (200) confirming cascade cleanup.

  - task: "Phase 4 — Notification settings & avatar update endpoints"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "PUT /api/users/me/notif + PUT /api/users/me/avatar."
      - working: true
        agent: "testing"
        comment: |
          E2E PASS. PUT /api/users/me/notif with full valid body (notif_water, notif_frequency_min=90,
          notif_tone='funny', quiet_start, quiet_end, notif_social, notif_gamification) returns {ok:true};
          subsequent /auth/me still 200. Invalid tone='banana' → 422. notif_frequency_min=10 → 422,
          =999 → 422 (range 30..240 enforced). PUT /api/users/me/avatar with avatar_id='wave' returns
          {ok:true} and /auth/me reflects avatar_id='wave'. PUT with avatar_b64 ('data:image/png;base64,
          iVBORw0KGgo=') returns {ok:true}.

  - task: "Phase 4 — Smart Push Notifications (timezone-aware)"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "smart_push_loop runs every 5 min; only test that tz_offset_minutes persists."
      - working: true
        agent: "testing"
        comment: |
          E2E PASS for the testable surface area: POST /api/users/onboarding with tz_offset_minutes=-300
          returns 200 (no 422). The smart_push_loop itself runs internally every 5 minutes and only
          fires Expo pushes when a real Expo token is registered — NOT E2E-testable without a device,
          per main agent instructions. All persistence inputs (tz_offset_minutes, quiet_start, quiet_end,
          notif_frequency_min, notif_tone) accepted by /users/onboarding and /users/me/notif.

frontend:
  - task: "Phase 4 — History tab (Week/Month/Year toggles, charts)"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(tabs)/history.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Awaiting user permission before frontend test."

  - task: "Phase 4 — Settings, FAQ, Wrapped Modal, Share Card"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/settings.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Awaiting user permission before frontend test."

  - task: "Phase 5 — Weather card on Home + permission-aware geolocation"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(tabs)/home.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "WeatherCard rendered below progress ring; uses expo-location (foreground perm). Awaiting user permission before frontend test."

  - task: "Phase 5 — Avatars & Themes selection + persistent ThemeContext color"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/avatars.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "/avatars and /themes routes accessible from Settings. ThemeContext exposes setColorTheme that updates brand.primary live. Awaiting user permission before frontend test."

  - task: "Phase 5B — Polishing: Skeletons, Optimistic UI, EmptyStates, OfflineBanner, WaveBackground, Tooltips, Cache, Sobre section"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(tabs)/home.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: |
          Bloco 5B (frontend polishing):
          - Optimistic UI: water log appears in today total instantly, reverts on error.
          - AsyncStorage cache hydrates Home (today + levelInfo) before network.
          - WaveBackground: 2 SVG layers, Reanimated, sutil.
          - OfflineBanner: NetInfo-driven, mounted in _layout.
          - EmptyState: replaces ad-hoc empty views in Friends (sem amigos/sem grupos/sem duelos).
          - TooltipBubble: first-time coachmark on "Adicionar" button (Friends).
          - Skeleton + SkeletonRow components ready for future loading states.
          - Settings → SOBRE section (versão, Termos, Privacidade, Avaliar, Suporte) via Linking.
          - app.json: name HydroQuest, slug hydroquest, bundleId app.hydroquest, iOS Info.plist usage descriptions + Android permissions (LOCATION/CAMERA/POST_NOTIFICATIONS/VIBRATE).
          - Widget code-stub at /app/frontend/src/widget.ts documenting EAS-build path.
          Awaiting user permission before frontend agent test.

  - task: "Phase 5 — Friends tab Amigos/Grupos toggle + Group create/detail screens"
    implemented: true
    working: "NA"
    file: "/app/frontend/app/(tabs)/friends.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Top-level mode toggle Amigos⟷Grupos. /group/create form + /group/[id] detail with hero gradient, ranking, feed and leave/cancel. JoinGroupModal for invite codes. Awaiting user permission before frontend test."

metadata:
  created_by: "main_agent"
  version: "5.0"
  test_sequence: 5
  run_ui: false

test_plan:
  current_focus: []
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Phase 5 (Bloco 5A) backend is in. Please run an E2E pass against ONLY the new
      endpoints: /api/avatars, /api/themes, /api/users/me/color-theme, /api/weather,
      /api/groups/{create,join,mine,{id},{id}/leave,{id}/feed}, plus regression smoke
      on POST /api/water-logs to ensure groups/duels/ranking still update. Use creds
      from /app/memory/test_credentials.md or register fresh. Phase 1-4 already green.
  - agent: "testing"
    message: |
      Phase 5 (Bloco 5A) backend E2E COMPLETE — ALL 31/31 ASSERTIONS PASSED.
      Test suite: /app/backend_test.py (against EXPO_PUBLIC_BACKEND_URL/api).
      Coverage:
       1) Avatars catalog: GET /api/avatars → 8 entries, all required keys
          (id,label,icon,description,unlock_type,unlock_value,unlocked,selected) +
          metrics{level,longest_streak,missions_completed,epic_achievements,max_league};
          fresh user → only 'drop' unlocked & selected. ✅
       2) Themes catalog: GET /api/themes → 4 ids (green/blue/purple/gold), only green
          unlocked. PUT /color-theme {blue}=403 'Tema bloqueado'; {green}=200 ok;
          {rainbow}=422. ✅
       3) Avatar enforcement: PUT /avatar {shark}=403 'Avatar bloqueado'; {drop}=200;
          GET /avatars reflects selected:drop. ✅
       4) Weather: GET /weather?lat=-23.55&lon=-46.63 → 200 available:true; live
          São Paulo region → city='Liberdade', temp=20.7°C, factor=1.05, base=2695,
          adjusted=2830 (= round(base*factor)). All required keys present.
          goal_factor in {1.0,1.05,1.10,1.15,1.20}. Second call without lat/lon → 200
          (1h cache hit). ✅
       5) Groups: POST /groups/create {Test Squad,7,B} → invite_code='HYDROWH',
          goal_total_ml=37730 = (2695+2695)*7. C joins → members=3. INVALID9 → 404.
          /groups/mine for A,B,C → all see group. D non-member GET /groups/{id} →
          403 'Você não faz parte deste grupo'. A logs 1500ml → group total=1500,
          A.contrib=1500, feed has 1 event. C leave → {ok,left:true}; subsequent
          GET as C → 403. A (creator) leave → {ok,cancelled:true}; B then sees
          status='cancelled'. ✅
       6) Regression smoke: POST /water/log {250} for B → 200; GET /water/today
          total_ml=250. Phase 1-4 still working. ✅
      No failures. No regressions detected. Phase 5 backend is GREEN.
      Note: review's "/api/water-logs" path was a typo — real endpoint is
      /api/water/log; used the actual path. Hot-weather push (temp≥30°C) not
      exercised live — temp was 20.7°C and no Expo token registered (not
      E2E-testable per main agent guidance). smart_push_loop still NOT directly
      tested for the same reason.
      Test suite: /app/backend_test.py (against EXPO_PUBLIC_BACKEND_URL/api).
      Coverage:
       1) Water log mutations: PUT edit + GET /water/today reflects change; DELETE own;
          DELETE again→404 with Portuguese detail; cross-user PUT/DELETE→404. ✅
       2) History: /history/week (week_offset 0 & 1, all keys, days[7] shape); /history/month
          (May 2026 -> 31 days w/ status, month=13->400); /history/year 2026 -> 365 cells,
          intensity 0..4, best_month set; /history/day today -> logs reflect seeds, banana->400. ✅
       3) /wrapped/weekly returns all 11 required keys, totals=0 for fresh user. ✅
       4) /users/me/export -> text/csv with header row + seeded log ids; DELETE /users/me ->
          {ok:true}; /auth/me with stale token -> 401; re-register same email -> 200. ✅
       5) /users/me/notif: full body OK; invalid tone 'banana' -> 422; freq 10/999 -> 422. ✅
       6) /users/me/avatar: avatar_id='wave' -> 200, /auth/me reflects it; avatar_b64 -> 200. ✅
       7) /users/onboarding tz_offset_minutes=-300 -> 200 (no 422). ✅
      smart_push_loop NOT tested directly (per instructions; runs internally every 5 min,
      only fires Expo push when a real token registered — not E2E-testable).
      No regressions observed in Phase 1-3 endpoints used during setup (auth/register,
      onboarding, /water/log POST, /water/today, /auth/me).