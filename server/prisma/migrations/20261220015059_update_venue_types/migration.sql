/*
  Warnings:

  - The values [BAKEHOUSE,SHOPFRONT] on the enum `VenueType` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "VenueType_new" AS ENUM ('PATISSERIE', 'KIOSK');
ALTER TABLE "venues" ALTER COLUMN "type" TYPE "VenueType_new" USING ("type"::text::"VenueType_new");
ALTER TYPE "VenueType" RENAME TO "VenueType_old";
ALTER TYPE "VenueType_new" RENAME TO "VenueType";
DROP TYPE "public"."VenueType_old";
COMMIT;
