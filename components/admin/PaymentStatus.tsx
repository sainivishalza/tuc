"use client";

import { setPaymentStatus } from "@/lib/actions/work";
import { useRun } from "@/components/admin/useRun";
import { Card, inputClass, labelClass } from "@/components/admin/ui";

export default function PaymentStatus({ shipmentId, status }: { shipmentId: string; status: string }) {
  const { message, isPending, run } = useRun();
  return (
    <Card className="max-w-2xl">
      <label className={labelClass} htmlFor="payment-status">Payment from the customer (your own record). It saves as soon as you choose; the Save changes button below is not needed.</label>
      <select id="payment-status" defaultValue={status} disabled={isPending} onChange={(e) => { const value = e.target.value; run(async () => (await setPaymentStatus(shipmentId, value)).error ?? "Payment saved."); }} className={`${inputClass} max-w-xs`}>
        <option value="unpaid">Not recorded</option>
        <option value="part">Part paid</option>
        <option value="paid">Paid in full</option>
      </select>
      {message && <p role="status" className="mt-2 text-sm text-gray-700">{message}</p>}
    </Card>
  );
}
