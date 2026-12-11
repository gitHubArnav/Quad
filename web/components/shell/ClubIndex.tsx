"use client";
import { createContext, useContext, type ReactNode } from "react";

export type PaletteClub = { id: string; slug: string; name: string; category: string; tags: string[]; selectivity: "application" | "open" | "unknown" };

const Ctx = createContext<PaletteClub[]>([]);

/** Holds the cached lightweight club index for the command palette and live filters. */
export function ClubIndexProvider({ clubs, children }: { clubs: PaletteClub[]; children: ReactNode }) {
  return <Ctx.Provider value={clubs}>{children}</Ctx.Provider>;
}

export function useClubIndex() {
  return useContext(Ctx);
}

export { normalize, matchRank } from "@/lib/search";
