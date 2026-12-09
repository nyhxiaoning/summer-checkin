"use client";

import { useRef, useState } from "react";
import { FocusTimer, type PomodoroHandle } from "./focus-timer";

const focusPresets = [25, 45, 60];

export function PomodoroStation({
  immersive = false,
  onStart,
  currentTask,
}: {
  immersive?: boolean;
  onStart?: () => void;
  currentTask?: string | null;
}) {
  const timerRef = useRef<PomodoroHandle>(null);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const breakMinutes = 5;

  if (immersive) {
    return (
      <div className="flex w-full max-w-xl flex-col items-center px-2">
        <p className="mb-8 max-w-full text-center text-base font-medium text-foreground/75 sm:text-lg">
          {currentTask ? `当前任务：${currentTask}` : "当前专注"}
        </p>
        <FocusTimer
          ref={timerRef}
          focusMinutes={focusMinutes}
          breakMinutes={breakMinutes}
          onRestoreFocusMinutes={setFocusMinutes}
          immersive
        />
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center">
      <div className="mb-2 flex items-center rounded-md border border-border bg-muted/60 p-1">
        {focusPresets.map((minutes) => (
          <button
            key={minutes}
            type="button"
            onClick={() => setFocusMinutes(minutes)}
            className={
              focusMinutes === minutes
                ? "rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded px-3 py-1.5 text-xs text-muted-foreground transition hover:text-foreground"
            }
          >
            {minutes} 分钟
          </button>
        ))}
      </div>
      <div className="px-3 py-3 sm:px-8 sm:py-5">
        <FocusTimer
          ref={timerRef}
          focusMinutes={focusMinutes}
          breakMinutes={breakMinutes}
          onRestoreFocusMinutes={setFocusMinutes}
          onStart={onStart}
        />
      </div>
    </div>
  );
}
