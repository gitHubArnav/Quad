export type ApplicationPromptProgress = { id: string; required: boolean; maxWords?: number | null };

export function countRequiredAnswers(prompts: ApplicationPromptProgress[], answers: Record<string, string>) {
  const required = prompts.filter((prompt) => prompt.required);
  const completed = required.filter((prompt) => {
    const answer = answers[prompt.id]?.trim() ?? "";
    const withinWordLimit = !prompt.maxWords || answer.split(/\s+/).filter(Boolean).length <= prompt.maxWords;
    return Boolean(answer) && withinWordLimit;
  }).length;
  return { required: required.length, completed };
}

