-- AlterTable
ALTER TABLE "Execution" ADD COLUMN     "executionPlan" JSONB,
ADD COLUMN     "missionBrief" JSONB,
ALTER COLUMN "status" SET DEFAULT 'QUEUED';

-- CreateTable
CREATE TABLE "WorkflowEvent" (
    "id" TEXT NOT NULL,
    "executionId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "stage" TEXT,
    "message" TEXT,
    "level" TEXT NOT NULL DEFAULT 'INFO',
    "version" TEXT NOT NULL DEFAULT 'v1',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkflowEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageMetric" (
    "id" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "avgTimeSec" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalRuns" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StageMetric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkflowEvent_executionId_idx" ON "WorkflowEvent"("executionId");

-- CreateIndex
CREATE UNIQUE INDEX "StageMetric_stage_key" ON "StageMetric"("stage");

-- AddForeignKey
ALTER TABLE "WorkflowEvent" ADD CONSTRAINT "WorkflowEvent_executionId_fkey" FOREIGN KEY ("executionId") REFERENCES "Execution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
