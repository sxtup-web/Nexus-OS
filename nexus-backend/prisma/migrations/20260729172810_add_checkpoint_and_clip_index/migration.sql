-- AlterTable
ALTER TABLE "Clip" ADD COLUMN     "clipIndex" INTEGER;

-- AlterTable
ALTER TABLE "Execution" ADD COLUMN     "checkpoint" JSONB;
