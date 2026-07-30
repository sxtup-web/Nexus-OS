/*
  Warnings:

  - You are about to drop the column `edges` on the `WorkflowTemplate` table. All the data in the column will be lost.
  - You are about to drop the column `nodes` on the `WorkflowTemplate` table. All the data in the column will be lost.
  - Added the required column `config` to the `WorkflowTemplate` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `WorkflowTemplate` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "WorkflowTemplate" DROP COLUMN "edges",
DROP COLUMN "nodes",
ADD COLUMN     "config" JSONB NOT NULL,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;
