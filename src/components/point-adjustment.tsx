"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Customer = {
  id: string;
  name: string;
  phone: string;
};

export function PointAdjustment() {
  const supabase = createClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [currentBalance, setCurrentBalance] = useState<number | null>(null);

  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logged, setLogged] = useState(false);

  // `results` is only rendered when showResults holds, so a short/absent
  // query doesn't need to actively clear it.
  const showResults = !selected && query.trim().length >= 2;

  useEffect(() => {
    if (!showResults) return;
    const handle = setTimeout(async () => {
      const q = query.trim();
      const { data } = await supabase
        .from("customers")
        .select("id, name, phone")
        .or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
        .order("name")
        .limit(8);
      setResults(data ?? []);
    }, 250);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResults, query]);

  async function refreshBalance(customerId: string) {
    const { data } = await supabase
      .from("loyalty_accounts")
      .select("points_balance")
      .eq("customer_id", customerId)
      .maybeSingle();
    setCurrentBalance(data?.points_balance ?? 0);
  }

  useEffect(() => {
    if (!selected) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch-on-select, not a derived-state sync
    refreshBalance(selected.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !points.trim() || !note.trim()) return;
    setSubmitting(true);
    setError(null);
    setLogged(false);

    // Goes through the adjust_loyalty_points RPC (not a raw insert into
    // loyalty_transactions) — it's the only path that both logs the audit
    // row and actually moves loyalty_accounts.points_balance atomically,
    // rejecting the call if it would take the balance negative.
    const { error } = await supabase.rpc("adjust_loyalty_points", {
      p_customer_id: selected.id,
      p_points: Number(points),
      p_note: note.trim(),
    });

    setSubmitting(false);

    if (error) {
      setError(error.message);
      return;
    }

    await refreshBalance(selected.id);
    setLogged(true);
    setPoints("");
    setNote("");
  }

  return (
    <div className="max-w-xl">
      {!selected && (
        <div>
          <input
            type="text"
            placeholder="Search customer by name or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {showResults && results.length > 0 && (
            <ul className="mt-2 divide-y divide-gray-100 rounded-md border border-gray-200">
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(c);
                      setQuery("");
                      setResults([]);
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50"
                  >
                    <span>{c.name}</span>
                    <span className="text-gray-400">{c.phone}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selected && (
        <form onSubmit={handleSubmit} className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{selected.name}</p>
              <p className="text-sm text-gray-500">
                Current balance: {currentBalance ?? "…"} pts
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setCurrentBalance(null);
                setLogged(false);
              }}
              className="text-sm font-medium text-blue-600 hover:text-blue-700"
            >
              Change
            </button>
          </div>

          <div className="mt-3 space-y-2">
            <input
              type="number"
              required
              placeholder="Points (use a negative number to deduct)"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <input
              type="text"
              required
              placeholder="Reason (required — this is the audit note)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {error && (
            <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}
          {logged && (
            <p className="mt-2 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
              Adjustment applied — balance now {currentBalance} pts.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-3 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Logging…" : "Log adjustment"}
          </button>
        </form>
      )}
    </div>
  );
}
