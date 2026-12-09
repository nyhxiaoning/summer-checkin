import { requireAuth } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { startOfDay, subDays } from "date-fns";
import { checkinDayKeys, computeStreak } from "@/lib/checkin-streak";
import { RainforestFocusRoom } from "@/components/focus-room/rainforest-focus-room";

export default async function DashboardPage() {
  const user = await requireAuth();
  const now = new Date();
  const weekStart = startOfDay(subDays(now, 6));
  const [focusRecords, checkins, activePlans] = await Promise.all([
    prisma.studyRecord.findMany({
      where: { userId: user.id, checkinId: { startsWith: "focus-" }, date: { gte: weekStart } },
      select: { totalMinutes: true },
    }),
    prisma.checkin.findMany({
      where: { userId: user.id, checkinDate: { gte: startOfDay(subDays(now, 364)) } },
      select: { checkinDate: true },
    }),
    prisma.plan.findMany({
      where: { userId: user.id, status: "active" },
      select: { tasks: { select: { status: true } } },
    }),
  ]);
  const planProgress = activePlans.reduce((progress, plan) => {
    for (const task of plan.tasks) {
      progress.total += 1;
      if (task.status === "done") progress.done += 1;
    }
    return progress;
  }, { done: 0, total: 0 });

  return (
    <RainforestFocusRoom
      userName={user.name}
      dateLabel={now.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" })}
      weeklyFocusMinutes={focusRecords.reduce((sum, record) => sum + record.totalMinutes, 0)}
      streakDays={computeStreak(checkinDayKeys(checkins), now)}
      activePlanProgress={planProgress}
    />
  );
}
