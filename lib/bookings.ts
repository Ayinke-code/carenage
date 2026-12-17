import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { fitsInDock, isUpcoming, overlaps } from "./rules";

export type Result = { ok: true } | { ok: false; error: string };
export type Decision = "ACCEPTED" | "REJECTED";

const fail = (error: string): Result => ({ ok: false, error });

/*
 * ACCÈS CONCURRENTS
 * "FOR UPDATE" pose un verrou sur une ligne jusqu'à la fin de la transaction :
 * si deux personnes agissent sur le même créneau, la seconde attend que la
 * première ait fini, puis lit l'état à jour.
 *
 * On verrouille toujours dans le même ordre (créneau, puis navire), sinon deux
 * transactions pourraient s'attendre mutuellement (interblocage, ou "deadlock").
 */
async function lockSlot(tx: Prisma.TransactionClient, slotId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Slot" WHERE "id" = ${slotId} FOR UPDATE`;
}

async function lockVessel(tx: Prisma.TransactionClient, vesselId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Vessel" WHERE "id" = ${vesselId} FOR UPDATE`;
}

/** Le navire a-t-il déjà une réservation acceptée sur ces dates ? */
async function isVesselBusy(
  tx: Prisma.TransactionClient,
  vesselId: string,
  period: { startDate: Date; endDate: Date }
) {
  const accepted = await tx.booking.findMany({
    where: { vesselId, status: "ACCEPTED" },
    include: { slot: true },
  });
  return accepted.some((b) => overlaps(b.slot, period));
}

/** Un armateur demande un créneau pour l'un de ses navires. */
export async function requestBooking(input: {
  ownerId: string;
  vesselId: string;
  slotId: string;
  message?: string;
}): Promise<Result> {
  const { ownerId, vesselId, slotId, message } = input;

  return prisma.$transaction(async (tx) => {
    await lockSlot(tx, slotId);

    const vessel = await tx.vessel.findFirst({ where: { id: vesselId, ownerId } });
    if (!vessel) return fail("Navire introuvable.");

    const slot = await tx.slot.findUnique({
      where: { id: slotId },
      include: { shipyard: true },
    });
    if (!slot || !slot.isAvailable || !isUpcoming(slot)) {
      return fail("Ce créneau n'est plus disponible.");
    }
    if (!fitsInDock(vessel, slot.shipyard)) {
      return fail("Ce navire est incompatible avec les dimensions du dock.");
    }

    const existing = await tx.booking.findFirst({
      where: { vesselId, slotId, status: { in: ["PENDING", "ACCEPTED"] } },
    });
    if (existing) return fail("Une demande existe déjà pour ce navire et ce créneau.");

    if (await isVesselBusy(tx, vesselId, slot)) {
      return fail("Ce navire a déjà une réservation acceptée sur ces dates.");
    }

    await tx.booking.create({ data: { vesselId, slotId, message: message || null } });
    return { ok: true };
  });
}

/** Le chantier accepte ou refuse une demande. */
export async function decideBooking(input: {
  managerId: string;
  bookingId: string;
  decision: Decision;
}): Promise<Result> {
  const { managerId, bookingId, decision } = input;

  return prisma.$transaction(async (tx) => {
    // La demande doit concerner un chantier géré par cet utilisateur
    const target = await tx.booking.findFirst({
      where: { id: bookingId, slot: { shipyard: { managerId } } },
    });
    if (!target) return fail("Demande introuvable.");

    await lockSlot(tx, target.slotId);

    // Relecture APRÈS le verrou : le statut a pu changer pendant l'attente
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { slot: true },
    });
    if (booking?.status !== "PENDING") return fail("Cette demande a déjà été traitée.");

    const decidedAt = new Date();

    if (decision === "ACCEPTED") {
      if (!booking.slot.isAvailable || !isUpcoming(booking.slot, decidedAt)) {
        return fail("Ce créneau n'est plus disponible.");
      }

      await lockVessel(tx, booking.vesselId);
      if (await isVesselBusy(tx, booking.vesselId, booking.slot)) {
        return fail("Ce navire a déjà une réservation acceptée sur ces dates.");
      }

      await tx.slot.update({ where: { id: booking.slotId }, data: { isAvailable: false } });

      // Les autres demandes en attente sur ce créneau sont refusées
      await tx.booking.updateMany({
        where: { slotId: booking.slotId, status: "PENDING", id: { not: booking.id } },
        data: { status: "REJECTED", decidedAt },
      });
    }

    await tx.booking.update({
      where: { id: booking.id },
      data: { status: decision, decidedAt },
    });
    return { ok: true };
  });
}
