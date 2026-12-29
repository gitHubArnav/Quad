// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Dialog } from "@/components/ui/Dialog";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute("open", "");
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
  }
});

function mount(open: boolean) {
  const container = document.createElement("div");
  document.body.append(container);
  const root: Root = createRoot(container);
  act(() => root.render(React.createElement(Dialog, { open, onClose: () => undefined, title: "Example", children: null })));
  return {
    container,
    unmount: () => act(() => root.unmount()),
  };
}

beforeEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.overflow = "";
});

describe("shared dialog scroll lifecycle", () => {
  it("does not leave document scrolling disabled when a dialog unmounts while open", () => {
    const view = mount(true);
    expect(view.container.querySelector("dialog")?.open).toBe(true);

    view.unmount();

    expect(document.documentElement.style.overflow).toBe("");
  });

  it("releases the native modal state when the dialog closes", () => {
    const view = mount(true);
    const dialog = view.container.querySelector("dialog")!;

    act(() => dialog.close());

    expect(dialog.open).toBe(false);
    expect(document.documentElement.style.overflow).toBe("");
    view.unmount();
  });
});
