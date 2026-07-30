#!/bin/bash
# Nexus Studio Operational Restore Script
# Usage: ./restore.sh <timestamp>
# Example: ./restore.sh 20260729_193855
# Requires: docker, unzip

set -e

if [ -z "$1" ]; then
    echo "Usage: $0 <timestamp>"
    echo "Available backups in scripts/backups:"
    ls -1 scripts/backups | grep nexus_db | sed -E 's/nexus_db_(.*)\.sql/\1/' || echo "No backups found."
    exit 1
fi

TIMESTAMP=$1
BACKUP_DIR="scripts/backups"
DB_BACKUP_FILE="${BACKUP_DIR}/nexus_db_${TIMESTAMP}.sql"
SHARED_BACKUP_FILE="${BACKUP_DIR}/nexus_shared_${TIMESTAMP}.zip"

if [ ! -f "$DB_BACKUP_FILE" ]; then
    echo "ERROR: DB backup file not found: $DB_BACKUP_FILE"
    exit 1
fi

if [ ! -f "$SHARED_BACKUP_FILE" ]; then
    echo "ERROR: Shared backup file not found: $SHARED_BACKUP_FILE"
    exit 1
fi

echo "WARNING: This will DROP the current database and overwrite /shared!"
read -p "Are you sure you want to proceed? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "Restore aborted."
    exit 1
fi

echo "1. Restoring /shared directory..."
rm -rf shared/*
unzip -q $SHARED_BACKUP_FILE
echo "Shared volume restored."

echo "2. Restoring PostgreSQL database..."
# Terminate connections and drop/recreate DB
docker exec nexus-postgres psql -U nexus -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'nexusdb';"
docker exec nexus-postgres psql -U nexus -d postgres -c "DROP DATABASE nexusdb;"
docker exec nexus-postgres psql -U nexus -d postgres -c "CREATE DATABASE nexusdb;"
cat $DB_BACKUP_FILE | docker exec -i nexus-postgres psql -U nexus -d nexusdb
echo "Database restored."

echo "Restore complete!"
