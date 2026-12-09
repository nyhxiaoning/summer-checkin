"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoutButton } from "@/app/(dashboard)/actions";
import {
  ChartLine,
  ListChecks,
  List,
  Note,
  Question,
  X,
  Leaf,
  Tree,
  House,
  Timer,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { AppAvatar } from "@/components/ui/app-avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { AmbientSound } from "@/components/dashboard/ambient-sound";
import { ChatRoom } from "@/components/chatroom/chat-room";
import { BlogLink } from "@/components/layout/blog-link";
import { GithubLink } from "@/components/layout/github-link";
import { useOnboarding } from "@/components/onboarding/onboarding-provider";

interface TopNavProps {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
  };
}

const MAIN_NAV = [
  { href: "/dashboard", label: "学习总览", icon: House, match: "dashboard" },
  { href: "/dashboard#focus-room", label: "专注自习", icon: Timer, match: "focus" },
  { href: "/checkin", label: "打卡", icon: Tree, match: "route" },
  { href: "/plans", label: "学习计划", icon: ListChecks, match: "route" },
  { href: "/docs", label: "学习资料", icon: Note, match: "route" },
  { href: "/statistics", label: "学习复盘", icon: ChartLine, match: "route" },
] as const;

export function TopNav({ user }: TopNavProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hash, setHash] = useState("");
  const [avatarId, setAvatarId] = useState(user.image ?? null);
  // 头像更新事件（profile 页换头像后派发）：右上角头像立即同步，不依赖 layout 刷新时机
  useEffect(() => {
    function onAvatarChanged(e: Event) {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setAvatarId(detail);
    }
    window.addEventListener("avatar:changed", onAvatarChanged);
    return () => window.removeEventListener("avatar:changed", onAvatarChanged);
  }, []);
  useEffect(() => {
    const syncHash = () => setHash(window.location.hash);
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);
  const { startTour } = useOnboarding();

  const isActive = (item: (typeof MAIN_NAV)[number]) => {
    if (item.match === "focus") return pathname === "/dashboard" && hash === "#focus-room";
    if (item.match === "dashboard") return pathname === "/dashboard" && hash !== "#focus-room";
    return pathname === item.href || pathname.startsWith(item.href);
  };

  return (
    <>
      <header className="dashboard-nav pointer-events-none sticky top-0 z-40 w-full border-b border-border/70 bg-background/95 text-foreground shadow-sm backdrop-blur-xl">
        <div className="dashboard-nav__inner mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-8">
          <Link href="/dashboard" className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-card px-2 py-1.5 pr-3 text-xs font-semibold text-foreground shadow-sm lg:hidden"><span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground"><Leaf className="size-3.5" weight="fill" /></span>Summer Checkin</Link>
          <div className="atomic-nav pointer-events-auto hidden items-center lg:flex">
            <Link href="/dashboard" className="atomic-nav__brand flex shrink-0 items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground"><Leaf className="size-4" weight="fill" /></span>
              <span className="whitespace-nowrap text-sm font-semibold">Summer Checkin</span>
            </Link>
            <nav className="atomic-nav__links flex items-center justify-around gap-1" aria-label="主导航">
              {MAIN_NAV.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined} className={cn("whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition-colors", isActive(item) ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}>{item.label}</Link>
              ))}
            </nav>
          </div>

          {/* 右侧工具条：收起时只留「聊天室 + 头像 + GitHub」。
              其余入口收在最右边一个组里，hover / focus 时整组滑开（规则见 globals.css）。
              之所以把它们集中到一组而不是散在原位：宽度过渡要靠 overflow 裁切，
              逐个裁会把环境音面板和博客 tooltip 也裁掉；集中一组才能让裁剪窗口
              在动画结束后统一放开。 */}
          <div className="dashboard-nav__tools pointer-events-auto hidden items-center gap-1 rounded-full border border-border bg-card p-1.5 shadow-sm lg:flex">
            <ChatRoom />
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="打开用户菜单" className="flex items-center gap-2 rounded-full bg-muted p-1 text-foreground transition-colors hover:bg-accent">
                <AppAvatar image={avatarId} name={user.name ?? "U"} size="sm" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
                <div className="flex items-center gap-3 px-3 py-3">
                  <AppAvatar image={avatarId} name={user.name ?? "U"} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{user.name ?? "用户"}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{user.email ?? ""}</p>
                  </div>
                </div>
                <div className="mx-2 h-px bg-border" />
                <DropdownMenuItem
                  onClick={startTour}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
                >
                  <Question weight="fill" className="size-4 text-primary" />
                  新手引导
                </DropdownMenuItem>
                <div className="mx-2 h-px bg-border" />
                <LogoutButton />
              </DropdownMenuContent>
            </DropdownMenu>
            <GithubLink />
            <div className="nav-tools-extra">
              <BlogLink />
              <AmbientSound />
              <NotificationBell />
            </div>
          </div>

          {/* 移动端：汉堡菜单 */}
          <div className="pointer-events-auto lg:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger className="flex items-center gap-2 rounded-md border border-border bg-card p-1.5 pr-3 text-foreground shadow-sm transition-colors hover:bg-accent">
                <List className="h-4 w-4" />
                <AppAvatar image={avatarId} name={user.name ?? "U"} size="sm" />
              </SheetTrigger>
              <SheetContent side="right" className="h-dvh max-h-dvh w-72 overflow-hidden p-0">
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground font-bold text-xs">
                      SC
                    </div>
                    <span className="font-semibold text-sm">菜单</span>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <nav className="grid gap-1 p-3">
                  {MAIN_NAV.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive(item)
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                      )}
                    >
                      <item.icon
                        weight={isActive(item) ? "fill" : "regular"}
                        className="h-5 w-5"
                      />
                      {item.label}
                    </Link>
                  ))}
                </nav>
                <div className="space-y-4 px-4 pb-4">
                  <div className="rounded-lg border border-border bg-card p-3">
                    <p className="mb-2 px-1 text-xs font-medium text-muted-foreground">学习工具</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <ChatRoom />
                      <NotificationBell />
                      <AmbientSound />
                      <BlogLink />
                      <GithubLink />
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {user.name ?? "用户"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {user.email ?? ""}
                      </p>
                    </div>
                    <LogoutButton />
                  </div>
                </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
    </>
  );
}
