-- AlterEnum
ALTER TYPE "SectionMode" ADD VALUE 'CHAT';

-- AlterTable
ALTER TABLE "Section" ADD COLUMN     "chat" JSONB NOT NULL DEFAULT '[]';
