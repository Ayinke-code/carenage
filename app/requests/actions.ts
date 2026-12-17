"use server";

import { revalidatePath } from "next/cache";
import { decideBooking } from "@/lib/bookings";
import { requireRole } from "@/lib/session";

export type DecisionState = { error?: string } | undefined;

export async function decideBookingAction(
  _prev: DecisionState,
  formData: FormData
): Promise<DecisionState> {
  const session = await requireRole("SHIPYARD");

  const decision = String(formData.get("decision") ?? "");
  if (decision !== "ACCEPTED" && decision !== "REJECTED") {
    return { error: "Décision invalide." };
  }

  const result = await decideBooking({
    managerId: session.userId,
    bookingId: String(formData.get("bookingId") ?? ""),
    decision,
  });

  revalidatePath("/requests");
  return result.ok ? undefined : { error: result.error };
}
