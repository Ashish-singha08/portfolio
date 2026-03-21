"use client"

import { motion } from "framer-motion"
import type { Problem, Difficulty } from "./engine/types"

interface ProblemGalleryProps {
  problems: Problem[]
  onSelect: (problem: Problem) => void
}

const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  beginner:     "text-emerald-400/70 border-emerald-400/20 bg-emerald-400/05",
  intermediate: "text-amber-500/70 border-amber-500/20 bg-amber-500/05",
  advanced:     "text-red-400/70 border-red-400/20 bg-red-400/05",
}

export function ProblemGallery({ problems, onSelect }: ProblemGalleryProps) {
  return (
    <div className="px-6 md:px-12 lg:px-16 py-12">
      {/* Header */}
      <motion.div
        className="max-w-2xl mb-12"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="flex items-center gap-3 mb-4">
          <motion.div
            className="h-1.5 w-1.5 rounded-full bg-amber-500"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-amber-500/70">
            System Design Studio
          </span>
        </div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground tracking-tight mb-4">
          Pick a system to design
        </h1>
        <p className="font-serif text-base text-muted-foreground leading-relaxed">
          Each problem is a real system used by millions. Study the requirements, make your architecture decisions, then see how your design compares to what these companies actually built.
        </p>
      </motion.div>

      {/* Problem grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {problems.map((problem, i) => (
          <motion.button
            key={problem.id}
            onClick={() => onSelect(problem)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            className="group relative text-left border border-border bg-card/40 hover:border-amber-500/30 hover:bg-card/70 transition-all duration-300 p-4 sm:p-6"
          >
            {/* Amber left accent on hover */}
            <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-500 scale-y-0 group-hover:scale-y-100 transition-transform duration-300 origin-center" />

            <div className="flex items-start justify-between mb-4">
              <span className="text-2xl">{problem.icon}</span>
              <span className={`font-mono text-[9px] tracking-wider px-2 py-0.5 border ${DIFFICULTY_STYLES[problem.difficulty]}`}>
                {problem.difficulty}
              </span>
            </div>

            <h3 className="font-display font-semibold text-foreground text-base mb-1 group-hover:text-amber-500/90 transition-colors duration-200">
              {problem.title}
            </h3>
            <p className="font-mono text-[10px] text-muted-foreground/50 mb-4 tracking-wide">
              {problem.subtitle}
            </p>
            <p className="font-serif text-sm text-muted-foreground leading-relaxed">
              {problem.hook}
            </p>

            <div className="mt-5 pt-4 border-t border-border/50 flex items-center justify-between">
              <span className="font-mono text-[9px] text-muted-foreground/30 tracking-wider">
                6 decisions
              </span>
              <span className="font-mono text-[9px] text-amber-500/50 tracking-wider group-hover:text-amber-500 transition-colors duration-200">
                Start →
              </span>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  )
}