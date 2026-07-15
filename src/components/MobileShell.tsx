import type { ReactNode } from "react";
import { BottomNav } from "@/components/BottomNav";
import { TopBar } from "@/components/TopBar";
import { Toaster } from "@/components/ui/sonner";

export function MobileShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-md px-5 pb-32 pt-[max(1.5rem,env(safe-area-inset-top))]">
        <TopBar />
        {children}
      </div>
      <BottomNav />
      <Toaster position="top-center" />
    </div>
  );
}