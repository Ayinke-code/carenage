// Règles métier "pures" : pas de base de données, donc faciles à tester.

type Dimensions = { lengthM: number; draftM: number };
type DockLimits = { maxLengthM: number; maxDraftM: number };
type Period = { startDate: Date; endDate: Date };

/** Le navire tient-il dans le dock du chantier ? */
export function fitsInDock(vessel: Dimensions, dock: DockLimits): boolean {
  return vessel.lengthM <= dock.maxLengthM && vessel.draftM <= dock.maxDraftM;
}

/** Un créneau est réservable tant qu'il n'a pas commencé. */
export function isUpcoming(slot: Period, now: Date = new Date()): boolean {
  return slot.startDate > now;
}

/**
 * Deux périodes se chevauchent-elles ?
 * Le dernier jour est occupé : un créneau qui finit le 10 et un autre
 * qui commence le 10 se chevauchent.
 */
export function overlaps(a: Period, b: Period): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** Les créneaux sont des jours entiers stockés en UTC : on les affiche donc en UTC. */
export function formatPeriod({ startDate, endDate }: Period): string {
  const format = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "UTC" });
  return `${format(startDate)} → ${format(endDate)}`;
}
