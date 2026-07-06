"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
};

type Vehicle = {
  id: string;
  make: string | null;
  model: string | null;
  plate: string | null;
  year: number | null;
};

type ServiceRecord = {
  id: string;
  service_type: string;
  description: string | null;
  cost: number;
  date: string;
  vehicle_id: string | null;
};

type LoyaltyAccount = {
  points_balance: number;
  tier: string;
};

function vehicleLabel(v: Vehicle) {
  const parts = [v.year, v.make, v.model].filter(Boolean).join(" ");
  return parts ? `${parts}${v.plate ? ` — ${v.plate}` : ""}` : v.plate || "Vehicle";
}

export function CustomerLookup() {
  const supabase = createClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<Customer | null>(null);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loyalty, setLoyalty] = useState<LoyaltyAccount | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // `results` is only rendered when showResults holds, so a short/absent
  // query doesn't need to actively clear it.
  const showResults = !selected && query.trim().length >= 2;

  useEffect(() => {
    if (!showResults) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for the async search that follows
    setSearching(true);
    const handle = setTimeout(async () => {
      const q = query.trim();
      const { data } = await supabase
        .from("customers")
        .select("id, name, phone, email")
        .or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
        .order("name")
        .limit(8);
      setResults(data ?? []);
      setSearching(false);
    }, 250);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResults, query]);

  useEffect(() => {
    if (!selected) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for the async fetch that follows
    setLoadingDetail(true);
    Promise.all([
      supabase
        .from("vehicles")
        .select("id, make, model, plate, year")
        .eq("customer_id", selected.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("service_records")
        .select("id, service_type, description, cost, date, vehicle_id")
        .eq("customer_id", selected.id)
        .order("date", { ascending: false }),
      supabase
        .from("loyalty_accounts")
        .select("points_balance, tier")
        .eq("customer_id", selected.id)
        .maybeSingle(),
    ]).then(([vehiclesRes, servicesRes, loyaltyRes]) => {
      setVehicles(vehiclesRes.data ?? []);
      setServices(servicesRes.data ?? []);
      setLoyalty(loyaltyRes.data ?? { points_balance: 0, tier: "standard" });
      setLoadingDetail(false);
    });
  }, [selected, supabase]);

  return (
    <div className="max-w-3xl">
      {!selected && (
        <div>
          <input
            autoFocus
            type="text"
            placeholder="Search by name or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="block w-full max-w-md rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {searching && <p className="mt-1 text-xs text-gray-400">Searching…</p>}
          {!searching && showResults && results.length === 0 && (
            <p className="mt-2 text-sm text-gray-500">No matches.</p>
          )}
          {showResults && results.length > 0 && (
            <ul className="mt-2 max-w-md divide-y divide-gray-100 rounded-md border border-gray-200">
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(c)}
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
        <div>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setQuery("");
            }}
            className="mb-4 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            ← Back to search
          </button>

          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-gray-900">{selected.name}</h2>
                <p className="text-sm text-gray-500">{selected.phone}</p>
                {selected.email && <p className="text-sm text-gray-500">{selected.email}</p>}
              </div>
              {loyalty && (
                <div className="rounded-md bg-blue-50 px-3 py-2 text-right">
                  <p className="text-lg font-semibold text-blue-700">
                    {loyalty.points_balance} pts
                  </p>
                  <p className="text-xs capitalize text-blue-500">{loyalty.tier} tier</p>
                </div>
              )}
            </div>
          </div>

          {loadingDetail && <p className="mt-4 text-sm text-gray-400">Loading…</p>}

          {!loadingDetail && (
            <>
              <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-gray-900">Vehicles</h3>
                {vehicles.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">No vehicles on file.</p>
                ) : (
                  <ul className="mt-2 space-y-1 text-sm text-gray-700">
                    {vehicles.map((v) => (
                      <li key={v.id}>{vehicleLabel(v)}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-gray-900">Service history</h3>
                {services.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-500">No services logged yet.</p>
                ) : (
                  <table className="mt-2 w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-gray-400">
                        <th className="pb-1 font-medium">Date</th>
                        <th className="pb-1 font-medium">Service</th>
                        <th className="pb-1 font-medium">Vehicle</th>
                        <th className="pb-1 pr-0 text-right font-medium">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {services.map((s) => {
                        const vehicle = vehicles.find((v) => v.id === s.vehicle_id);
                        return (
                          <tr key={s.id}>
                            <td className="py-1.5 pr-2 text-gray-500">{s.date}</td>
                            <td className="py-1.5 pr-2">
                              <p className="text-gray-900">{s.service_type}</p>
                              {s.description && (
                                <p className="text-xs text-gray-400">{s.description}</p>
                              )}
                            </td>
                            <td className="py-1.5 pr-2 text-gray-500">
                              {vehicle ? vehicleLabel(vehicle) : "—"}
                            </td>
                            <td className="py-1.5 text-right text-gray-900">
                              AED {Number(s.cost).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
