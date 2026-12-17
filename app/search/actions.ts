"use server";

import { redirect } from "next/navigation";
import { requestBooking } from "@/lib/bookings";
import { requireRole } from "@/lib/session";

export type RequestState = { error?: string } | undefined;

export async function requestBookingAction(
  _prev: RequestState,
  formData: FormData
): Promise<RequestState> {
  const session = await requireRole("OWNER");

  const result = await requestBooking({
    ownerId: session.userId,
    vesselId: String(formData.get("vesselId") ?? ""),
    slotId: String(formData.get("slotId") ?? ""),
    message: String(formData.get("message") ?? "").trim(),
  });
  if (!result.ok) return { error: result.error };

  redirect("/bookings");
}
