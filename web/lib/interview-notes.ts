const prefix = "Quad interview notes v1\n";

export function readInterviewNotes(value: string): { names: string[]; notes: string } {
  if (!value.startsWith(prefix)) return { names: [], notes: value };
  try {
    const parsed = JSON.parse(value.slice(prefix.length)) as { names?: unknown; notes?: unknown };
    return {
      names: Array.isArray(parsed.names) ? parsed.names.filter((name): name is string => typeof name === "string") : [],
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch { return { names: [], notes: value }; }
}

export function writeInterviewNotes(names: string[], notes: string) {
  return names.length ? prefix + JSON.stringify({ names, notes }) : notes;
}
