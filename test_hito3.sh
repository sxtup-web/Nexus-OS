#!/bin/bash
set -e
TOKEN=$(docker exec nexus-backend node -e "
  const jwt = require('jsonwebtoken');
  const secret = process.env.JWT_SECRET || 'nexus-secret-key-for-dev';
  console.log(jwt.sign({ id: 'dev-test', email: 'admin@nexus.local' }, secret, { expiresIn: '1h' }));
" 2>/dev/null)

PROJ_ID=$(docker exec nexus-postgres psql -U nexus -d nexusdb -t -c 'SELECT id FROM "Project" LIMIT 1;' | xargs)
if [ -z "$PROJ_ID" ]; then
  echo "No project found, creating one..."
  docker exec nexus-postgres psql -U nexus -d nexusdb -c "INSERT INTO \"Workspace\" (id, name, \"createdAt\") VALUES ('ws-123', 'Test WS', NOW()) ON CONFLICT DO NOTHING;"
  docker exec nexus-postgres psql -U nexus -d nexusdb -c "INSERT INTO \"Project\" (id, name, \"workspaceId\", \"createdAt\") VALUES ('proj-123', 'Test Proj', 'ws-123', NOW()) ON CONFLICT DO NOTHING;"
  PROJ_ID='proj-123'
fi

echo "=== 1. CREATING MISSION (Intent Parsing) ==="
INTENT_RES=$(curl -s -X POST http://localhost:4000/api/chat/intent \
  -H "Content-Type: application/json" --cookie "token=${TOKEN}" \
  -d '{"intent": "Hazme 1 clip cortísimo de este video https://www.youtube.com/watch?v=kYfNvmF0Bqw"}')

BRIEF=$(echo "$INTENT_RES" | jq -c '.brief')
PLAN=$(echo "$INTENT_RES" | jq -c '.execution_plan')

echo "Brief: $BRIEF"
echo "Plan: $PLAN"

echo -e "\n=== 2. LAUNCHING MISSION (POST /executions) ==="
EXEC_PAYLOAD="{\"projectId\": \"$PROJ_ID\", \"brief\": $BRIEF, \"executionPlan\": $PLAN}"
EXEC_RES=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST http://localhost:4000/api/executions \
  -H "Content-Type: application/json" --cookie "token=${TOKEN}" \
  -d "$EXEC_PAYLOAD")

echo "$EXEC_RES" | grep -v 'html' | jq . || echo "$EXEC_RES"

echo -e "\n=== 3. VERIFYING DB PERSISTENCE ==="
docker exec nexus-postgres psql -U nexus -d nexusdb -c "SELECT id, status, \"missionBrief\"->>'url' AS brief_url, \"executionPlan\"->'export_profile'->>'ratio' AS ratio FROM \"Execution\" ORDER BY \"createdAt\" DESC LIMIT 1;"

echo -e "\n=== 4. CHECKING QUEUE ==="
curl -s http://localhost:4000/api/system/dashboard --cookie "token=${TOKEN}" | jq .
