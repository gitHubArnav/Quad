// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Toggle } from "@/components/ui/Field";
import { Chip } from "@/components/ui/Chip";
import { HoldToConfirmButton } from "@/components/ui/HoldToConfirmButton";
import type { ClubSummary } from "@/lib/types";

const { saveClubApplication } = vi.hoisted(() => ({ saveClubApplication: vi.fn() }));
vi.mock("@/app/(app)/actions/applications", () => ({ saveClubApplication }));
import { ApplicationForm } from "@/app/(app)/clubs/[slug]/apply/application-form";
import { answerToPlainText, countRequiredAnswers, countWords, sanitizeAnswerHtml } from "@/lib/application-progress";

const club = {
  id: "club-1", slug: "sample-club", name: "Sample Club", category: "Technology", tags: [], majors: [],
  memberType: "undergraduate", commitmentMin: null, commitmentMax: null, meetingDays: [], shortDescription: null,
  logoUrl: null, saveCount: 0, cycles: [], nextEventAt: null,
} as ClubSummary;

function mount(element: React.ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root: Root = createRoot(container);
  act(() => root.render(element));
  return {
    container,
    rerender: (next: React.ReactNode) => act(() => root.render(next)),
    unmount: () => act(() => root.unmount()),
  };
}

function click(element: Element) { act(() => (element as HTMLElement).click()); }
function button(container: HTMLElement, text: RegExp | string) {
  const found = Array.from(container.querySelectorAll("button")).find((item) => text instanceof RegExp ? text.test(`${item.textContent} ${item.getAttribute("aria-label") ?? ""}`) : item.textContent?.trim() === text);
  if (!found) throw new Error(`Button not found: ${String(text)}`);
  return found;
}
async function flush() { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); }

beforeEach(() => { saveClubApplication.mockReset(); document.body.replaceChildren(); });

