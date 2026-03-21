"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion } from "framer-motion"
import { Menu, X } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

const navItems = [
  { label: "Expertise", href: "#expertise" },
  { label: "Experience", href: "#experience" },
  { label: "Projects", href: "#projects" },
  { label: "Stack", href: "#stack" },
  { label: "Insights", href: "/insights" },
  { label: "Contact", href: "#contact" },
  { label: "Studio", href: "/system-design" },
]

export function Navbar() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeHash, setActiveHash] = useState<string | null>(null)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  function isActive(href: string) {
    if (href.startsWith("/")) return pathname === href || pathname.startsWith(href + "/")
    return activeHash === href
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-background/90 backdrop-blur-xl border-b border-border"
          : "bg-transparent border-b border-transparent"
      }`}
    >
      <nav className="flex items-center justify-between px-6 md:px-12 lg:px-24 h-16">
        <Link
          href="/"
          className="font-mono text-sm font-semibold text-foreground tracking-tight hover:opacity-60 transition-opacity"
        >
          AS.
        </Link>

        <ul className="hidden md:flex items-center gap-8">
          {navItems.map((item) => {
            const isRoute = item.href.startsWith("/")
            const active = isActive(item.href)

            const content = (
              <span className="relative flex flex-col items-center gap-1">
                <span className={`text-[11px] font-medium tracking-widest uppercase transition-colors duration-300 ${
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>
                  {item.label}
                </span>
                {active && (
                  <motion.span
                    layoutId="nav-indicator"
                    className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 h-px w-full bg-amber-500"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
              </span>
            )

            return (
              <li key={item.label}>
                {isRoute ? (
                  <Link href={item.href} onClick={() => setActiveHash(null)}>
                    {content}
                  </Link>
                ) : (
                  <a href={item.href} onClick={() => setActiveHash(item.href)}>
                    {content}
                  </a>
                )}
              </li>
            )
          })}
        </ul>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <button
            onClick={() => setOpen(!open)}
            className="md:hidden text-foreground"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="md:hidden bg-background/95 backdrop-blur-xl border-b border-border">
          <ul className="flex flex-col py-6 px-6">
            {navItems.map((item, i) => {
              const isRoute = item.href.startsWith("/")
              const active = isActive(item.href)
              const inner = (
                <>
                  <span className={`font-mono text-xs w-6 transition-colors ${active ? "text-amber-500" : "text-muted-foreground"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className={`text-sm tracking-wide transition-colors ${active ? "text-foreground" : ""}`}>
                    {item.label}
                  </span>
                  {active && <span className="ml-auto h-px w-4 bg-amber-500" />}
                </>
              )
              const classes = "flex items-center gap-4 py-4 text-foreground transition-colors border-b border-border"
              return (
                <li key={item.label}>
                  {isRoute ? (
                    <Link href={item.href} onClick={() => { setOpen(false); setActiveHash(null) }} className={classes}>
                      {inner}
                    </Link>
                  ) : (
                    <a href={item.href} onClick={() => { setOpen(false); setActiveHash(item.href) }} className={classes}>
                      {inner}
                    </a>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </header>
  )
}
