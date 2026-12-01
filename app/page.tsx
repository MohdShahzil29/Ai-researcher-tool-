import { Suspense } from "react";
import { connection } from "next/server";
import { loadPosted } from "@/lib/posted.ts";
import { loadDay, todayIST } from "@/lib/store.ts";
import DailyBoard from "./components/DailyBoard";

async function Today() {
  await connection();
  const today = todayIST();
  const [initial, posted] = await Promise.all([loadDay(today), loadPosted()]);
  return <DailyBoard initial={initial} initialPosted={posted} today={today} />;
}

async function DateLine() {
  await connection();
  const label = new Date().toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return <>{label}</>;
}

export default function Home() {
  return (
    <>
      <p className="text-[13px] font-medium text-muted">
        <Suspense fallback={<>India</>}>
          <DateLine />
        </Suspense>
      </p>
      <h1 className="mt-1 text-[34px] font-semibold leading-tight tracking-[-0.02em]">Today in India</h1>
      <Suspense fallback={<p className="mt-2 text-[15px] text-fg-2">Loading…</p>}>
        <div className="mt-2">
          <Today />
        </div>
      </Suspense>
    </>
  );
}
