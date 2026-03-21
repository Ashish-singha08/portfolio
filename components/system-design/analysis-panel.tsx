"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown } from "lucide-react"
import type { ArchitectureOutput, WarningSeverity } from "./engine/types"

interface AnalysisPanelProps {
  output: ArchitectureOutput
}

const SEVERITY_STYLES: Record<WarningSeverity, string> = {
  info:     "border-blue-400/20 bg-blue-400/05 text-blue-400/70",
  caution:  "border-amber-500/30 bg-amber-500/05 text-amber-500/80",
  critical: "border-red-400/30 bg-red-400/05 text-red-400/70",
}

const SEVERITY_LABEL: Record<WarningSeverity, string> = {
  info:     "INFO",
  caution:  "CAUTION",
  critical: "CRITICAL",
}

function SectionLabel({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span className="font-mono text-[9px] tracking-widest text-amber-500/60">{label}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export function AnalysisPanel({ output }: AnalysisPanelProps) {
  const [showTrace, setShowTrace] = useState(false)

  return (
    <div className="space-y-8">
      {/* Warnings */}
      <AnimatePresence>
        {output.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <SectionLabel label="Warnings" />
            <div className="space-y-2">
              {output.warnings.map((w, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className={`flex items-start gap-3 p-3 border ${SEVERITY_STYLES[w.severity]}`}
                >
                  <span className="font-mono text-[8px] tracking-widest shrink-0 mt-0.5 px-1.5 py-0.5 border border-current">
                    {SEVERITY_LABEL[w.severity]}
                  </span>
                  <p className="font-serif text-sm text-muted-foreground leading-relaxed">{w.message}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Four column analysis */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Bottleneck */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <SectionLabel label="Bottleneck" />
          <div className="p-4 border border-red-400/20 bg-red-400/03">
            <p className="font-mono text-[9px] text-red-400/60 mb-2 tracking-wider">FIRST POINT OF FAILURE</p>
            <p className="font-serif text-sm text-foreground/80 leading-relaxed">
              {output.bottleneck || "—"}
            </p>
          </div>
        </motion.div>

        {/* Failure range */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <SectionLabel label="Expected ceiling" />
          <div className="p-4 border border-border bg-card/40">
            <p className="font-mono text-[9px] text-muted-foreground/50 mb-2 tracking-wider">BEFORE DEGRADATION</p>
            <p className="font-serif text-sm text-foreground/80 leading-relaxed">
              {output.failureRange || "—"}
            </p>
          </div>
        </motion.div>

        {/* Why not X */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <SectionLabel label="Why not X" />
          <div className="space-y-2">
            {output.whyNotX.length > 0 ? output.whyNotX.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 + i * 0.07 }}
                className="p-3 border border-border bg-card/30"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-mono text-[8px] text-red-400/60">✗</span>
                  <span className="font-mono text-[10px] text-foreground/60 tracking-wide">
                    {item.rejected}
                  </span>
                </div>
                <p className="font-serif text-xs text-muted-foreground leading-relaxed pl-4">
                  {item.reason}
                </p>
              </motion.div>
            )) : (
              <p className="font-mono text-[10px] text-muted-foreground/30">
                No rejections — all options remain viable with current constraints
              </p>
            )}
          </div>
        </motion.div>

        {/* Next steps */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <SectionLabel label="Next steps to scale" />
          <div className="space-y-2">
            {output.nextSteps.length > 0 ? output.nextSteps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.25 + i * 0.07 }}
                className="flex items-start gap-3"
              >
                <span className="font-mono text-[9px] text-amber-500/50 shrink-0 mt-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="font-serif text-sm text-muted-foreground leading-relaxed">{step}</p>
              </motion.div>
            )) : (
              <p className="font-mono text-[10px] text-muted-foreground/30">
                Set constraints to see recommendations
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Reasoning trace (collapsible) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="border border-border"
      >
        <button
          onClick={() => setShowTrace(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/30 transition-colors duration-200"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-[9px] tracking-widest text-muted-foreground/50">
              REASONING TRACE
            </span>
            <span className="font-mono text-[9px] text-muted-foreground/30">
              {output.trace.length} rules fired
            </span>
          </div>
          <motion.div
            animate={{ rotate: showTrace ? 180 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />
          </motion.div>
        </button>

        <AnimatePresence>
          {showTrace && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <div className="px-4 pb-4 space-y-2 border-t border-border pt-3"
                style={{ background: "hsl(var(--code-bg))" }}>
                {output.trace.map((entry, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="flex items-start gap-3"
                  >
                    <span className="font-mono text-[9px] text-amber-500/50 shrink-0 mt-0.5">
                      {entry.rule}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground/60 leading-relaxed">
                      {entry.decision}
                    </span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}