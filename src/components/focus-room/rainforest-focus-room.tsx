"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowsOut, BookOpen, Fire, Timer } from "@phosphor-icons/react";
import { PomodoroStation } from "./pomodoro-station";
import { LocalTodoPanel } from "./local-todo-panel";
import { LongPressExit } from "./long-press-exit";
import { randomQuote } from "@/lib/quotes";
import { useScene, useSceneCopy } from "@/context/scene-context";

export function RainforestFocusRoom({
  userName,
  dateLabel,
  weeklyFocusMinutes,
  streakDays,
  activePlanProgress,
}: {
  userName: string;
  dateLabel: string;
  weeklyFocusMinutes: number;
  streakDays: number;
  activePlanProgress: { done: number; total: number };
}) {
  const [immersive, setImmersive] = useState(false);
  const { scene } = useScene();
  const { roomSlogan } = useSceneCopy();
  const [quote, setQuote] = useState(() => randomQuote(scene));
  const [nextTodo, setNextTodo] = useState<string | null>(null);
  const updateNextTodo = useCallback((title: string | null) => setNextTodo(title), []);

  // 挂到 body 上复用 .rainforest-immersive 规则：隐藏顶部导航 / 悬浮球 / 环境音，并锁定滚动
  useEffect(() => {
    if (immersive) document.body.classList.add("rainforest-immersive");
    else document.body.classList.remove("rainforest-immersive");
    return () => document.body.classList.remove("rainforest-immersive");
  }, [immersive]);

  useEffect(() => {
    if (!immersive) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.repeat) return;
      event.preventDefault();
      setImmersive(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [immersive]);

  function enterImmersive() {
    setQuote(randomQuote(scene));
    // 沉浸覆盖层是透明的，进入前先让当前输入框失焦，避免页面光标的闪烁透过覆盖层显示
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    setImmersive(true);
  }

  if (immersive) {
    return (
      <div className="fixed inset-0 z-[60] flex select-none flex-col items-center justify-center px-6">
        <PomodoroStation immersive currentTask={nextTodo} />
        <p className="mt-10 max-w-md cursor-default text-center text-sm font-light leading-relaxed tracking-wide text-primary/55">
          「{quote}」
        </p>
        <LongPressExit onExit={() => setImmersive(false)} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 pb-10 pt-8 sm:px-6 lg:px-8">
      <header className="mb-7">
        <p className="text-sm font-medium text-muted-foreground">{dateLabel}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          {userName ? `早上好，${userName}` : "早上好"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">给今天留出一点专注的时间。</p>
      </header>

      <section className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(360px,.85fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <LocalTodoPanel onNextTodoChange={updateNextTodo} />
          <article className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm" aria-label="计划推进">
            <div><p className="text-xs text-muted-foreground">计划推进</p><p className="mt-1 text-sm text-foreground">进行中计划任务</p></div>
            <p className="shrink-0 text-xl font-semibold tabular-nums text-foreground">{activePlanProgress.done}<span className="mx-1 text-sm font-normal text-muted-foreground">/</span><span className="text-sm font-medium text-muted-foreground">{activePlanProgress.total}</span></p>
          </article>
        </div>
        <section id="focus-room" className="scroll-mt-24 min-h-[420px] rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">下一步行动</p>
              <h2 className="mt-2 text-xl font-semibold text-foreground">{nextTodo ? `接下来：${nextTodo}` : "开始一段专注"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{nextTodo ? "用一段专注时间推进这件事" : roomSlogan}</p>
            </div>
            <button
              type="button"
              data-tour="focus-immersive"
              onClick={enterImmersive}
              className="flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-95"
            >
              <ArrowsOut className="size-4" weight="bold" />
              沉浸模式
            </button>
          </div>
          <div className="mt-1 flex justify-center overflow-hidden [&_svg]:max-w-full [&_svg]:scale-[0.88]">
            <PomodoroStation onStart={enterImmersive} />
          </div>
          <p className="-mt-2 text-center text-xs text-muted-foreground">选择时长，按下开始即可进入专注</p>
        </section>
      </section>

      <section aria-label="本周学习概览" className="mt-5 grid gap-4 sm:grid-cols-2">
        <article className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Timer className="size-5" weight="duotone" /></span>
          <div><p className="text-xs text-muted-foreground">近 7 天专注</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{weeklyFocusMinutes}<span className="ml-1 text-sm font-normal text-muted-foreground">分钟</span></p></div>
        </article>
        <article className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-sm">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{streakDays > 0 ? <Fire className="size-5" weight="duotone" /> : <BookOpen className="size-5" weight="duotone" />}</span>
          <div><p className="text-xs text-muted-foreground">连续学习</p><p className="mt-1 text-xl font-semibold tabular-nums text-foreground">{streakDays}<span className="ml-1 text-sm font-normal text-muted-foreground">天</span></p></div>
        </article>
      </section>
    </div>
  );
}
