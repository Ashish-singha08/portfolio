"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowLeft, Lightbulb, ArrowRight, BookOpen, Plus, Minus } from "lucide-react"
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer } from "recharts"
import type { Problem, Constraints, ArchitectureOutput, Scores, NodeId } from "./engine/types"

const TYPE_COLORS: Record<string, { border: string; bg: string; icon: string }> = {
  client:  { border: "border-foreground/30", bg: "bg-background",    icon: "text-foreground/50" },
  infra:   { border: "border-amber-500/50",  bg: "bg-amber-500/05",  icon: "text-amber-500/70" },
  compute: { border: "border-blue-400/40",   bg: "bg-blue-400/05",   icon: "text-blue-400/70" },
  storage: { border: "border-emerald-400/40",bg: "bg-emerald-400/05",icon: "text-emerald-400/70" },
  queue:   { border: "border-purple-400/40", bg: "bg-purple-400/05", icon: "text-purple-400/70" },
  region:  { border: "border-amber-500/25",  bg: "bg-amber-500/03",  icon: "text-amber-500/40" },
}

const NODE_ICONS: Record<string, string> = {
  client: "◈", cdn: "⬡", geodns: "◎", loadbalancer: "⊟",
  circuitbreaker: "⊗", appserver: "▣", cache: "◆",
  database: "⊕", replica: "⊕", queue: "▷", worker: "◧", region2: "⬡",
}

const LAYER_X_PCT: Record<number, number> = { 1: 8, 2: 22, 3: 38, 4: 56, 5: 76 }
const NODE_W = 88
const NODE_H = 52
const CANVAS_H = 400
const REF_W = 900

// ─── User diagram builder ─────────────────────────────────────────────────────

const ALL_NODE_META: Record<string, { label: string; sublabel: string; layer: number; type: string }> = {
  client:         { label: "Client",          sublabel: "Browser / Mobile",  layer: 1, type: "client" },
  cdn:            { label: "CDN",             sublabel: "Edge Cache",         layer: 2, type: "infra" },
  geodns:         { label: "GeoDNS",          sublabel: "Geo Routing",        layer: 2, type: "infra" },
  loadbalancer:   { label: "Load Balancer",   sublabel: "L7 / Round-robin",   layer: 3, type: "infra" },
  circuitbreaker: { label: "Circuit Breaker", sublabel: "Fault tolerance",    layer: 3, type: "infra" },
  appserver:      { label: "App Servers",     sublabel: "Stateless",          layer: 4, type: "compute" },
  region2:        { label: "Region 2",        sublabel: "Failover cluster",   layer: 4, type: "region" },
  cache:          { label: "Redis Cache",     sublabel: "In-memory",          layer: 5, type: "storage" },
  database:       { label: "Primary DB",      sublabel: "PostgreSQL",         layer: 5, type: "storage" },
  replica:        { label: "Read Replicas",   sublabel: "×2 async",           layer: 5, type: "storage" },
  queue:          { label: "Message Queue",   sublabel: "Async writes",       layer: 5, type: "queue" },
  worker:         { label: "Workers",         sublabel: "Background jobs",    layer: 4, type: "compute" },
}

const BASE_IDS: NodeId[] = ["client", "appserver", "database"]

const POSSIBLE_CONNECTIONS: Array<{ from: NodeId; to: NodeId; style?: "solid" | "dashed" }> = [
  { from: "client",         to: "geodns" },
  { from: "client",         to: "cdn" },
  { from: "client",         to: "loadbalancer" },
  { from: "geodns",         to: "loadbalancer" },
  { from: "cdn",            to: "loadbalancer",   style: "dashed" },
  { from: "loadbalancer",   to: "circuitbreaker" },
  { from: "loadbalancer",   to: "appserver" },
  { from: "circuitbreaker", to: "appserver" },
  { from: "appserver",      to: "cache" },
  { from: "appserver",      to: "database" },
  { from: "appserver",      to: "queue" },
  { from: "appserver",      to: "replica",        style: "dashed" },
  { from: "appserver",      to: "region2",        style: "dashed" },
  { from: "queue",          to: "worker" },
  { from: "database",       to: "replica",        style: "dashed" },
  { from: "worker",         to: "database",       style: "dashed" },
]

