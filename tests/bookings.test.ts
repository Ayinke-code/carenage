import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { decideBooking, requestBooking } from "../lib/bookings";
import { prisma } from "../lib/prisma";

// Tests d'intégration : ils tournent sur un vrai PostgreSQL, car les verrous
// et les contraintes ne peuvent pas être vérifiés avec une fausse base.

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

let ownerId: string;
let managerId: string;
let shipyardId: string;
let ferryId: string;
let cargoId: string;
let slotId: string;

async function createVessel(name: string, lengthM = 150) {
  const vessel = await prisma.vessel.create({
    data: { ownerId, name, type: "Ferry", lengthM, draftM: 6 },
  });
  return vessel.id;
}

async function createSlot(start: number, end: number) {
  const slot = await prisma.slot.create({
    data: { shipyardId, startDate: inDays(start), endDate: inDays(end) },
  });
  return slot.id;
}

async function createBooking(vesselId: string, onSlotId = slotId) {
  const booking = await prisma.booking.create({ data: { vesselId, slotId: onSlotId } });
  return booking.id;
}

const request = (vesselId: string, onSlotId = slotId) =>
  requestBooking({ ownerId, vesselId, slotId: onSlotId });
const decide = (bookingId: string, decision: "ACCEPTED" | "REJECTED") =>
  decideBooking({ managerId, bookingId, decision });
const statusOf = async (id: string) =>
  (await prisma.booking.findUniqueOrThrow({ where: { id } })).status;
const isAvailable = async (id = slotId) =>
  (await prisma.slot.findUniqueOrThrow({ where: { id } })).isAvailable;

beforeEach(async () => {
  await prisma.user.deleteMany(); // le reste est supprimé en cascade
  const owner = await prisma.user.create({
    data: { email: "owner@carenage.test", name: "Armateur", role: "OWNER", passwordHash: "x" },
  });
  const manager = await prisma.user.create({
    data: { email: "yard@carenage.test", name: "Chantier", role: "SHIPYARD", passwordHash: "x" },
  });
  ownerId = owner.id;
  managerId = manager.id;
  const shipyard = await prisma.shipyard.create({
    data: { managerId, name: "Chantier", port: "Brest", maxLengthM: 200, maxDraftM: 8 },
  });
  shipyardId = shipyard.id;
  ferryId = await createVessel("Ferry");
  cargoId = await createVessel("Cargo");
  slotId = await createSlot(10, 20);
});

afterAll(() => prisma.$disconnect());

describe("demander un créneau", () => {
  it("crée une demande en attente", async () => {
    expect(await request(ferryId)).toEqual({ ok: true });
    expect(await prisma.booking.count({ where: { status: "PENDING" } })).toBe(1);
  });

  it("refuse le navire d'un autre armateur", async () => {
    const result = await requestBooking({ ownerId: "autre", vesselId: ferryId, slotId });
    expect(result).toMatchObject({ ok: false, error: "Navire introuvable." });
  });

  it("refuse un navire trop grand", async () => {
    expect((await request(await createVessel("Géant", 300))).ok).toBe(false);
  });

  it("refuse un créneau passé", async () => {
    expect((await request(ferryId, await createSlot(-10, -5))).ok).toBe(false);
  });

  it("refuse si le navire est déjà accepté ailleurs aux mêmes dates", async () => {
    await decide(await createBooking(ferryId), "ACCEPTED");
    expect((await request(ferryId, await createSlot(15, 25))).ok).toBe(false);
    expect((await request(ferryId, await createSlot(30, 40))).ok).toBe(true);
  });

  it("permet de redemander après un refus", async () => {
    await decide(await createBooking(ferryId), "REJECTED");
    expect((await request(ferryId)).ok).toBe(true);
  });
});

describe("décider d'une demande", () => {
  it("accepter bloque le créneau et refuse les autres demandes", async () => {
    const ferry = await createBooking(ferryId);
    const cargo = await createBooking(cargoId);
    expect(await decide(ferry, "ACCEPTED")).toEqual({ ok: true });
    expect(await statusOf(ferry)).toBe("ACCEPTED");
    expect(await statusOf(cargo)).toBe("REJECTED");
    expect(await isAvailable()).toBe(false);
  });

  it("refuser laisse le créneau libre", async () => {
    await decide(await createBooking(ferryId), "REJECTED");
    expect(await isAvailable()).toBe(true);
  });

  it("empêche un autre chantier de décider", async () => {
    const booking = await createBooking(ferryId);
    const result = await decideBooking({
      managerId: "autre", bookingId: booking, decision: "ACCEPTED",
    });
    expect(result.ok).toBe(false);
    expect(await statusOf(booking)).toBe("PENDING");
  });
});

describe("accès concurrents", () => {
  // Une course ne se produit pas à chaque fois : on la rejoue plusieurs fois
  const ROUNDS = 20;
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const reset = async () => {
    await prisma.booking.deleteMany();
    await prisma.slot.updateMany({ data: { isAvailable: true } });
  };

  it("8 demandes identiques simultanées : une seule est créée", async () => {
    for (let i = 0; i < ROUNDS; i++) {
      await reset();
      const results = await Promise.all(Array.from({ length: 8 }, () => request(ferryId)));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await prisma.booking.count()).toBe(1);
    }
  });

  it("accepter deux demandes du même créneau : une seule passe", async () => {
    for (let i = 0; i < ROUNDS; i++) {
      await reset();
      const ids = [await createBooking(ferryId), await createBooking(cargoId)];
      const results = await Promise.all(ids.map((id) => decide(id, "ACCEPTED")));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await prisma.booking.count({ where: { status: "ACCEPTED" } })).toBe(1);
    }
  });

  it("accepter et refuser en même temps : statut et créneau restent cohérents", async () => {
    for (let i = 0; i < ROUNDS; i++) {
      await reset();
      const id = await createBooking(ferryId);
      const results = await Promise.all([
        decide(id, "ACCEPTED"),
        wait(i % 5).then(() => decide(id, "REJECTED")),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(await isAvailable()).toBe((await statusOf(id)) === "REJECTED");
    }
  });

  it("demander pendant une acceptation : aucune demande ne reste bloquée", async () => {
    for (let i = 0; i < ROUNDS; i++) {
      await reset();
      const id = await createBooking(ferryId);
      await Promise.all([
        decide(id, "ACCEPTED"),
        wait(i % 5).then(() => request(cargoId)),
      ]);
      expect(await statusOf(id)).toBe("ACCEPTED");
      expect(await prisma.booking.count({ where: { status: "PENDING" } })).toBe(0);
    }
  });

  it("même navire sur deux créneaux qui se chevauchent : un seul accepté", async () => {
    const otherSlotId = await createSlot(15, 25);
    for (let i = 0; i < ROUNDS; i++) {
      await reset();
      const ids = [await createBooking(ferryId), await createBooking(ferryId, otherSlotId)];
      const results = await Promise.all(ids.map((id) => decide(id, "ACCEPTED")));
      expect(results.filter((r) => r.ok)).toHaveLength(1);
    }
  });
});

describe("contraintes de la base", () => {
  it("PostgreSQL refuse un doublon même sans passer par le code métier", async () => {
    await createBooking(ferryId);
    await expect(createBooking(ferryId)).rejects.toMatchObject({ code: "P2002" });
  });

  it("PostgreSQL refuse deux demandes acceptées sur un créneau", async () => {
    const accepted = (vesselId: string) =>
      prisma.booking.create({ data: { vesselId, slotId, status: "ACCEPTED" } });
    await accepted(ferryId);
    await expect(accepted(cargoId)).rejects.toMatchObject({ code: "P2002" });
  });
});
