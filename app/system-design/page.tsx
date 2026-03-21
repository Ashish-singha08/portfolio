import type { Metadata } from "next"
import { InsightsNavbar } from "@/components/insights-navbar"
import { SystemDesignStudio } from "@/components/system-design/studio"

export const metadata: Metadata = {
  title: "System Design Studio — Ashish Singhal",
  description:
    "An interactive system design learning tool. Pick a real-world system, make architecture decisions, and see how your design compares to what companies actually built.",
}

export default function SystemDesignPage() {
  return (
    <>
      <InsightsNavbar backHref="/" backLabel="AS." rightLabel="System Design Studio" showProgress={false} />
      <main>
        <SystemDesignStudio />
      </main>
    </>
  )
}
