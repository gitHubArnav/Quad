export type ApplicationPromptProgress = { id: string; required: boolean; maxWords?: number | null };

const SAFE_ANSWER_TAGS = new Set(["strong", "b", "em", "i", "u", "br", "p", "div"]);

/** Keep only safe formatting tags with no attributes for rich-text answers. */
export function sanitizeAnswerHtml(value: string): string {
  return value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (_match, slash: string, tagName: string) => {
      const tag = tagName.toLowerCase();
      if (!SAFE_ANSWER_TAGS.has(tag)) return "";
      if (tag === "br") return slash ? "" : "<br>";
      return `<${slash}${tag}>`;
    });
}

/** Extract plain text from a rich-text answer for word counting and required checks. */
export function answerToPlainText(answer: string): string {
  return answer
    .replace(/<br\s*\/?>|<\/?(?:p|div|li|ul|ol)\b[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function countPlainWords(plain: string): number {
  return plain ? plain.split(/\s+/).filter(Boolean).length : 0;
}

export function countWords(answer: string): number {
  return countPlainWords(answerToPlainText(answer));
}

export function countRequiredAnswers(prompts: ApplicationPromptProgress[], answers: Record<string, string>) {
  const required = prompts.filter((prompt) => prompt.required);
  const completed = required.filter((prompt) => {
    const answer = answerToPlainText(answers[prompt.id] ?? "");
    const withinWordLimit = !prompt.maxWords || countPlainWords(answer) <= prompt.maxWords;
    return Boolean(answer) && withinWordLimit;
  }).length;
  return { required: required.length, completed };
}

