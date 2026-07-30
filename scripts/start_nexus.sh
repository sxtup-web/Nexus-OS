#!/bin/bash
# start_nexus.sh - Levanta la infraestructura base de NEXUS STUDIO

cd "$(dirname "$0")/.."

echo "Iniciando NEXUS STUDIO Core..."
docker compose up -d nexus-postgres nexus-redis nexus-backend

echo "NEXUS Core iniciado."
echo "La Interfaz UI estará disponible pronto. Los servicios pesados (Worker/Prep/Brain) están apagados hasta que los actives desde la UI."
