-- CreateTable
CREATE TABLE "Mission" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "missionBrief" JSONB,
    "executionPlan" JSONB,
    "activeExecutionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Mission_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey Mission -> Project
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ALTER Execution to ADD missionId (nullable first)
ALTER TABLE "Execution" ADD COLUMN "missionId" TEXT;

-- MIGRATION: Insert a Mission for each Execution, and set Execution.missionId
DO $$
DECLARE
    ex RECORD;
    new_mission_id TEXT;
BEGIN
    FOR ex IN SELECT * FROM "Execution" LOOP
        new_mission_id := gen_random_uuid()::TEXT;
        INSERT INTO "Mission" ("id", "projectId", "status", "missionBrief", "executionPlan", "activeExecutionId", "createdAt", "updatedAt")
        VALUES (new_mission_id, ex."projectId", ex."status", ex."missionBrief", ex."executionPlan", ex.id, ex."createdAt", ex."updatedAt");
        
        UPDATE "Execution" SET "missionId" = new_mission_id WHERE id = ex.id;
    END LOOP;
END $$;

-- DropForeignKey
ALTER TABLE "Execution" DROP CONSTRAINT "Execution_projectId_fkey";

-- AlterTable Execution: make missionId NOT NULL and drop old columns
ALTER TABLE "Execution" 
ALTER COLUMN "missionId" SET NOT NULL,
DROP COLUMN "executionPlan",
DROP COLUMN "missionBrief",
DROP COLUMN "niche",
DROP COLUMN "projectId",
ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "finishedAt" TIMESTAMP(3),
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "workerId" TEXT,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- AddForeignKey Execution -> Mission
ALTER TABLE "Execution" ADD CONSTRAINT "Execution_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
