"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import Timeline from "@/components/Timeline";
import { HOURS } from "@/data/experiment";
import { useAppState } from "@/lib/store";
import Link from "next/link";

export default function HomeTimeline() {
  const router = useRouter();
  const { day } = useAppState();
  return (
    <div>
      <Timeline onPick={() => router.push("/dashboard")} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <p className="text-[15px] text-graphite">
          Choosing a checkpoint opens the dashboard on that day. Currently selected: <strong className="text-ink">Day {day} · {HOURS[day]} h</strong>.
        </p>
        <Link href="/dashboard" className="btn btn-sm btn-primary">Open dashboard <ArrowRight size={16} /></Link>
      </div>
    </div>
  );
}
