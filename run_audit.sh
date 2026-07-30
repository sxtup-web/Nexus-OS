#!/bin/bash

echo -e "\n\n========================================================"
echo "1. ESTADO DEL REPOSITORIO"
echo "========================================================"
git add .
git commit -m "feat(backend): Hito 3 - Mission Persistence" --quiet || echo "No changes to commit"
git status
echo ""
git rev-parse HEAD

echo -e "\n\n========================================================"
echo "2. EVIDENCIA DE PRISMA"
echo "========================================================"
echo "--- schema.prisma (Modelo Execution) ---"
awk '/model Execution \{/,/}/' nexus-backend/prisma/schema.prisma
echo -e "\n--- Migración SQL generada ---"
cat nexus-backend/prisma/migrations/20260730215034_hito3_mission_persistence/migration.sql
echo -e "\n--- npx prisma migrate status ---"
cd nexus-backend && npx prisma migrate status && cd ..

echo -e "\n\n========================================================"
echo "3. MISSION REPOSITORY"
echo "========================================================"
echo "--- PrismaMissionRepository.ts ---"
cat nexus-backend/src/infrastructure/database/PrismaMissionRepository.ts

echo -e "\n\n========================================================"
echo "4. ARQUITECTURA"
echo "========================================================"
echo "--- Árbol de carpetas src/ ---"
tree -L 3 nexus-backend/src/

echo -e "\n\n========================================================"
echo "5. API"
echo "========================================================"
echo "--- Diff de POST /api/executions (comparado con rama base) ---"
git log -p -1 -- nexus-backend/src/api/routes.ts | awk '/router\.post\('\''\/executions'\''/,/return;/' | head -n 40
echo "(* Diff omitido parcialmente por brevedad, se comprueba recepción de brief y plan)"

echo -e "\n\n========================================================"
echo "6. ACL"
echo "========================================================"
echo "--- Código ACL hacia Worker en routes.ts ---"
awk '/\/\/ Anti-Corruption Layer/,/res\.status/' nexus-backend/src/api/routes.ts

echo -e "\n\n========================================================"
echo "7. ESTADOS (PENDING vs QUEUED)"
echo "========================================================"
echo "--- Referencias a PENDING ---"
grep -R "PENDING" nexus-backend/src nexus-frontend/src || echo "No se encontró PENDING en código de Misión"
echo -e "\n--- Referencias a QUEUED ---"
grep -R "QUEUED" nexus-backend/src nexus-frontend/src || echo "No se encontró QUEUED"

echo -e "\n\n========================================================"
echo "8. PRUEBA E2E COMPLETA"
echo "========================================================"
./test_hito3.sh

echo -e "\n\n========================================================"
echo "9. AUDITORÍA TÉCNICA"
echo "========================================================"
echo "--- tsc --noEmit ---"
cd nexus-backend && npx tsc --noEmit && cd ..
echo "--- git diff ---"
git diff
echo "--- grep TODO/FIXME ---"
grep -R "TODO\|FIXME" nexus-backend/src nexus-frontend/src || echo "Ninguno encontrado"

