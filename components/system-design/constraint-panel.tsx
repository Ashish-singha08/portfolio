"use client"

import { motion } from "framer-motion"
import type {
  Constraints,
  TrafficLevel,
  ReadWritePattern,
  ConsistencyRequirement,
  BudgetLevel,
  FailureTolerance,
} from "./engine/types"

interface ConstraintPanelProps {
  constraints: Constraints
  onChange: (next: Constraints) => void
}

function set<K extends keyof Constraints>(
  constraints: Constraints,
  onChange: (next: Constraints) => void,
  key: K,
  value: Constraints[K]
) {
  onChange({ ...constraints, [key]: value })
}

interface OptionProps<T> {
  value: T
  active: boolean
  label: string
  sublabel?: string
  onClick: () => void
}

function Option<T>({ active, label, sublabel, onClick }: OptionProps<T>) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      className={`
        relative w-full text-left px-3 py-2.5 border transition-all duration-200
        ${active
          ? "border-amber-500/60 bg-amber-500/08 text-foreground"
          : "border-border bg-transparent text-muted-foreground hover:border-border hover:text-foreground/70"
        }
      `}
    >
      {active && (
        <motion.div
          layoutId={`indicator-${label}`}
          className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-500"
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
      <span className="font-mono text-[11px] tracking-wide block">{label}</span>
      {sublabel && (
        <span className="font-mono text-[9px] text-muted-foreground/50 block mt-0.5">{sublabel}</span>
      )}
    </motion.button>
  )
}

interface GroupProps {
  label: string
  step: string
  children: React.ReactNode
}

function Group({ label, step, children }: GroupProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-3">
        <span className="font-mono text-[9px] text-amber-500/60 tracking-widest">{step}</span>
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[9px] tracking-[0.15em] uppercase text-muted-foreground/60">
          {label}
        </span>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  )
}

export function ConstraintPanel({ constraints, onChange }: ConstraintPanelProps) {
  const s = <K extends keyof Constraints>(key: K, value: Constraints[K]) =>
    set(constraints, onChange, key, value)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <motion.div
            className="h-1.5 w-1.5 rounded-full bg-amber-500"
            animate={{ opacity: [1, 0.3, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-amber-500/70">
            Constraints
          </span>
        </div>
        <p className="font-serif text-xs text-muted-foreground leading-relaxed">
          Define your system requirements. The architecture updates instantly.
        </p>
      </div>

      {/* Traffic */}
      <Group label="Traffic" step="01">
        <Option<TrafficLevel>
          value="100_rps"
          active={constraints.traffic === "100_rps"}
          label="100 RPS"
          sublabel="Early stage / internal tool"
          onClick={() => s("traffic", "100_rps")}
        />
        <Option<TrafficLevel>
          value="10k_rps"
          active={constraints.traffic === "10k_rps"}
          label="10K RPS"
          sublabel="Growing product"
          onClick={() => s("traffic", "10k_rps")}
        />
        <Option<TrafficLevel>
          value="500k_rps"
          active={constraints.traffic === "500k_rps"}
          label="500K RPS"
          sublabel="High scale / production"
          onClick={() => s("traffic", "500k_rps")}
        />
      </Group>

      {/* Pattern */}
      <Group label="Pattern" step="02">
        <Option<ReadWritePattern>
          value="read_heavy"
          active={constraints.pattern === "read_heavy"}
          label="Read-heavy"
          sublabel="~80% reads, 20% writes"
          onClick={() => s("pattern", "read_heavy")}
        />
        <Option<ReadWritePattern>
          value="write_heavy"
          active={constraints.pattern === "write_heavy"}
          label="Write-heavy"
          sublabel="~30% reads, 70% writes"
          onClick={() => s("pattern", "write_heavy")}
        />
        <Option<ReadWritePattern>
          value="balanced"
          active={constraints.pattern === "balanced"}
          label="Balanced"
          sublabel="~50% reads, 50% writes"
          onClick={() => s("pattern", "balanced")}
        />
      </Group>

      {/* Consistency */}
      <Group label="Consistency" step="03">
        <Option<ConsistencyRequirement>
          value="strong"
          active={constraints.consistency === "strong"}
          label="Strong"
          sublabel="Every read reflects latest write"
          onClick={() => s("consistency", "strong")}
        />
        <Option<ConsistencyRequirement>
          value="eventual"
          active={constraints.consistency === "eventual"}
          label="Eventual"
          sublabel="Replicas catch up over time"
          onClick={() => s("consistency", "eventual")}
        />
      </Group>

      {/* Global */}
      <Group label="Global users" step="04">
        <Option<boolean>
          value={false}
          active={!constraints.global}
          label="Single region"
          sublabel="All users in one geography"
          onClick={() => s("global", false)}
        />
        <Option<boolean>
          value={true}
          active={constraints.global}
          label="Global"
          sublabel="Users across multiple continents"
          onClick={() => s("global", true)}
        />
      </Group>

      {/* Budget */}
      <Group label="Budget" step="05">
        <Option<BudgetLevel>
          value="low"
          active={constraints.budget === "low"}
          label="Low"
          sublabel="Startup / bootstrap"
          onClick={() => s("budget", "low")}
        />
        <Option<BudgetLevel>
          value="medium"
          active={constraints.budget === "medium"}
          label="Medium"
          sublabel="Series A / growth stage"
          onClick={() => s("budget", "medium")}
        />
        <Option<BudgetLevel>
          value="high"
          active={constraints.budget === "high"}
          label="High"
          sublabel="Enterprise / well-funded"
          onClick={() => s("budget", "high")}
        />
      </Group>

      {/* Failure tolerance */}
      <Group label="Failure tolerance" step="06">
        <Option<FailureTolerance>
          value="low"
          active={constraints.failureTolerance === "low"}
          label="Low"
          sublabel="Some downtime acceptable"
          onClick={() => s("failureTolerance", "low")}
        />
        <Option<FailureTolerance>
          value="high"
          active={constraints.failureTolerance === "high"}
          label="High"
          sublabel="99.9%+ uptime required"
          onClick={() => s("failureTolerance", "high")}
        />
      </Group>
    </div>
  )
}