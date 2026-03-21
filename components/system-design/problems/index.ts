// problems/index.ts
import { urlShortener } from "./url-shortener"
import { twitterFeed } from "./twitter-feed"
import { whatsappChat } from "./whatsapp"
import { netflixStreaming, uberRideMatching, googleDrive } from "./others"
import type { Problem } from "../engine/types"

export const PROBLEMS: Problem[] = [
  urlShortener,
  twitterFeed,
  whatsappChat,
  netflixStreaming,
  uberRideMatching,
  googleDrive,
]

export function getProblem(id: string): Problem | undefined {
  return PROBLEMS.find(p => p.id === id)
}