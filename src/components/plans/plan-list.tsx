"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlanCard } from "./plan-card";
import { PlanDrawer } from "./plan-drawer";
import type { PlanWithProgress } from "@/types";

export function PlanList({ plans }: { plans: PlanWithProgress[] }) {
  const [selected, setSelected] = useState<PlanWithProgress | null>(null);
  const router = useRouter();

  // 抽屉里编辑标题后立即同步到选中的计划，抽屉显示无需重开
  const handlePlanNameChange = (name: string) => {
    setSelected((prev) => (prev ? { ...prev, name } : prev));
  };

  const activePlans = plans.filter((plan) => plan.status === "active");
  const otherPlans = plans.filter((plan) => plan.status !== "active");

  return (
    <>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {activePlans.map((plan) => (
          <PlanCard key={plan.id} plan={plan} onProgress={setSelected} />
        ))}
      </div>
      {otherPlans.length > 0 && (
        <section className="mt-8" aria-labelledby="other-plans-title">
          <h3 id="other-plans-title" className="mb-3 text-sm font-medium text-muted-foreground">已完成与暂停</h3>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {otherPlans.map((plan) => <PlanCard key={plan.id} plan={plan} onProgress={setSelected} />)}
          </div>
        </section>
      )}
      <PlanDrawer
        plan={selected}
        onClose={() => setSelected(null)}
        onRefresh={() => router.refresh()}
        onPlanNameChange={handlePlanNameChange}
      />
    </>
  );
}
