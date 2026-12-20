-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'MANAGER', 'STAFF');

-- CreateTable
CREATE TABLE "venue_members" (
    "id" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,

    CONSTRAINT "venue_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "venue_members_venueId_idx" ON "venue_members"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "venue_members_userId_venueId_key" ON "venue_members"("userId", "venueId");

-- AddForeignKey
ALTER TABLE "venue_members" ADD CONSTRAINT "venue_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_members" ADD CONSTRAINT "venue_members_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE;
