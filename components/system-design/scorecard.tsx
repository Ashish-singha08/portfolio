"use client"

import { motion, AnimatePresence } from "framer-motion"
import type { Scores, Tradeoff } from "./engine/types"

interface ScoreCardProps {
  scores: Scores
  tradeoffs: Tradeoff[]
}

const METRICS: { key: keyof Scores; label: string; description: string; inverted?: boolean }[] = [
  { key: "latency",     label: "Latency",     description: "Response time — higher is faster" },
  { key: "scalability", label: "Scalability",  description: "Ability to handle traffic growth" },
  { key: "cost",        label: "Cost",         description: "Infrastructure spend — higher is more expensive", inverted: true },
  { key: "consistency", label: "Consistency",  description: "Data accuracy guarantees" },
  { key: "complexity",  label: "Complexity",   description: "Operational burden — higher is harder", inverted: true },
]

function getBarColor(value: number, inverted: boolean): string {
  const effective = inverted ? 100 - value : value
  if (effective >= 70) return "bg-emerald-400/70"
  if (effective >= 40) return "bg-amber-500/70"
  return "bg-red-400/60"
}

function ScoreBar({ label, value, description, inverted }: {
  label: string
  value: number
  description: string
  inverted?: boolean
}) {
  const barColor = getBarColor(value, !!inverted)

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-wide text-foreground/70 uppercase">{label}</span>
        </div>
        <motion.span
          className="font-mono text-[10px] tabular-nums text-muted-foreground"
          key={value}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {value}
        </motion.span>
      </div>

      <div className="relative h-1 bg-border overflow-hidden">
        <motion.div
          className={`absolute top-0 left-0 h-full ${barColor}`}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>

      <p className="font-mono text-[9px] text-muted-foreground/40">{description}</p>
    </div>
  )
}

export function ScoreCard({ scores, tradeoffs }: ScoreCardProps) {
  return (
    <div className="space-y-6">
      {/* Scores */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[9px] text-amber-500/60 tracking-widest">METRICS</span>
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="space-y-4">
          {METRICS.map(m => (
            <ScoreBar
              key={m.key}
              label={m.label}
              value={scores[m.key]}
              description={m.description}
              inverted={m.inverted}
            />
          ))}
        </div>
      </div>

      {/* Tradeoff highlights */}
      <AnimatePresence>
        {tradeoffs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="font-mono text-[9px] text-amber-500/60 tracking-widest">TRADEOFFS</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="space-y-3">
              {tradeoffs.map((t, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="p-3 border border-amber-500/15 bg-amber-500/03"
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="font-mono text-[9px] px-1.5 py-0.5 border border-amber-500/30 text-amber-500/70">
                      {t.metricA}
                    </span>
                    <span className="font-mono text-[9px] text-muted-foreground/40">↔</span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 border border-border text-muted-foreground/60">
                      {t.metricB}
                    </span>
                  </div>
                  <p className="font-serif text-xs text-muted-foreground leading-relaxed">
                    {t.explanation}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}