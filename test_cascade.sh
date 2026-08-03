#!/bin/bash
# =============================================================================
# test_cascade.sh — Referential Integrity (CASCADE) Evidence Test
#
# Demonstrates ON DELETE CASCADE behavior for both:
#   1. Deleting an Execution → Clips cascade deleted
#   2. Deleting a Mission → Executions + Clips cascade deleted
#
# Provides BEFORE/AFTER SELECT evidence for each case.
# =============================================================================
set -euo pipefail

API="http://localhost:4000/api"
TOKEN=$(docker exec nexus-backend node -e "const jwt = require('jsonwebtoken'); console.log(jwt.sign({ id: 'dev-test', email: 'admin@nexus.local' }, process.env.JWT_SECRET || 'nexus-secret-key-for-dev', { expiresIn: '1h' }));")
COOKIE="token=$TOKEN"

# Helper: run node inside container, filtering out dotenvx noise
run_node() {
  docker exec nexus-backend node -e "$1" 2>&1 | grep -v '^◇'
}

echo "============================================"
echo "  NEXUS RC-3 — CASCADE Evidence Test"
echo "============================================"
echo ""

# ── Create a Mission that will COMPLETE (valid URL) ──
echo "1. Creating Mission with VALID URL..."
RESP=$(curl -s -X POST "$API/missions" \
  -H "Content-Type: application/json" \
  --cookie "$COOKIE" \
  -d '{
    "projectId": "proj-123",
    "brief": {
      "url": "https://www.youtube.com/watch?v=kYfNvmF0Bqw",
      "niche": "technology",
      "count": 1,
      "duration_sec": 30,
      "schema_version": "1.0"
    },
    "executionPlan": {
      "schema_version": "1.0",
      "export_profile": { "format": "mp4" }
    }
  }')

MISSION_ID=$(echo "$RESP" | jq -r '.mission.id')
echo "   Mission ID: $MISSION_ID"
echo ""

echo "2. Waiting for Mission to COMPLETE..."
for i in {1..90}; do
  STATUS=$(curl -s "$API/executions/$MISSION_ID" --cookie "$COOKIE" | jq -r '.status')
  if [ "$STATUS" == "COMPLETED" ]; then
    echo "   ✓ Mission COMPLETED"
    break
  elif [ "$STATUS" == "FAILED" ]; then
    echo "   ✗ Mission FAILED — cascade test requires COMPLETED mission"
    echo "   Continuing anyway to test cascade on available data..."
    break
  fi
  sleep 3
done
echo ""

# ══════════════════════════════════════════════════════════════════════════════
# CASE A: Delete an Execution → Verify Clip CASCADE
# ══════════════════════════════════════════════════════════════════════════════
echo "============================================"
echo "  CASE A: Execution DELETE → Clip CASCADE"
echo "============================================"
echo ""

echo "3. BEFORE DELETE — Execution + Clips:"
run_node "
const { prisma } = require('./dist/db/client.js');
(async () => {
  const execs = await prisma.execution.findMany({
    where: { missionId: '$MISSION_ID' },
    include: { clips: { select: { id: true, clipIndex: true, status: true } } }
  });
  for (const e of execs) {
    console.log('   Execution: ' + e.id + ' (attempt=' + e.attempt + ', status=' + e.status + ')');
    console.log('     Clips: ' + e.clips.length);
    e.clips.forEach(c => console.log('       - Clip ' + c.id + ' index=' + c.clipIndex + ' status=' + c.status));
  }
  const totalClips = execs.reduce((acc, e) => acc + e.clips.length, 0);
  console.log('');
  console.log('   TOTALS: Executions=' + execs.length + ', Clips=' + totalClips);
  process.exit(0);
})();
"
echo ""

