const prefix = "Quad interview notes v1";

type InterviewNotes = { names: string[]; notes: string };

function parsePayload(value: string): InterviewNotes | null {
  let source = value.trim();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (source.startsWith(prefix)) {
      source = source.slice(prefix.length).trim();
      continue;
    }
    try {
      const parsed: unknown = JSON.parse(source);
      if (typeof parsed === "string") {
        source = parsed.trim();
        continue;
      }
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const record = parsed as { names?: unknown; notes?: unknown };
        return {
          names: Array.isArray(record.names) ? record.names.filter((name): name is string => typeof name === "string") : [],
          notes: typeof record.notes === "string" ? record.notes : "",
        };
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function readInterviewNotes(value: string): InterviewNotes {
  const source = value.replace(/^\uFEFF/, "").trimStart();
  const parsed = parsePayload(source);
  if (parsed) return parsed;

  const markerIndex = source.indexOf(prefix);
  if (markerIndex >= 0) {
    return { names: [], notes: source.slice(markerIndex + prefix.length).trim() };
  }
  return { names: [], notes: value };
}

export function writeInterviewNotes(names: string[], notes: string) {
  return names.length ? `${prefix}\n${JSON.stringify({ names, notes })}` : notes;
}
