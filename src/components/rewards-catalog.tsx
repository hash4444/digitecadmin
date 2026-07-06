"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Reward = {
  id: string;
  name: string;
  points_cost: number;
  description: string | null;
  active: boolean | null;
};

export function RewardsCatalog() {
  const supabase = createClient();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [pointsCost, setPointsCost] = useState("");
  const [description, setDescription] = useState("");

  async function load() {
    const { data } = await supabase
      .from("rewards")
      .select("id, name, points_cost, description, active")
      .order("points_cost");
    setRewards(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch-on-mount, not a derived-state sync
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const { error } = await supabase.from("rewards").insert({
      name: name.trim(),
      points_cost: Number(pointsCost),
      description: description.trim() || null,
    });
    if (error) {
      setError(error.message);
      return;
    }
    setName("");
    setPointsCost("");
    setDescription("");
    setShowAddForm(false);
    load();
  }

  async function toggleActive(reward: Reward) {
    await supabase
      .from("rewards")
      .update({ active: !reward.active })
      .eq("id", reward.id);
    load();
  }

  async function updateField(reward: Reward, field: "name" | "points_cost" | "description", value: string) {
    const update =
      field === "points_cost"
        ? { points_cost: Number(value) }
        : field === "name"
          ? { name: value }
          : { description: value || null };
    await supabase.from("rewards").update(update).eq("id", reward.id);
  }

  if (loading) return <p className="text-sm text-gray-400">Loading…</p>;

  return (
    <div className="max-w-3xl">
      {error && (
        <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs text-gray-400">
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Points</th>
              <th className="px-4 py-2 font-medium">Description</th>
              <th className="px-4 py-2 font-medium">Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rewards.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2">
                  <input
                    defaultValue={r.name}
                    onBlur={(e) => updateField(r, "name", e.target.value)}
                    className="w-full rounded border border-transparent px-1 py-0.5 hover:border-gray-200 focus:border-blue-400 focus:outline-none"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    defaultValue={r.points_cost}
                    onBlur={(e) => updateField(r, "points_cost", e.target.value)}
                    className="w-20 rounded border border-transparent px-1 py-0.5 hover:border-gray-200 focus:border-blue-400 focus:outline-none"
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    defaultValue={r.description ?? ""}
                    onBlur={(e) => updateField(r, "description", e.target.value)}
                    className="w-full rounded border border-transparent px-1 py-0.5 text-gray-500 hover:border-gray-200 focus:border-blue-400 focus:outline-none"
                  />
                </td>
                <td className="px-4 py-2">
                  <button
                    onClick={() => toggleActive(r)}
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.active
                        ? "bg-green-100 text-green-700"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {r.active ? "Active" : "Inactive"}
                  </button>
                </td>
              </tr>
            ))}
            {rewards.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-4 text-center text-gray-400">
                  No rewards yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4">
        {!showAddForm ? (
          <button
            onClick={() => setShowAddForm(true)}
            className="text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            + Add reward
          </button>
        ) : (
          <form
            onSubmit={handleAdd}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
              <input
                required
                type="number"
                placeholder="Points cost"
                value={pointsCost}
                onChange={(e) => setPointsCost(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <input
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-2 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-sm text-gray-500 hover:text-gray-700"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
