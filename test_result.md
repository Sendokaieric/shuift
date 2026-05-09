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
  HydroQuest — Phase 4: Detailed History (week/month/year), Wrapped weekly summary,
  Smart Push Notifications (timezone-aware), Settings & FAQ, Sharing achievements
  as images, Account export/delete. Phases 1-3 already passed E2E.

backend:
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

metadata:
  created_by: "main_agent"
  version: "4.0"
  test_sequence: 4
  run_ui: false

test_plan:
  current_focus: []
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: "main"
    message: |
      Phase 4 backend is in. Please run an E2E pass against /api/water/log/{id} (PUT/DELETE),
      /api/history/{week,month,year,day}, /api/wrapped/weekly, /api/users/me/{export,/}
      (DELETE), /api/users/me/notif (PUT) and /api/users/me/avatar (PUT). Use credentials
      in /app/memory/test_credentials.md or register a fresh user. Phases 1-3 already
      passed; do not re-test those unless a regression is suspected.
      Note: Smart Push loop runs every 5 minutes inside the backend; only verify that
      tz_offset_minutes / quiet_start / quiet_end persist correctly via the notif
      settings endpoint — the loop itself is not directly testable without a real device.
  - agent: "testing"
    message: |
      Phase 4 backend E2E COMPLETE — all 30 assertions PASSED across 6 backend tasks.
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