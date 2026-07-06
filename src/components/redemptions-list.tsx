"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Redemption = {
  id: string;
  date: string | null;
  status: string;
  customer: { name: string; phone: string } | null;
  reward: { name: string; points_cost: number } | null;
};

export function RedemptionsList() {
  const supabase = createClient();
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase
      .from("redemptions")
      .select("id, date, status, customer:customers(name, phone), reward:rewards(name, points_cost)")
      .order("date", { ascending: false });
    setRedemptions((data as unknown as Redemption[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch-on-mount, not a derived-state sync
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateStatus(id: string, status: "fulfilled" | "cancelled") {
    setUpdatingId(id);
    await supabase.from("redemptions").update({ status }).eq("id", id);
    await load();
    setUpdatingId(null);
  }

  if (loading) return <p className="text-sm text-gray-400">Loading…</p>;

  return (
    <div className="max-w-3xl rounded-lg border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
            <th className="px-4 py-2 font-medium">Date</th>
            <th className="px-4 py-2 font-medium">Customer</th>
            <th className="px-4 py-2 font-medium">Reward</th>
            <th className="px-4 py-2 font-medium">Status</th>
            <th className="px-4 py-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {redemptions.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-2 text-gray-500">
                {r.date ? new Date(r.date).toLocaleDateString() : "—"}
              </td>
              <td className="px-4 py-2">
                <p className="text-gray-900">{r.customer?.name ?? "—"}</p>
                <p className="text-xs text-gray-400">{r.customer?.phone}</p>
              </td>
              <td className="px-4 py-2">
                <p className="text-gray-900">{r.reward?.name ?? "—"}</p>
                <p className="text-xs text-gray-400">{r.reward?.points_cost} pts</p>
              </td>
              <td className="px-4 py-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${
                    r.status === "fulfilled"
                      ? "bg-green-100 text-green-700"
                      : r.status === "cancelled"
                        ? "bg-gray-100 text-gray-500"
                        : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {r.status}
                </span>
              </td>
              <td className="px-4 py-2">
                {r.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      disabled={updatingId === r.id}
                      onClick={() => updateStatus(r.id, "fulfilled")}
                      className="text-xs font-medium text-green-700 hover:text-green-800 disabled:opacity-40"
                    >
                      Fulfill
                    </button>
                    <button
                      disabled={updatingId === r.id}
                      onClick={() => updateStatus(r.id, "cancelled")}
                      className="text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-40"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
          {redemptions.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-4 text-center text-gray-400">
                No redemptions yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
