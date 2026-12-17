-- Filet de sécurité : même si le code se trompe, PostgreSQL refuse l'incohérence.
-- Ces index uniques "partiels" (avec WHERE) n'existent pas dans schema.prisma :
-- Prisma 6 ne sait pas les décrire, ils sont donc écrits ici en SQL.

-- Nettoyage des données déjà incohérentes, sinon la création des index échouerait.
-- 1. Demandes restées en attente sur un créneau déjà attribué
UPDATE "Booking" b
SET "status" = 'REJECTED', "decidedAt" = CURRENT_TIMESTAMP
WHERE b."status" = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM "Booking" a
    WHERE a."slotId" = b."slotId" AND a."status" = 'ACCEPTED'
  );

-- 2. Doublons en attente : on garde la demande la plus ancienne
UPDATE "Booking" b
SET "status" = 'REJECTED', "decidedAt" = CURRENT_TIMESTAMP
WHERE b."status" = 'PENDING'
  AND EXISTS (
    SELECT 1 FROM "Booking" o
    WHERE o."slotId" = b."slotId"
      AND o."vesselId" = b."vesselId"
      AND o."status" = 'PENDING'
      AND (o."createdAt", o."id") < (b."createdAt", b."id")
  );

-- 3. Créneaux bloqués alors qu'aucune demande n'a été acceptée
UPDATE "Slot" s
SET "isAvailable" = true
WHERE s."isAvailable" = false
  AND NOT EXISTS (
    SELECT 1 FROM "Booking" a
    WHERE a."slotId" = s."id" AND a."status" = 'ACCEPTED'
  );

-- Une seule demande acceptée par créneau
CREATE UNIQUE INDEX "Booking_one_accepted_per_slot"
ON "Booking" ("slotId")
WHERE "status" = 'ACCEPTED';

-- Une seule demande active par navire et par créneau
CREATE UNIQUE INDEX "Booking_one_active_per_vessel_and_slot"
ON "Booking" ("vesselId", "slotId")
WHERE "status" IN ('PENDING', 'ACCEPTED');
