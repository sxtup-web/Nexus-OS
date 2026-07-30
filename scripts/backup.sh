#!/bin/bash
# Nexus Studio Operational Backup Script
# Usage: ./backup.sh
# Requires: docker, zip

set -e

BACKUP_DIR="scripts/backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DB_BACKUP_FILE="${BACKUP_DIR}/nexus_db_${TIMESTAMP}.sql"
SHARED_BACKUP_FILE="${BACKUP_DIR}/nexus_shared_${TIMESTAMP}.zip"

mkdir -p $BACKUP_DIR

echo "Starting Operational Backup at $TIMESTAMP"

# 1. Database Backup
echo "Dumping PostgreSQL database..."
if docker exec nexus-postgres pg_isready -U nexus > /dev/null 2>&1; then
    docker exec nexus-postgres pg_dump -U nexus nexusdb > $DB_BACKUP_FILE
    echo "Database backed up successfully to $DB_BACKUP_FILE"
else
    echo "ERROR: PostgreSQL container is not running or not ready."
    exit 1
fi

# 2. Shared Volume Backup (Clips, Audio, Scripts)
echo "Archiving /shared directory..."
if [ -d "shared" ]; then
    zip -r -q $SHARED_BACKUP_FILE shared/
    echo "Shared volume archived successfully to $SHARED_BACKUP_FILE"
else
    echo "WARNING: /shared directory not found on host."
fi

echo "Backup complete!"
echo "To restore DB: cat $DB_BACKUP_FILE | docker exec -i nexus-postgres psql -U nexus -d nexusdb"
echo "To restore Files: unzip $SHARED_BACKUP_FILE"
