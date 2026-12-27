"use client";

import { useState, useTransition } from "react";
import { orderAgain } from "@/lib/actions/reorder";

export default function OrderAgain({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  if (message) return <span role="status" className="text-xs">{message}</span>;
  return <button type="button" disabled={isPending} onClick={() => startTransition(async () => setMessage((await orderAgain(id)).message))} className="text-xs font-semibold underline">Order again</button>;
}
