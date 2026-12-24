// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubscribeForm from "./subscribe-form";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/stores/global", () => ({
  useGlobalStore: () => ({ common: { currency: { currency_symbol: "$" } } }),
}));
vi.mock("@/stores/node", () => ({
  useNode: () => ({
    getAllAvailableTags: () => [],
    getNodesWithoutTags: () => [
      { id: 1, name: "First" },
      { id: 2, name: "Second" },
    ],
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@workspace/ui/composed/editor/index", () => ({
  JSONEditor: () => null,
}));

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect = vi.fn();
      observe = vi.fn();
      unobserve = vi.fn();
    }
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function editPlan(nodes: unknown) {
  const submit = vi.fn().mockResolvedValue(true);
  render(
    <SubscribeForm
      initialValues={{
        name: "Plan",
        unit_price: 500,
        unit_time: "Month",
        nodes,
        node_tags: ["group"],
      }}
      onSubmit={submit}
      title="Edit plan"
      trigger="Edit"
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  return submit;
}

function confirmEdit() {
  fireEvent.click(screen.getByRole("button", { name: "form.confirm" }));
}

function openNodes() {
  fireEvent.mouseDown(screen.getByRole("tab", { name: "form.nodes" }));
  return {
    first: screen.getByRole("checkbox", { name: "First" }),
    second: screen.getByRole("checkbox", { name: "Second" }),
  };
}

describe("subscription node IDs", () => {
  it("saves string IDs without opening the nodes tab", async () => {
    const submit = editPlan(["1", "2"]);
    confirmEdit();
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(submit.mock.calls[0]?.[0]).toMatchObject({
      nodes: [1, 2],
      node_tags: ["group"],
    });
  });

  it("preselects IDs on reopen and supports deselecting and reselecting", async () => {
    const submit = editPlan(["1", 1]);
    fireEvent.click(screen.getByRole("button", { name: "form.cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const { first, second } = openNodes();
    expect(first.getAttribute("aria-checked")).toBe("true");
    expect(second.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(first);
    expect(first.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(second);
    fireEvent.click(first);
    confirmEdit();
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(submit.mock.calls[0]?.[0].nodes).toEqual([2, 1]);
  });

  it("removes the last string ID without leaving a hidden selection", async () => {
    const submit = editPlan(["1"]);
    const { first } = openNodes();
    expect(first.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(first);
    confirmEdit();
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(submit.mock.calls[0]?.[0].nodes).toEqual([]);
  });

  it.each([
    "not-an-id",
    "",
    "0",
    "9007199254740993",
  ])("rejects invalid ID %j with a usable validation message", async (id) => {
    const submit = editPlan([1, id]);
    confirmEdit();
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(submit).not.toHaveBeenCalled();
    const message = vi.mocked(toast.error).mock.calls[0]?.[0];
    expect(message).toMatch(/^form.nodes — .+/);
    expect(message).not.toContain("undefined");
  });
});
