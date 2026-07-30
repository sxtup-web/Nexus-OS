#!/bin/bash
# stop_nexus.sh - Apaga toda la infraestructura de NEXUS STUDIO

cd "$(dirname "$0")/.."

echo "Apagando NEXUS STUDIO y guardando el estado..."
docker compose -f docker-compose.nexus.yml stop

echo "NEXUS STUDIO ha sido apagado de forma segura. Cero consumo de batería/RAM."
