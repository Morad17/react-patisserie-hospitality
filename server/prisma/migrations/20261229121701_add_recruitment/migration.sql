-- CreateEnum
CREATE TYPE "ApplicationStage" AS ENUM ('APPLIED', 'TRIAL_SHIFT', 'OFFER', 'HIRED', 'REJECTED');

-- CreateTable
CREATE TABLE "job_openings" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "role" "JobRole" NOT NULL,
    "employmentType" "EmploymentType" NOT NULL,
    "description" TEXT NOT NULL,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_openings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "openingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "message" TEXT,
    "cvFileName" TEXT,
    "cvMimeType" TEXT,
    "cvData" BYTEA,
    "stage" "ApplicationStage" NOT NULL DEFAULT 'APPLIED',
    "hiredUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_openings_venueId_idx" ON "job_openings"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "applications_hiredUserId_key" ON "applications"("hiredUserId");

-- CreateIndex
CREATE INDEX "applications_openingId_stage_idx" ON "applications"("openingId", "stage");

-- AddForeignKey
ALTER TABLE "job_openings" ADD CONSTRAINT "job_openings_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_openingId_fkey" FOREIGN KEY ("openingId") REFERENCES "job_openings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_hiredUserId_fkey" FOREIGN KEY ("hiredUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