describe("Quad interaction controls", () => {
  it("toggles on and off with the accessible switch state", () => {
    const onChange = vi.fn();
    const view = mount(React.createElement(Toggle, { label: "Email reminders", checked: false, onChange }));
    const toggle = view.container.querySelector('[role="switch"]')!;
    click(toggle);
    expect(onChange).toHaveBeenLastCalledWith(true);
    view.rerender(React.createElement(Toggle, { label: "Email reminders", checked: true, onChange }));
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    click(toggle);
    expect(onChange).toHaveBeenLastCalledWith(false);
    view.unmount();
  });

  it("runs pill selection and updates the selected state", () => {
    const onClick = vi.fn();
    const view = mount(React.createElement(Chip, { selected: false, onClick, children: "Technology" }));
    const pill = button(view.container, "Technology");
    click(pill);
    expect(onClick).toHaveBeenCalledOnce();
    expect(pill.className).toContain("chip-squash");
    view.rerender(React.createElement(Chip, { selected: true, onClick, children: "Technology" }));
    expect(pill.getAttribute("aria-pressed")).toBe("true");
    view.unmount();
  });

  it("cancels an early hold and confirms only after the full pointer hold", async () => {
    let now = 100;
    let queuedFrame: FrameRequestCallback | undefined;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { queuedFrame = callback; return 1; }));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const onConfirm = vi.fn();
    const view = mount(React.createElement(HoldToConfirmButton, { onConfirm, children: "Delete account" }));
    const confirm = view.container.querySelector("button")!;
    const down = (id: number) => {
      const event = new MouseEvent("pointerdown", { bubbles: true, button: 0 });
      Object.defineProperty(event, "pointerId", { value: id });
      act(() => confirm.dispatchEvent(event));
    };

    down(1);
    now = 500;
    act(() => queuedFrame?.(now));
    act(() => confirm.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, button: 0 })));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(view.container.querySelector('[role="status"]')?.textContent).toContain("Hold canceled");

    now = 1000;
    down(2);
    now = 2200;
    await act(async () => { queuedFrame?.(now); await Promise.resolve(); });
    expect(onConfirm).toHaveBeenCalledOnce();
    view.unmount();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("handles rapid typing, preserves formatted HTML, and strips tags when counting words", () => {
    const view = mount(React.createElement(ApplicationForm, {
      club,
      prompts: [{ id: "p1", prompt: "Why this club?", required: true, maxWords: 3 }],
      initialAnswers: { p1: '<b onclick="alert(1)">Hello</b><script>alert(1)</script>' },
      resumeName: null,
    }));
    const editor = view.container.querySelector<HTMLElement>('[contenteditable="true"]')!;
    const hidden = view.container.querySelector<HTMLInputElement>('input[name="answer:p1"]')!;
    expect(editor.innerHTML).toBe("<b>Hello</b>");

    for (const next of ["<b>Hello</b> ", "<b>Hello</b> world", "<b>Hello</b> world&nbsp;<b>again</b>", "<b>Hello</b> world<br>again"]) {
      act(() => {
        editor.innerHTML = next;
        editor.dispatchEvent(new Event("input", { bubbles: true }));
      });
    }

    expect(editor.innerHTML).toBe("<b>Hello</b> world<br>again");
    expect(hidden.value).toBe("<b>Hello</b> world<br>again");
    expect(view.container.textContent).toContain("3 / 3 words");
    expect(view.container.textContent).not.toContain("Over the limit");
    expect(countWords("un<b>believ</b>able")).toBe(1);
    expect(countWords("<b><br></b>")).toBe(0);
    expect(answerToPlainText("<div>Hello</div><div>world&nbsp;!</div>")).toBe("Hello world !");
    expect(countRequiredAnswers([{ id: "p1", required: true, maxWords: 2 }], { p1: "<b><br></b>" })).toEqual({ required: 1, completed: 0 });
    expect(countRequiredAnswers([{ id: "p1", required: true, maxWords: 2 }], { p1: "<b>one</b> <i>two</i>" })).toEqual({ required: 1, completed: 1 });
    expect(sanitizeAnswerHtml('<img src=x onerror=alert(1)><p class="x">Hi</p>')).toBe("<p>Hi</p>");

    act(() => {
      editor.innerHTML = "<b>One</b> two three four";
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(view.container.textContent).toContain("4 / 3 words · Over the limit");
    expect(button(view.container, "Save draft").disabled).toBe(true);
    view.unmount();
  });

  it("keeps answers after failure, blocks duplicate saves, and allows retry", async () => {
    let finish: ((value: unknown) => void) | undefined;
    saveClubApplication.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const view = mount(React.createElement(ApplicationForm, { club, prompts: [{ id: "p1", prompt: "Why this club?", required: false, maxWords: null }], initialAnswers: {}, resumeName: null }));
    const answer = view.container.querySelector<HTMLElement>('[contenteditable="true"]')!;
    act(() => {
      answer.innerHTML = "I want to build with this team.";
      answer.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const saveDraft = button(view.container, "Save draft");
    click(saveDraft);
    expect(saveClubApplication).toHaveBeenCalledOnce();
    expect(button(view.container, /Saving/).disabled).toBe(true);
    click(button(view.container, /Saving/));
    expect(saveClubApplication).toHaveBeenCalledOnce();

    await act(async () => { finish?.({ ok: false, error: "Service unavailable. Try again." }); });
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain("Service unavailable");
    expect(answer.innerHTML).toBe("I want to build with this team.");

    saveClubApplication.mockResolvedValueOnce({ ok: true, data: { status: "submitted", saved: true } });
    click(view.container.querySelector<HTMLButtonElement>('button[type="submit"][value="submit"]')!);
    await flush();
    expect(view.container.querySelector('[role="status"]')?.textContent).toContain("Application submitted.");
    expect(button(view.container, /Submitted/).disabled).toBe(true);
    expect(saveClubApplication).toHaveBeenCalledTimes(2);
    view.unmount();
  });
});
