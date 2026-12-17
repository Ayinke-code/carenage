"use client";

import { useActionState } from "react";
import { decideBookingAction } from "./actions";

export default function DecisionForm({
  bookingId,
  canDecide,
}: {
  bookingId: string;
  canDecide: boolean;
}) {
  const [state, action, pending] = useActionState(decideBookingAction, undefined);

  return (
    <>
      {state?.error && (
        <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>
      )}
      {canDecide && (
        <form action={action} className="mt-3 flex gap-2">
          <input type="hidden" name="bookingId" value={bookingId} />
          <button name="decision" value="ACCEPTED" disabled={pending}
            className="rounded bg-green-700 px-3 py-1 text-sm text-white disabled:opacity-50">
            Accepter
          </button>
          <button name="decision" value="REJECTED" disabled={pending}
            className="rounded bg-red-700 px-3 py-1 text-sm text-white disabled:opacity-50">
            Refuser
          </button>
        </form>
      )}
    </>
  );
}
