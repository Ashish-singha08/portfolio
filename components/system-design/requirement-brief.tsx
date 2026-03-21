"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react"
import type { Problem } from "./engine/types"

interface RequirementsBriefProps {
  problem: Problem
  onStart: () => void
  onBack: () => void
}

export function RequirementsBrief({ problem, onStart, onBack }: RequirementsBriefProps) {
  const [revealedAnswers, setRevealedAnswers] = useState<Set<number>>(new Set())

  function toggleAnswer(i: number) {
    setRevealedAnswers(prev => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })
  }

  return (
    <div className="px-6 md:px-12 lg:px-16 py-10 max-w-3xl mx-auto">
      {/* Back */}
      <motion.button
        onClick={onBack}
        className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors duration-200 mb-8"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <ArrowLeft className="h-3 w-3" />
        All problems
      </motion.button>

      {/* Problem header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-10"
      >
        <div className="flex items-center gap-3 mb-3">
          <span className="text-3xl">{problem.icon}</span>
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground tracking-tight">
              {problem.title}
            </h2>
            <p className="font-mono text-[10px] text-muted-foreground/50 tracking-wide mt-0.5">
              {problem.subtitle}
            </p>
          </div>
        </div>
        <p className="font-serif text-base text-muted-foreground leading-relaxed mt-4 pl-0 border-l-2 border-amber-500/30 pl-4">
          {problem.hook}
        </p>
      </motion.div>

      <div className="space-y-8">
        {/* Functional requirements */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="font-mono text-[9px] tracking-widest text-amber-500/60">01</span>
            <span className="h-px flex-1 bg-border" />
            <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-muted-foreground/50">
              Functional Requirements
            </span>
          </div>
          <div className="space-y-2">
            {problem.requirements.functional.map((req, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.06 }}
                className="flex items-start gap-3 py-2"
              >
                <span className="font-mono text-[9px] text-amber-500/40 shrink-0 mt-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="font-serif text-sm text-foreground/80 leading-relaxed">{req}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Non-functional requirements */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="font-mono text-[9px] tracking-widest text-amber-500/60">02</span>
            <span className="h-px flex-1 bg-border" />
            <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-muted-foreground/50">
              Scale & Constraints
            </span>
          </div>
          <div className="grid gap-2">
            {problem.requirements.nonFunctional.map((req, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.06 }}
                className="flex items-start gap-3 p-3 border border-border/50 bg-card/30"
              >
                <span className="font-mono text-[9px] text-amber-500/40 shrink-0 mt-0.5">→</span>
                <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">{req}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Clarifying questions */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="font-mono text-[9px] tracking-widest text-amber-500/60">03</span>
            <span className="h-px flex-1 bg-border" />
            <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-muted-foreground/50">
              Clarifying Questions
            </span>
          </div>
          <p className="font-serif text-xs text-muted-foreground/60 mb-4 italic">
            In a real interview, you'd ask these before designing. Tap to reveal the answers.
          </p>
          <div className="space-y-3">
            {problem.requirements.clarifyingQuestions.map((qa, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 + i * 0.08 }}
                className="border border-border overflow-hidden"
              >
                <button
                  onClick={() => toggleAnswer(i)}
                  className="w-full flex items-start justify-between gap-4 p-4 text-left hover:bg-muted/20 transition-colors duration-200"
                >
                  <p className="font-mono text-[11px] text-foreground/70 leading-relaxed">
                    Q: {qa.question}
                  </p>
                  <motion.div
                    animate={{ rotate: revealedAnswers.has(i) ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="shrink-0 mt-0.5"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />
                  </motion.div>
                </button>
                <AnimatePresence>
                  {revealedAnswers.has(i) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 border-t border-border/50 pt-3 bg-amber-500/03">
                        <p className="font-serif text-sm text-muted-foreground leading-relaxed">
                          {qa.answer}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <p className="font-serif text-xs text-muted-foreground/50 italic">
            Ready? Make your architecture decisions.
          </p>
          <motion.button
            onClick={onStart}
            whileHover={{ x: 3 }}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase bg-amber-500 text-black px-5 py-2.5 hover:bg-amber-400 transition-colors duration-200"
          >
            Start Designing
            <ArrowRight className="h-3.5 w-3.5" />
          </motion.button>
        </motion.div>
      </div>
    </div>
  )
}