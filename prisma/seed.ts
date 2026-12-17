import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";

// Dates calculées à partir d'aujourd'hui : la démo a toujours des créneaux à venir
function inDays(days: number) {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

async function main() {
  // On repart d'une base propre à chaque exécution
  await prisma.booking.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.shipyard.deleteMany();
  await prisma.vessel.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("carenage123", 10);

  const owner = await prisma.user.create({
    data: { email: "armateur@carenage.test", name: "Marc Lefèvre", role: "OWNER", passwordHash },
  });
  const yardManager = await prisma.user.create({
    data: { email: "chantier@carenage.test", name: "Claire Dubois", role: "SHIPYARD", passwordHash },
  });
  await prisma.user.create({
    data: { email: "admin@carenage.test", name: "Administrateur", role: "ADMIN", passwordHash },
  });

  const ferry = await prisma.vessel.create({
    data: { ownerId: owner.id, name: "Ferry Atlantique", type: "Ferry", lengthM: 150, draftM: 6.5 },
  });
  await prisma.vessel.create({
    data: { ownerId: owner.id, name: "Container Aurora", type: "Porte-conteneurs", lengthM: 300, draftM: 13 },
  });

  const nantes = await prisma.shipyard.create({
    data: {
      managerId: yardManager.id,
      name: "Chantier Naval de Loire",
      port: "Saint-Nazaire",
      country: "France",
      maxLengthM: 200,
      maxDraftM: 8,
      services: ["Sablage", "Peinture antifouling", "Hélices"],
    },
  });
  const marseille = await prisma.shipyard.create({
    data: {
      managerId: yardManager.id,
      name: "Chantier Méditerranée",
      port: "Marseille",
      country: "France",
      maxLengthM: 350,
      maxDraftM: 14,
      services: ["Sablage", "Peinture antifouling", "Inspection de coque"],
    },
  });

  const slot1 = await prisma.slot.create({
    data: { shipyardId: nantes.id, dockName: "Cale 1", startDate: inDays(30), endDate: inDays(39) },
  });
  await prisma.slot.create({
    data: { shipyardId: nantes.id, dockName: "Cale 1", startDate: inDays(60), endDate: inDays(71) },
  });
  await prisma.slot.create({
    data: { shipyardId: marseille.id, dockName: "Bassin A", startDate: inDays(45), endDate: inDays(58) },
  });

  await prisma.booking.create({
    data: { vesselId: ferry.id, slotId: slot1.id, message: "Carénage annuel avant la saison." },
  });

  console.log("Seed terminé.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());