function buildUserDiagram(pickedIds: Set<NodeId>): { nodes: { id: NodeId; label: string; sublabel?: string; layer: number; slot: number; type: string }[]; connections: typeof POSSIBLE_CONNECTIONS } {
  const allIds = new Set<NodeId>([...BASE_IDS, ...pickedIds])

  const byLayer = new Map<number, NodeId[]>()
  for (const id of allIds) {
    const meta = ALL_NODE_META[id]
    if (!meta) continue
    if (!byLayer.has(meta.layer)) byLayer.set(meta.layer, [])
    byLayer.get(meta.layer)!.push(id)
  }

  const nodes: { id: NodeId; label: string; sublabel?: string; layer: number; slot: number; type: string }[] = []
  byLayer.forEach((layerIds, layer) => {
    layerIds.forEach((id, slot) => {
      const meta = ALL_NODE_META[id]
      nodes.push({ id, label: meta.label, sublabel: meta.sublabel, layer, slot, type: meta.type })
    })
  })

  const connections = POSSIBLE_CONNECTIONS.filter(c => allIds.has(c.from) && allIds.has(c.to))
  // Direct client → appserver only when no gateway is picked
  if (!allIds.has("loadbalancer") && !allIds.has("circuitbreaker") && !allIds.has("geodns")) {
    connections.push({ from: "client", to: "appserver" })
  }

  return { nodes, connections }
}

// ─── Trade-off Radar ──────────────────────────────────────────────────────────

const RADAR_LABELS: { key: keyof Scores; label: string; invert?: boolean }[] = [
  { key: "latency",      label: "Latency" },
  { key: "scalability",  label: "Scale" },
  { key: "cost",         label: "Cost Eff.", invert: true },
  { key: "consistency",  label: "Consistency" },
  { key: "complexity",   label: "Simplicity", invert: true },
]

