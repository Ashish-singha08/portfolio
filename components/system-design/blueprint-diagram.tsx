"use client"

import { useRef, useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import type { DiagramNode, DiagramConnection, NodeId } from "./engine/types"

interface BlueprintDiagramProps {
  nodes: DiagramNode[]
  connections: DiagramConnection[]
}

const NODE_ICONS: Record<string, string> = {
  client:         "◈",
  cdn:            "⬡",
  geodns:         "◎",
  loadbalancer:   "⊟",
  circuitbreaker: "⊗",
  appserver:      "▣",
  cache:          "◆",
  database:       "⊕",
  replica:        "⊕",
  queue:          "▷",
  worker:         "◧",
  region2:        "⬡",
}

const TYPE_COLORS: Record<string, string> = {
  client:  "border-foreground/40 bg-background",
  infra:   "border-amber-500/50 bg-amber-500/05",
  compute: "border-blue-400/40 bg-blue-400/05",
  storage: "border-emerald-400/40 bg-emerald-400/05",
  queue:   "border-purple-400/40 bg-purple-400/05",
  region:  "border-amber-500/30 bg-amber-500/03",
}

const TYPE_ICON_COLORS: Record<string, string> = {
  client:  "text-foreground/60",
  infra:   "text-amber-500/80",
  compute: "text-blue-400/80",
  storage: "text-emerald-400/80",
  queue:   "text-purple-400/80",
  region:  "text-amber-500/50",
}

interface NodePos {
  x: number
  y: number
  w: number
  h: number
}

function getNodePos(node: DiagramNode, containerW: number, containerH: number): NodePos {
  const w = containerW < 600 ? 72 : 88
  const h = 52
  return {
    x: (node.x / 100) * containerW - w / 2,
    y: (node.y / 100) * containerH - h / 2,
    w,
    h,
  }
}

function getCenterPoint(node: DiagramNode, containerW: number, containerH: number) {
  return {
    cx: (node.x / 100) * containerW,
    cy: (node.y / 100) * containerH,
  }
}

export function BlueprintDiagram({ nodes, connections }: BlueprintDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 800, h: 420 })

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const obs = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      setSize({ w: width, h: Math.max(height, 300) })
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const nodeMap = new Map(nodes.map(n => [n.id, n]))

  // Build SVG arrow paths between node centers
  function buildPath(from: NodeId, to: NodeId): string | null {
    const fromNode = nodeMap.get(from)
    const toNode = nodeMap.get(to)
    if (!fromNode || !toNode) return null
    const f = getCenterPoint(fromNode, size.w, size.h)
    const t = getCenterPoint(toNode, size.w, size.h)
    const dx = t.cx - f.cx
    const dy = t.cy - f.cy
    // Smooth cubic bezier
    const cpx = f.cx + dx * 0.5
    const cpy1 = f.cy
    const cpy2 = t.cy
    return `M ${f.cx} ${f.cy} C ${cpx} ${cpy1} ${cpx} ${cpy2} ${t.cx} ${t.cy}`
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden border border-border bg-card/30 h-[220px] sm:h-[300px] md:h-[380px]"
    >
      {/* Blueprint grid background */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        style={{ opacity: 0.04 }}
      >
        <defs>
          <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="currentColor" strokeWidth="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" className="text-foreground" />
      </svg>

      {/* Corner marks */}
      {["top-2 left-2", "top-2 right-2", "bottom-2 left-2", "bottom-2 right-2"].map((pos, i) => (
        <div key={i} className={`absolute ${pos} w-3 h-3 pointer-events-none`}>
          <div className={`absolute ${i < 2 ? "top-0" : "bottom-0"} ${i % 2 === 0 ? "left-0" : "right-0"} 
            w-full h-px bg-amber-500/30`} />
          <div className={`absolute ${i < 2 ? "top-0" : "bottom-0"} ${i % 2 === 0 ? "left-0" : "right-0"} 
            h-full w-px bg-amber-500/30`} />
        </div>
      ))}

      {/* Label */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10">
        <span className="font-mono text-[9px] tracking-[0.2em] uppercase text-muted-foreground/30">
          Architecture Blueprint
        </span>
      </div>

      {/* SVG connections layer */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
            <polygon points="0 0, 6 2, 0 4" fill="rgba(245,158,11,0.4)" />
          </marker>
          <marker id="arrowhead-dashed" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
            <polygon points="0 0, 6 2, 0 4" fill="rgba(255,255,255,0.15)" />
          </marker>
        </defs>

        <AnimatePresence>
          {connections.map((conn, i) => {
            const d = buildPath(conn.from, conn.to)
            if (!d) return null
            const isDashed = conn.style === "dashed"
            return (
              <motion.g key={`${conn.from}-${conn.to}`}>
                <motion.path
                  d={d}
                  fill="none"
                  stroke={isDashed ? "rgba(255,255,255,0.12)" : "rgba(245,158,11,0.35)"}
                  strokeWidth={isDashed ? 1 : 1.5}
                  strokeDasharray={isDashed ? "4 3" : undefined}
                  markerEnd={isDashed ? "url(#arrowhead-dashed)" : "url(#arrowhead)"}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, delay: i * 0.05, ease: "easeInOut" }}
                />
                {/* Connection label */}
                {conn.label && (() => {
                  const fromNode = nodeMap.get(conn.from)
                  const toNode = nodeMap.get(conn.to)
                  if (!fromNode || !toNode) return null
                  const f = getCenterPoint(fromNode, size.w, size.h)
                  const t = getCenterPoint(toNode, size.w, size.h)
                  return (
                    <motion.text
                      x={(f.cx + t.cx) / 2}
                      y={(f.cy + t.cy) / 2 - 6}
                      textAnchor="middle"
                      fontSize="8"
                      fill="rgba(255,255,255,0.25)"
                      fontFamily="monospace"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.4 + i * 0.05 }}
                    >
                      {conn.label}
                    </motion.text>
                  )
                })()}
              </motion.g>
            )
          })}
        </AnimatePresence>
      </svg>

      {/* Nodes layer */}
      <div className="absolute inset-0" style={{ zIndex: 2 }}>
        <AnimatePresence>
          {nodes.map((node) => {
            const pos = getNodePos(node, size.w, size.h)
            const colorClass = TYPE_COLORS[node.type] ?? TYPE_COLORS.infra
            const iconColor = TYPE_ICON_COLORS[node.type] ?? TYPE_ICON_COLORS.infra
            const icon = NODE_ICONS[node.id] ?? "◻"

            return (
              <motion.div
                key={node.id}
                className={`absolute flex flex-col items-center justify-center border ${colorClass} ${
                  node.highlight ? "ring-1 ring-amber-500/30" : ""
                }`}
                style={{
                  left: pos.x,
                  top: pos.y,
                  width: pos.w,
                  height: pos.h,
                }}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              >
                <span className={`text-base ${iconColor} leading-none mb-1`}>{icon}</span>
                <span className="font-mono text-[9px] text-foreground/80 text-center leading-tight px-1">
                  {node.label}
                </span>
                {node.sublabel && (
                  <span className="font-mono text-[7px] text-muted-foreground/50 text-center leading-tight px-1">
                    {node.sublabel}
                  </span>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

      {/* Empty state */}
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/30">
            Set constraints to generate architecture
          </p>
        </div>
      )}
    </div>
  )
}