# Pick the first execution to delete (filter dotenvx noise)
EXEC_ID=$(run_node "
const { prisma } = require('./dist/db/client.js');
prisma.execution.findFirst({ where: { missionId: '$MISSION_ID' } }).then(e => { console.log(e.id); process.exit(0); });
" | tail -1 | tr -d '[:space:]')

echo "4. DELETING Execution: $EXEC_ID"
run_node "
const { prisma } = require('./dist/db/client.js');
prisma.execution.delete({ where: { id: '$EXEC_ID' } }).then(() => { console.log('   ✓ Execution deleted'); process.exit(0); });
"
echo ""

echo "5. AFTER DELETE — Verify Clips cascaded:"
run_node "
const { prisma } = require('./dist/db/client.js');
(async () => {
  const orphanClips = await prisma.clip.findMany({ where: { executionId: '$EXEC_ID' } });
  const remainingExecs = await prisma.execution.findMany({
    where: { missionId: '$MISSION_ID' },
    include: { clips: true }
  });
  console.log('   Orphan clips for deleted Execution: ' + orphanClips.length + ' (expected: 0)');
  console.log('   Remaining Executions for Mission: ' + remainingExecs.length);
  if (orphanClips.length === 0) {
    console.log('   ✓ CASCADE verified: Clips deleted with Execution');
  } else {
    console.log('   ✗ CASCADE FAILED: Orphan clips found!');
  }
  process.exit(0);
})();
"
echo ""

# ══════════════════════════════════════════════════════════════════════════════
# CASE B: Delete a Mission → Verify Execution + Clip CASCADE
# ══════════════════════════════════════════════════════════════════════════════
echo "============================================"
echo "  CASE B: Mission DELETE → Execution + Clip CASCADE"
echo "============================================"
echo ""

# Create another mission for this test (invalid URL so it fails fast)
echo "6. Creating second Mission for cascade test..."
RESP2=$(curl -s -X POST "$API/missions" \
  -H "Content-Type: application/json" \
  --cookie "$COOKIE" \
  -d '{
    "projectId": "proj-123",
    "brief": {
      "url": "https://invalid-cascade-test.com/video",
      "niche": "technology",
      "count": 1,
      "duration_sec": 30,
      "schema_version": "1.0"
    },
    "executionPlan": {
      "schema_version": "1.0",
      "export_profile": { "format": "mp4" }
    }
  }')

MISSION_ID_2=$(echo "$RESP2" | jq -r '.mission.id')
echo "   Mission ID: $MISSION_ID_2"

echo "   Waiting for it to fail..."
for i in {1..20}; do
  STATUS2=$(curl -s "$API/executions/$MISSION_ID_2" --cookie "$COOKIE" | jq -r '.status')
  if [ "$STATUS2" == "FAILED" ]; then
    echo "   ✓ Mission FAILED"
    break
  fi
  sleep 2
done
echo ""

echo "7. BEFORE DELETE — Mission + Executions:"
run_node "
const { prisma } = require('./dist/db/client.js');
(async () => {
  const m = await prisma.mission.findUnique({
    where: { id: '$MISSION_ID_2' },
    include: { executions: { include: { clips: true } } }
  });
  console.log('   Mission: ' + m.id + ' (status=' + m.status + ')');
  console.log('   Executions: ' + m.executions.length);
  const totalClips = m.executions.reduce((acc, e) => acc + e.clips.length, 0);
  console.log('   Total Clips: ' + totalClips);
  process.exit(0);
})();
"
echo ""

echo "8. DELETING Mission: $MISSION_ID_2"
run_node "
const { prisma } = require('./dist/db/client.js');
prisma.mission.delete({ where: { id: '$MISSION_ID_2' } }).then(() => { console.log('   ✓ Mission deleted'); process.exit(0); });
"
echo ""

echo "9. AFTER DELETE — Verify all cascaded:"
run_node "
const { prisma } = require('./dist/db/client.js');
(async () => {
  const m = await prisma.mission.findUnique({ where: { id: '$MISSION_ID_2' } });
  const execs = await prisma.execution.findMany({ where: { missionId: '$MISSION_ID_2' } });
  const clips = await prisma.clip.findMany({ where: { execution: { missionId: '$MISSION_ID_2' } } });
  console.log('   Missions remaining: ' + (m ? 1 : 0) + ' (expected: 0)');
  console.log('   Executions remaining: ' + execs.length + ' (expected: 0)');
  console.log('   Clips remaining: ' + clips.length + ' (expected: 0)');
  if (!m && execs.length === 0 && clips.length === 0) {
    console.log('');
    console.log('   ✓ CASCADE verified: Mission + Executions + Clips all deleted');
  } else {
    console.log('');
    console.log('   ✗ CASCADE FAILED: Orphan records found!');
  }
  process.exit(0);
})();
"

echo ""
echo "============================================"
echo "  CASCADE Evidence Test COMPLETE"
echo "============================================"
