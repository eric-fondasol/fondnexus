-- CreateEnum
CREATE TYPE "SectionMode" AS ENUM ('AI', 'MANUAL');

-- DropForeignKey
ALTER TABLE "Question" DROP CONSTRAINT "Question_documentId_fkey";

-- AlterTable
ALTER TABLE "Document" DROP COLUMN "content",
DROP COLUMN "docType",
DROP COLUMN "status",
ADD COLUMN     "missionType" TEXT NOT NULL DEFAULT 'G2-AVP',
ADD COLUMN     "norms" JSONB NOT NULL DEFAULT '[]',
ALTER COLUMN "brief" SET DEFAULT '';

-- DropTable
DROP TABLE "Question";

-- DropEnum
DROP TYPE "DocumentStatus";

-- CreateTable
CREATE TABLE "Section" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "mode" "SectionMode" NOT NULL DEFAULT 'AI',
    "notes" TEXT NOT NULL DEFAULT '',
    "content" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Section_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Section_documentId_position_idx" ON "Section"("documentId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Section_documentId_key_key" ON "Section"("documentId", "key");

-- AddForeignKey
ALTER TABLE "Section" ADD CONSTRAINT "Section_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

