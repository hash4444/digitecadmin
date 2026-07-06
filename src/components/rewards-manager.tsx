"use client";

import { useState } from "react";
import { RewardsCatalog } from "@/components/rewards-catalog";
import { RedemptionsList } from "@/components/redemptions-list";
import { PointAdjustment } from "@/components/point-adjustment";

const TABS = [
  { id: "catalog", label: "Rewards catalog" },
  { id: "redemptions", label: "Redemptions" },
  { id: "adjustment", label: "Point adjustment" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function RewardsManager() {
  const [tab, setTab] = useState<TabId>("catalog");

  return (
    <div>
      <div className="mb-6 flex gap-4 border-b border-gray-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px border-b-2 px-1 pb-2 text-sm font-medium ${
              tab === t.id
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "catalog" && <RewardsCatalog />}
      {tab === "redemptions" && <RedemptionsList />}
      {tab === "adjustment" && <PointAdjustment />}
    </div>
  );
}
