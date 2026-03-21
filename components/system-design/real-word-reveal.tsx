"use client"

import { motion } from "framer-motion"
import { ArrowRight } from "lucide-react"
import type { Problem, Constraints } from "./engine/types"

interface RealWorldRevealProps {
  problem: Problem
  userConstraints: Constraints
  onTryAnother: () => void
}

export function RealWorldReveal({ problem, userConstraints, onTryAnother }: RealWorldRevealProps) {
  const ref = problem.referenceConstraints

  const comparisons: { label: string; user: string; real: string; match: boolean }[] = [
    {
      label: "Traffic",
      user: userConstraints.traffic.replace("_", " ").replace("rps", "RPS"),
      real: ref.traffic.replace("_", " ").replace("rps", "RPS"),
      match: userConstraints.traffic === ref.traffic,
    },
    {
      label: "Pattern",
      user: userConstraints.pattern.replace("_", "-"),
      real: ref.pattern.replace("_", "-"),
      match: userConstraints.pattern === ref.pattern,
    },
    {
      label: "Consistency",
      user: userConstraints.consistency,
      real: ref.consistency,
      match: userConstraints.consistency === ref.consistency,
    },
    {
      label: "Global",
      user: userConstraints.global ? "Global" : "Single region",
      real: ref.global ? "Global" : "Single region",
      match: userConstraints.global === ref.global,
    },
    {
      label: "Budget",
      user: userConstraints.budget,
      real: ref.budget,
      match: userConstraints.budget === ref.budget,
    },
    {
      label: "Failure tolerance",
      user: userConstraints.failureTolerance,
      real: ref.failureTolerance,
      match: userConstraints.failureTolerance === ref.failureTolerance,
    },
  ]

  const matchCount = comparisons.filter(c => c.match).length

  return (
    <div className="px-6 md:px-12 lg:px-16 py-10 max-w-3xl mx-auto">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
        <div className="flex items-center gap-3 mb-4">
          <motion.div className="h-1.5 w-1.5 rounded-full bg-amber-500"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }} />
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-amber-500/70">Real World</span>
        </div>
        <div className="flex items-center gap-3 mb-2">
          <span className="text-2xl">{problem.icon}</span>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground tracking-tight">
            What {problem.title.split(" ")[0]} actually built
          </h2>
        </div>
        <p className="font-mono text-[10px] text-muted-foreground/40 tracking-wide">
          Your design matched {matchCount}/6 key decisions
        </p>
      </motion.div>

      {/* Summary */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
        className="p-5 border border-amber-500/20 bg-amber-500/03 mb-8">
        <p className="font-mono text-[9px] tracking-widest text-amber-500/60 mb-3">WHAT THEY DID</p>
        <p className="font-serif text-base text-foreground/80 leading-relaxed">{problem.realWorld.summary}</p>
      </motion.div>

      {/* Key insight */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
        className="p-5 border border-border bg-card/30 mb-8">
        <p className="font-mono text-[9px] tracking-widest text-muted-foreground/50 mb-3">THE INSIGHT MOST ENGINEERS MISS</p>
        <p className="font-serif text-base text-foreground/75 leading-relaxed">{problem.realWorld.keyInsight}</p>
      </motion.div>

      {/* Decision comparison */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[9px] tracking-widest text-amber-500/60">YOUR DESIGN vs REALITY</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <div className="border border-border overflow-hidden">
          {/* Table header */}
          <div className="grid grid-cols-3 px-2 sm:px-4 py-2 border-b border-border bg-muted/20">
            <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-widest text-muted-foreground/50">Decision</span>
            <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-widest text-muted-foreground/50">Yours</span>
            <span className="font-mono text-[8px] sm:text-[9px] uppercase tracking-widest text-amber-500/50">Real world</span>
          </div>
          {comparisons.map((comp, i) => (
            <motion.div
              key={comp.label}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.06 }}
              className={`grid grid-cols-3 px-2 sm:px-4 py-2 sm:py-3 border-b border-border/50 last:border-0 ${comp.match ? "bg-emerald-400/03" : ""}`}
            >
              <span className="font-mono text-[9px] sm:text-[10px] text-muted-foreground/60">{comp.label}</span>
              <span className={`font-mono text-[9px] sm:text-[10px] ${comp.match ? "text-emerald-400/70" : "text-muted-foreground/50"}`}>
                {comp.user}
                {comp.match && <span className="ml-1 text-emerald-400/50">✓</span>}
              </span>
              <span className="font-mono text-[9px] sm:text-[10px] text-amber-500/70">{comp.real}</span>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Tech stack */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-mono text-[9px] tracking-widest text-amber-500/60">ACTUAL TECH STACK</span>
          <span className="h-px flex-1 bg-border" />
        </div>
        <div className="flex flex-wrap gap-2">
          {problem.realWorld.techStack.map((tech, i) => (
            <motion.span key={tech}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.4 + i * 0.05 }}
              className="font-mono text-[10px] px-3 py-1.5 border border-amber-500/20 bg-amber-500/05 text-amber-500/70">
              {tech}
            </motion.span>
          ))}
        </div>
      </motion.div>

      {/* Interesting fact */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
        className="p-5 border-l-2 border-amber-500/40 bg-amber-500/03 mb-10">
        <p className="font-mono text-[9px] tracking-widest text-amber-500/60 mb-2">INTERESTING FACT</p>
        <p className="font-serif text-sm text-muted-foreground leading-relaxed">{problem.realWorld.interestingFact}</p>
      </motion.div>

      {/* Actions */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6 border-t border-border">
        <p className="font-mono text-[9px] text-muted-foreground/30">
          {matchCount === 6 ? "Perfect match. Try a harder problem." : "Each problem teaches something different."}
        </p>
        <motion.button onClick={onTryAnother} whileHover={{ x: 2 }} whileTap={{ scale: 0.97 }}
          className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase bg-amber-500 text-black px-5 py-2.5 hover:bg-amber-400 transition-colors shrink-0">
          Try another <ArrowRight className="h-3.5 w-3.5" />
        </motion.button>
      </motion.div>
    </div>
  )
}