function TradeoffRadar({ scores }: { scores: Scores }) {
  const data = RADAR_LABELS.map(({ key, label, invert }) => ({
    metric: label,
    value: invert ? 100 - scores[key] : scores[key],
    raw: scores[key],
  }))

  return (
    <div className="border border-border bg-card/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-mono text-[9px] text-muted-foreground/40 tracking-widest">TRADE-OFF PROFILE</p>
        <p className="font-mono text-[8px] text-muted-foreground/25">updates as you design</p>
      </div>
      <div className="flex flex-col sm:flex-row gap-4 items-center">
        <div className="w-full sm:w-[180px] sm:shrink-0" style={{ height: 160 }}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={data} cx="50%" cy="50%" outerRadius="72%">
              <PolarGrid stroke="rgba(255,255,255,0.05)" />
              <PolarAngleAxis
                dataKey="metric"
                tick={{ fill: "rgba(255,255,255,0.30)", fontSize: 8, fontFamily: "monospace" }}
                tickLine={false}
              />
              <Radar
                name="design"
                dataKey="value"
                stroke="rgba(245,158,11,0.65)"
                fill="rgba(245,158,11,0.10)"
                strokeWidth={1.5}
                dot={{ r: 2, fill: "rgba(245,158,11,0.8)", strokeWidth: 0 }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex-1 grid grid-cols-1 gap-2">
          {data.map(d => (
            <div key={d.metric} className="flex items-center gap-2">
              <div className="flex-1">
                <div className="flex justify-between mb-0.5">
                  <span className="font-mono text-[8px] text-muted-foreground/50">{d.metric}</span>
                  <span className="font-mono text-[8px] text-amber-500/70">{d.value}</span>
                </div>
                <div className="h-px bg-border overflow-hidden">
                  <motion.div
                    className="h-full bg-amber-500/50"
                    initial={{ width: 0 }}
                    animate={{ width: `${d.value}%` }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BlueprintDiagram({ nodes, connections, emptyLabel }: {
  nodes: { id: NodeId; label: string; sublabel?: string; layer: number; slot: number; type: string }[]
  connections: { from: NodeId; to: NodeId; style?: "solid" | "dashed" }[]
  emptyLabel?: string
}) {
  const byLayer = new Map<number, typeof nodes>()
  for (const n of nodes) {
    if (!byLayer.has(n.layer)) byLayer.set(n.layer, [])
    byLayer.get(n.layer)!.push(n)
  }

  const positions = new Map<string, { x: number; y: number }>()
  byLayer.forEach((layerNodes, layer) => {
    const xPct = LAYER_X_PCT[layer] ?? 50
    const count = layerNodes.length
    layerNodes.forEach((node, idx) => {
      const yPct = count === 1 ? 50 : 20 + (idx / (count - 1)) * 60
      positions.set(node.id, { x: xPct, y: yPct })
    })
  })

  const nodeMap = new Map(nodes.map(n => [n.id, n]))

  function getCenter(id: string) {
    const pos = positions.get(id)
    if (!pos) return { cx: 0, cy: 0 }
    return { cx: (pos.x / 100) * REF_W, cy: (pos.y / 100) * CANVAS_H }
  }

  return (
    <div className="relative border border-border bg-card/20 overflow-hidden h-[240px] sm:h-[300px] md:h-[400px]">
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.03]">
        <defs>
          <pattern id="g" width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#g)" className="text-foreground" />
      </svg>
      <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none">
        <span className="font-mono text-[8px] tracking-[0.25em] uppercase text-muted-foreground/20">Architecture Blueprint</span>
      </div>

      <svg className="absolute inset-0 pointer-events-none" viewBox={`0 0 ${REF_W} ${CANVAS_H}`} preserveAspectRatio="xMidYMid meet" style={{ zIndex: 1 }}>
        <defs>
          <marker id="arr" markerWidth="5" markerHeight="4" refX="5" refY="2" orient="auto">
            <polygon points="0 0,5 2,0 4" fill="rgba(245,158,11,0.4)" />
          </marker>
          <marker id="arrd" markerWidth="5" markerHeight="4" refX="5" refY="2" orient="auto">
            <polygon points="0 0,5 2,0 4" fill="rgba(255,255,255,0.12)" />
          </marker>
        </defs>
        <AnimatePresence>
          {connections.map((conn, i) => {
            if (!nodeMap.has(conn.from) || !nodeMap.has(conn.to)) return null
            const f = getCenter(conn.from)
            const t = getCenter(conn.to)
            const cpx = f.cx + (t.cx - f.cx) * 0.5
            const d = `M ${f.cx} ${f.cy} C ${cpx} ${f.cy} ${cpx} ${t.cy} ${t.cx} ${t.cy}`
            const isDashed = conn.style === "dashed"
            return (
              <motion.path key={`${conn.from}-${conn.to}`} d={d} fill="none"
                stroke={isDashed ? "rgba(255,255,255,0.08)" : "rgba(245,158,11,0.3)"}
                strokeWidth={isDashed ? 1 : 1.5}
                strokeDasharray={isDashed ? "4 3" : undefined}
                markerEnd={isDashed ? "url(#arrd)" : "url(#arr)"}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, delay: i * 0.04 }}
              />
            )
          })}
        </AnimatePresence>
      </svg>

      <div className="absolute inset-0" style={{ zIndex: 2 }}>
        <AnimatePresence>
          {nodes.map(node => {
            const pos = positions.get(node.id)
            if (!pos) return null
            const colors = TYPE_COLORS[node.type] ?? TYPE_COLORS.infra
            const icon = NODE_ICONS[node.id] ?? "◻"
            return (
              <motion.div key={node.id}
                className={`absolute flex flex-col items-center justify-center border ${colors.border} ${colors.bg}`}
                style={{
                  left: `calc(${pos.x}% - ${NODE_W / 2}px)`,
                  top: `calc(${pos.y}% - ${NODE_H / 2}px)`,
                  width: NODE_W, height: NODE_H,
                }}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className={`text-sm ${colors.icon} leading-none mb-0.5`}>{icon}</span>
                <span className="font-mono text-[8px] text-foreground/70 text-center px-1 leading-tight">{node.label}</span>
                {node.sublabel && <span className="font-mono text-[7px] text-muted-foreground/40 text-center px-1">{node.sublabel}</span>}
              </motion.div>
            )
          })}
        </AnimatePresence>
        {nodes.length <= 3 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <p className="font-mono text-[9px] tracking-widest uppercase text-muted-foreground/20">
              {emptyLabel ?? "Add components below to build your architecture"}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function Option({ label, sublabel, active, onClick }: {
  label: string; sublabel?: string; active: boolean; hint?: string; onClick: () => void
}) {
  return (
    <motion.button onClick={onClick} whileTap={{ scale: 0.97 }}
      className={`relative w-full text-left px-3 py-2.5 border transition-all duration-200 ${active ? "border-amber-500/50 bg-amber-500/06 text-foreground" : "border-border bg-transparent text-muted-foreground hover:text-foreground/70"}`}>
      {active && <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-500" />}
      <span className="font-mono text-[10px] tracking-wide block">{label}</span>
      {sublabel && <span className="font-mono text-[8px] text-muted-foreground/40 block mt-0.5">{sublabel}</span>}
    </motion.button>
  )
}

function Group({ step, label, context, hint, children }: { step: string; label: string; context: string; hint?: string; children: React.ReactNode }) {
  const [showHint, setShowHint] = useState(false)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 mb-1">
        <span className="font-mono text-[9px] text-amber-500/50 tracking-widest">{step}</span>
        <span className="h-px flex-1 bg-border" />
        <span className="font-mono text-[8px] tracking-[0.15em] uppercase text-muted-foreground/40">{label}</span>
        {hint && (
          <button onClick={() => setShowHint(v => !v)}
            className={`transition-colors ${showHint ? "text-amber-500" : "text-muted-foreground/25 hover:text-muted-foreground/50"}`}
            title="I'm stuck — show hint">
            <Lightbulb className="h-3 w-3" />
          </button>
        )}
      </div>
      <AnimatePresence>
        {showHint && hint && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border border-amber-500/20 bg-amber-500/04 px-3 py-2 mb-1">
            <p className="font-serif text-[11px] text-amber-200/60 leading-relaxed">{hint}</p>
          </motion.div>
        )}
      </AnimatePresence>
      {!showHint && <p className="font-serif text-[11px] text-muted-foreground/55 leading-relaxed mb-2 italic">{context}</p>}
      {children}
    </div>
  )
}

// ─── Component Palette ────────────────────────────────────────────────────────

const PALETTE_ITEMS: { id: NodeId; label: string; sublabel: string; articleSlug?: string }[] = [
  { id: "loadbalancer",   label: "Load Balancer",   sublabel: "Distribute traffic across servers",  articleSlug: "load-balancer" },
  { id: "cdn",            label: "CDN",             sublabel: "Cache content at the edge",          articleSlug: "cdn" },
  { id: "geodns",         label: "GeoDNS",          sublabel: "Route users to nearest region",      articleSlug: "geodns" },
  { id: "circuitbreaker", label: "Circuit Breaker", sublabel: "Prevent cascading failures",         articleSlug: "circuit-breaker" },
  { id: "cache",          label: "Redis Cache",     sublabel: "In-memory fast reads",               articleSlug: "redis-cache" },
  { id: "replica",        label: "Read Replicas",   sublabel: "Scale read queries",                 articleSlug: "read-replicas" },
  { id: "queue",          label: "Message Queue",   sublabel: "Async write processing",             articleSlug: "message-queue" },
  { id: "worker",         label: "Workers",         sublabel: "Background job processing",          articleSlug: "background-workers" },
  { id: "region2",        label: "Region 2",        sublabel: "Multi-region failover cluster" },
]

function ComponentPalette({ picked, onChange }: { picked: Set<NodeId>; onChange: (s: Set<NodeId>) => void }) {
  function toggle(id: NodeId) {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id); else next.add(id)
    onChange(next)
  }

  return (
    <div className="border border-border bg-card/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-mono text-[9px] text-muted-foreground/40 tracking-widest">YOUR COMPONENTS</p>
        <p className="font-mono text-[8px] text-muted-foreground/25">pick what this architecture needs</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {PALETTE_ITEMS.map(item => {
          const active = picked.has(item.id)
          return (
            <div key={item.id} className={`relative flex items-center gap-2 border transition-all duration-200 px-3 py-2 ${active ? "border-amber-500/50 bg-amber-500/06" : "border-border bg-transparent"}`}>
              {active && <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-amber-500" />}
              <button onClick={() => toggle(item.id)} className="flex items-center gap-2 flex-1 text-left min-w-0">
                <div className={`shrink-0 h-4 w-4 border flex items-center justify-center transition-colors ${active ? "border-amber-500/60 bg-amber-500/15" : "border-border"}`}>
                  {active
                    ? <Minus className="h-2.5 w-2.5 text-amber-500" />
                    : <Plus className="h-2.5 w-2.5 text-muted-foreground/40" />}
                </div>
                <div className="min-w-0">
                  <span className={`font-mono text-[10px] tracking-wide block ${active ? "text-foreground" : "text-muted-foreground"}`}>{item.label}</span>
                  <span className="font-mono text-[8px] text-muted-foreground/35 block truncate">{item.sublabel}</span>
                </div>
              </button>
              {item.articleSlug && (
                <a href={`/insights/systems/${item.articleSlug}`} target="_blank" rel="noopener noreferrer"
                  className="shrink-0 text-muted-foreground/20 hover:text-amber-500/60 transition-colors ml-1"
                  title={`Read: What is ${item.label}?`}>
                  <BookOpen className="h-4 w-4" />
                </a>
              )}
            </div>
          )
        })}
      </div>
      {picked.size === 0 && (
        <p className="font-mono text-[8px] text-muted-foreground/20 text-center mt-3">
          Nothing selected — add the components you think this system needs
        </p>
      )}
    </div>
  )
}

interface DesignCanvasProps {
  problem: Problem; constraints: Constraints; output: ArchitectureOutput
  pickedComponents: Set<NodeId>
  onConstraintsChange: (c: Constraints) => void
  onPickedChange: (s: Set<NodeId>) => void
  onEvaluate: () => void; onBack: () => void
}

export function DesignCanvas({ problem, constraints, output, pickedComponents, onConstraintsChange, onPickedChange, onEvaluate, onBack }: DesignCanvasProps) {
  function set<K extends keyof Constraints>(key: K, value: Constraints[K]) {
    onConstraintsChange({ ...constraints, [key]: value })
  }

  return (
    <div className="px-6 md:px-12 lg:px-16 py-8">
      <motion.button onClick={onBack} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors mb-6">
        <ArrowLeft className="h-3 w-3" /> Requirements
      </motion.button>

      <div className="flex items-center gap-3 mb-6">
        <span className="text-xl">{problem.icon}</span>
        <div>
          <h2 className="font-display font-bold text-foreground text-lg">{problem.title}</h2>
          <p className="font-mono text-[9px] text-muted-foreground/50 tracking-wide">Make your decisions — tap 💡 if you're stuck</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
        <div className="space-y-5 lg:sticky lg:top-32 lg:self-start">
          <div className="border border-border bg-card/30 p-4 space-y-5">
            <Group step="01" label="Traffic" context={problem.constraintContext.traffic} hint={problem.hints.traffic}>
              <Option label="100 RPS" sublabel="Early / internal" active={constraints.traffic === "100_rps"} onClick={() => set("traffic", "100_rps")} />
              <Option label="10K RPS" sublabel="Growing product" active={constraints.traffic === "10k_rps"} onClick={() => set("traffic", "10k_rps")} />
              <Option label="500K RPS" sublabel="High scale" active={constraints.traffic === "500k_rps"} onClick={() => set("traffic", "500k_rps")} />
            </Group>
            <Group step="02" label="Pattern" context={problem.constraintContext.pattern} hint={problem.hints.pattern}>
              <Option label="Read-heavy" sublabel="~80% reads" active={constraints.pattern === "read_heavy"} onClick={() => set("pattern", "read_heavy")} />
              <Option label="Write-heavy" sublabel="~70% writes" active={constraints.pattern === "write_heavy"} onClick={() => set("pattern", "write_heavy")} />
              <Option label="Balanced" sublabel="~50/50" active={constraints.pattern === "balanced"} onClick={() => set("pattern", "balanced")} />
            </Group>
            <Group step="03" label="Consistency" context={problem.constraintContext.consistency} hint={problem.hints.consistency}>
              <Option label="Strong" sublabel="Every read = latest write" active={constraints.consistency === "strong"} onClick={() => set("consistency", "strong")} />
              <Option label="Eventual" sublabel="Replicas catch up" active={constraints.consistency === "eventual"} onClick={() => set("consistency", "eventual")} />
            </Group>
            <Group step="04" label="Global" context={problem.constraintContext.global} hint={problem.hints.global}>
              <Option label="Single region" sublabel="One geography" active={!constraints.global} onClick={() => set("global", false)} />
              <Option label="Global" sublabel="Multi-continent" active={constraints.global} onClick={() => set("global", true)} />
            </Group>
            <Group step="05" label="Budget" context={problem.constraintContext.budget} hint={problem.hints.budget}>
              <Option label="Low" sublabel="Bootstrap" active={constraints.budget === "low"} onClick={() => set("budget", "low")} />
              <Option label="Medium" sublabel="Series A" active={constraints.budget === "medium"} onClick={() => set("budget", "medium")} />
              <Option label="High" sublabel="Enterprise" active={constraints.budget === "high"} onClick={() => set("budget", "high")} />
            </Group>
            <Group step="06" label="Failure tolerance" context={problem.constraintContext.failureTolerance} hint={problem.hints.failureTolerance}>
              <Option label="Low" sublabel="Some downtime OK" active={constraints.failureTolerance === "low"} onClick={() => set("failureTolerance", "low")} />
              <Option label="High" sublabel="99.9%+ uptime" active={constraints.failureTolerance === "high"} onClick={() => set("failureTolerance", "high")} />
            </Group>
          </div>

          <motion.button onClick={onEvaluate} whileTap={{ scale: 0.97 }}
            className="w-full flex items-center justify-center gap-2 font-mono text-[10px] tracking-[0.15em] uppercase bg-amber-500 text-black py-3 hover:bg-amber-400 transition-colors">
            Evaluate my design <ArrowRight className="h-3.5 w-3.5" />
          </motion.button>
          <p className="font-mono text-[8px] text-muted-foreground/25 text-center">Scored against real production architecture</p>
        </div>

        <div className="space-y-4 min-w-0">
          {(() => { const d = buildUserDiagram(pickedComponents); return <BlueprintDiagram nodes={d.nodes} connections={d.connections} /> })()}
          <ComponentPalette picked={pickedComponents} onChange={onPickedChange} />
          <TradeoffRadar scores={output.scores} />
        </div>
      </div>
    </div>
  )
}