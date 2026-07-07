"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { QrScanButton } from "@/components/qr-scan-button";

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

type SuccessInfo = {
  serviceType: string;
  customerName: string;
  pointsEarned: number;
  newBalance: number;
  tier: string;
};

const SERVICE_TYPE_OPTIONS = [
  "Oil Change",
  "Tire Rotation",
  "Brake Service",
  "Full Detailing",
  "Exterior Wash",
  "AC Service",
  "Battery Replacement",
  "Inspection",
];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function vehicleLabel(v: Vehicle) {
  const parts = [v.year, v.make, v.model].filter(Boolean).join(" ");
  return parts ? `${parts}${v.plate ? ` — ${v.plate}` : ""}` : v.plate || "Vehicle";
}

export function ServiceEntryForm({ staffId }: { staffId: string }) {
  const supabase = createClient();
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Customer search / selection
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  // Inline add-customer
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");

  // Vehicles
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("");
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [newVehicleMake, setNewVehicleMake] = useState("");
  const [newVehicleModel, setNewVehicleModel] = useState("");
  const [newVehiclePlate, setNewVehiclePlate] = useState("");
  const [newVehicleYear, setNewVehicleYear] = useState("");

  // Service fields
  const [serviceType, setServiceType] = useState("");
  const [description, setDescription] = useState("");
  const [cost, setCost] = useState("");
  const [date, setDate] = useState(today());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<SuccessInfo | null>(null);

  // Debounced customer search — `results` is only ever displayed when this
  // condition holds (see `showResults` below), so a short/absent query
  // doesn't need to actively clear it.
  const showResults = !selectedCustomer && query.trim().length >= 2;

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

  // Load vehicles when a customer is selected. Clearing `vehicles` when a
  // customer is deselected happens at the call sites (Change button,
  // resetAll) rather than here.
  useEffect(() => {
    if (!selectedCustomer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading flag for the async fetch that follows
    setLoadingVehicles(true);
    supabase
      .from("vehicles")
      .select("id, make, model, plate, year")
      .eq("customer_id", selectedCustomer.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setVehicles(data ?? []);
        setSelectedVehicleId(data && data.length > 0 ? data[0].id : "");
        setAddingVehicle(!data || data.length === 0);
        setLoadingVehicles(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCustomer]);

  function resetForCustomer(customer: Customer) {
    setSelectedCustomer(customer);
    setQuery("");
    setResults([]);
    setAddingCustomer(false);
  }

  function resetAll() {
    setSelectedCustomer(null);
    setQuery("");
    setResults([]);
    setAddingCustomer(false);
    setNewCustomerName("");
    setNewCustomerPhone("");
    setNewCustomerEmail("");
    setVehicles([]);
    setSelectedVehicleId("");
    setAddingVehicle(false);
    setNewVehicleMake("");
    setNewVehicleModel("");
    setNewVehiclePlate("");
    setNewVehicleYear("");
    setServiceType("");
    setDescription("");
    setCost("");
    setDate(today());
    searchInputRef.current?.focus();
  }

  const canSubmit =
    !submitting &&
    ((selectedCustomer && !addingCustomer) ||
      (addingCustomer && newCustomerName.trim() && newCustomerPhone.trim())) &&
    ((selectedVehicleId && !addingVehicle) ||
      (addingVehicle && (newVehicleMake.trim() || newVehicleModel.trim() || newVehiclePlate.trim()))) &&
    serviceType.trim() &&
    cost.trim() &&
    !Number.isNaN(Number(cost)) &&
    Number(cost) > 0 &&
    date;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!canSubmit) return;
    setSubmitting(true);

    try {
      // 1. Resolve customer
      let customerId = selectedCustomer?.id;
      let customerName = selectedCustomer?.name ?? "";

      if (addingCustomer) {
        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert({
            name: newCustomerName.trim(),
            phone: newCustomerPhone.trim(),
            email: newCustomerEmail.trim() || null,
          })
          .select("id, name")
          .single();

        if (customerError) {
          throw new Error(
            customerError.code === "23505"
              ? "A customer with that phone number already exists — search for them instead."
              : customerError.message
          );
        }
        customerId = newCustomer.id;
        customerName = newCustomer.name;
      }

      if (!customerId) throw new Error("Select or add a customer first.");

      // 2. Resolve vehicle
      let vehicleId = selectedVehicleId || undefined;

      if (addingVehicle) {
        const { data: newVehicle, error: vehicleError } = await supabase
          .from("vehicles")
          .insert({
            customer_id: customerId,
            make: newVehicleMake.trim() || null,
            model: newVehicleModel.trim() || null,
            plate: newVehiclePlate.trim() || null,
            year: newVehicleYear ? Number(newVehicleYear) : null,
          })
          .select("id")
          .single();

        if (vehicleError) throw new Error(vehicleError.message);
        vehicleId = newVehicle.id;
      }

      if (!vehicleId) throw new Error("Select or add a vehicle first.");

      // 3. Insert the service record — the backend trigger awards points.
      const { data: newService, error: serviceError } = await supabase
        .from("service_records")
        .insert({
          customer_id: customerId,
          vehicle_id: vehicleId,
          service_type: serviceType.trim(),
          description: description.trim() || null,
          cost: Number(cost),
          date,
          entered_by: staffId,
          source: "manual",
        })
        .select("id")
        .single();

      if (serviceError) throw new Error(serviceError.message);

      // 4. Read back what the trigger actually did — never compute client-side.
      const [{ data: earnRow }, { data: account }] = await Promise.all([
        supabase
          .from("loyalty_transactions")
          .select("points")
          .eq("related_service_id", newService.id)
          .eq("type", "earn")
          .maybeSingle(),
        supabase
          .from("loyalty_accounts")
          .select("points_balance, tier")
          .eq("customer_id", customerId)
          .single(),
      ]);

      setSuccess({
        serviceType: serviceType.trim(),
        customerName,
        pointsEarned: earnRow?.points ?? 0,
        newBalance: account?.points_balance ?? 0,
        tier: account?.tier ?? "standard",
      });

      resetAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-xl">
      {success && (
        <div className="mb-6 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <p className="font-medium">
            Logged {success.serviceType} for {success.customerName}.
          </p>
          <p className="mt-1">
            +{success.pointsEarned} pts earned — new balance{" "}
            <span className="font-semibold">{success.newBalance} pts</span>{" "}
            <span className="capitalize">({success.tier})</span>.
          </p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Customer */}
        <section className="rounded-lg border border-gray-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-gray-900">Customer</h2>

          {!selectedCustomer && !addingCustomer && (
            <div className="mt-2">
              <input
                ref={searchInputRef}
                autoFocus
                type="text"
                placeholder="Search by name or phone…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <QrScanButton onCustomerFound={resetForCustomer} />
              {searching && <p className="mt-1 text-xs text-gray-400">Searching…</p>}
              {!searching && showResults && results.length === 0 && (
                <p className="mt-2 text-sm text-gray-500">
                  No matches.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCustomer(true);
                      setNewCustomerName("");
                      setNewCustomerPhone("");
                    }}
                    className="font-medium text-blue-600 hover:text-blue-700"
                  >
                    Add new customer
                  </button>
                </p>
              )}
              {showResults && results.length > 0 && (
                <ul className="mt-2 divide-y divide-gray-100 rounded-md border border-gray-200">
                  {results.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => resetForCustomer(c)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-gray-50"
                      >
                        <span>{c.name}</span>
                        <span className="text-gray-400">{c.phone}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {query.trim().length < 2 && (
                <button
                  type="button"
                  onClick={() => setAddingCustomer(true)}
                  className="mt-2 text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  + Add new customer
                </button>
              )}
            </div>
          )}

          {addingCustomer && (
            <div className="mt-2 space-y-2">
              <input
                type="text"
                placeholder="Full name"
                autoFocus
                value={newCustomerName}
                onChange={(e) => setNewCustomerName(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                type="tel"
                placeholder="Phone"
                value={newCustomerPhone}
                onChange={(e) => setNewCustomerPhone(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={newCustomerEmail}
                onChange={(e) => setNewCustomerEmail(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => setAddingCustomer(false)}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Cancel — search instead
              </button>
            </div>
          )}

          {selectedCustomer && (
            <div className="mt-2 flex items-center justify-between rounded-md bg-blue-50 px-3 py-2 text-sm">
              <div>
                <p className="font-medium text-gray-900">{selectedCustomer.name}</p>
                <p className="text-gray-500">{selectedCustomer.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCustomer(null);
                  setVehicles([]);
                  setSelectedVehicleId("");
                  setTimeout(() => searchInputRef.current?.focus(), 0);
                }}
                className="text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                Change
              </button>
            </div>
          )}
        </section>

        {/* Vehicle */}
        {(selectedCustomer || addingCustomer) && (
          <section className="rounded-lg border border-gray-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-gray-900">Vehicle</h2>

            {loadingVehicles && <p className="mt-2 text-sm text-gray-400">Loading vehicles…</p>}

            {!loadingVehicles && !addingVehicle && (
              <div className="mt-2 space-y-2">
                {vehicles.length > 0 && (
                  <select
                    value={selectedVehicleId}
                    onChange={(e) => setSelectedVehicleId(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {vehicleLabel(v)}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setAddingVehicle(true)}
                  className="text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  + Add new vehicle
                </button>
              </div>
            )}

            {addingVehicle && (
              <div className="mt-2 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Make"
                    value={newVehicleMake}
                    onChange={(e) => setNewVehicleMake(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Model"
                    value={newVehicleModel}
                    onChange={(e) => setNewVehicleModel(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="text"
                    placeholder="Plate"
                    value={newVehiclePlate}
                    onChange={(e) => setNewVehiclePlate(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <input
                    type="number"
                    placeholder="Year"
                    value={newVehicleYear}
                    onChange={(e) => setNewVehicleYear(e.target.value)}
                    className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                {vehicles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAddingVehicle(false)}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    Cancel — pick existing vehicle
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* Service details */}
        {(selectedCustomer || addingCustomer) && (
          <section className="rounded-lg border border-gray-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-gray-900">Service</h2>
            <div className="mt-2 space-y-2">
              <input
                list="service-type-options"
                type="text"
                placeholder="Service type"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <datalist id="service-type-options">
                {SERVICE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>

              <textarea
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-gray-500">Cost (AED)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40"
        >
          {submitting ? "Logging…" : "Log service"}
        </button>
      </form>
    </div>
  );
}
