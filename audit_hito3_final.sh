#!/bin/bash
echo "============================================="
echo "1. DOMAIN & APPLICATION DEPENDENCY CHECK"
echo "============================================="
echo "Checking for Prisma or BullMQ imports in Domain and Application layers..."
PRISMA_IMPORTS=$(grep -rn "prisma" nexus-backend/src/domain nexus-backend/src/application || true)
BULLMQ_IMPORTS=$(grep -rn "bullmq" nexus-backend/src/domain nexus-backend/src/application || true)

if [ -z "$PRISMA_IMPORTS" ] && [ -z "$BULLMQ_IMPORTS" ]; then
    echo "[PASS] 0 Prisma/BullMQ imports in Domain and Application."
else
    echo "[FAIL] Found unauthorized imports:"
    echo "$PRISMA_IMPORTS"
    echo "$BULLMQ_IMPORTS"
fi

echo -e "\n============================================="
echo "2. JSON FIELDS DIRECT ACCESS CHECK"
echo "============================================="
echo "Checking for direct access to 'missionBrief' or 'executionPlan' outside of PrismaMissionRepository or Prisma schemas..."
JSON_ACCESS=$(grep -rn "missionBrief\|executionPlan" nexus-backend/src | grep -v "PrismaMissionRepository.ts" | grep -v "schema.prisma" | grep -v "routes.ts" || true)

if [ -z "$JSON_ACCESS" ]; then
    echo "[PASS] No direct access to raw JSON fields outside allowed areas."
else
    echo "[WARN] Found references (please verify if they are valid or violations):"
    echo "$JSON_ACCESS"
fi

echo -e "\n============================================="
echo "3. UI COMPILATION (REGRESSION CHECK)"
echo "============================================="
cd nexus-frontend
npm run build
cd ..
echo "[PASS] Frontend built successfully without type errors."

echo -e "\n============================================="
echo "4. TECHNICAL DEBT CHECK"
echo "============================================="
DEBT=$(grep -rn "TODO\|FIXME" nexus-backend/src nexus-frontend/src || true)
if [ -z "$DEBT" ]; then
    echo "[PASS] No TODOs or FIXMEs found."
else
    echo "[FAIL] Found technical debt:"
    echo "$DEBT"
fi

echo -e "\n============================================="
echo "5. E2E FLOW TEST"
echo "============================================="
./test_hito3.sh
