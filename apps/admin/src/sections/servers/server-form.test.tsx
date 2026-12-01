// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ServerForm from "./server-form";

vi.mock("@/stores/node", () => ({
  useNode: () => ({ isProtocolUsedInNodes: () => false }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (
      _key: string,
      fallback: string,
      values?: Record<string, string | number>
    ) =>
      Object.entries(values || {}).reduce(
        (text, [key, value]) => text.replaceAll(`{{${key}}}`, String(value)),
        fallback
      ),
  }),
}));
vi.mock("@workspace/ui/components/scroll-area", () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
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

describe("server editor protocol preservation", () => {
  it("keeps NW3 and an uneditable protocol when submitting a server edit", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    const opaque = {
      type: "future-protocol",
      enable: true,
      port: 8443,
      settings: { custom: "preserved" },
    };
    render(
      <ServerForm
        initialValues={
          {
            id: 7,
            name: "Node",
            address: "node.example",
            protocols: [
              {
                type: "nowhere",
                enable: true,
                port: 443,
                version: 3,
                security: "tls",
                alpn: ["nw3"],
                network: "mix",
                obfs: "none",
                sni: "nw.example",
                cert_mode: "self",
              },
              opaque,
            ],
          } as unknown as API.Server
        }
        onSubmit={submit}
        title="Edit server"
        trigger="Edit server"
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Edit server" }));
    await screen.findByText(/will be preserved when saving: future-protocol/);
    expect(
      screen.queryByText("Use listener IDs (requires updated node software)")
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /nowhere/i }));
    expect(await screen.findByText(/NW3 · TLS 1.3/)).toBeTruthy();
    expect(screen.queryByText("Allow Insecure")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    const payload = submit.mock.calls[0]?.[0];
    expect(payload).not.toHaveProperty("listener_mode");
    expect(payload).not.toHaveProperty("listener_revision");
    expect(payload.protocols).toEqual([
      expect.objectContaining({
        type: "nowhere",
        version: 3,
        security: "tls",
        alpn: ["nw3"],
        network: "mix",
        obfs: "none",
      }),
      opaque,
    ]);
  });
  it("creates an NW3 server with valid defaults after the required fields are filled", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(
      <ServerForm onSubmit={submit} title="Add server" trigger="Add server" />
    );
    fireEvent.click(screen.getByRole("button", { name: "Add server" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "NW3 node" },
    });
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "nw.example" },
    });
    fireEvent.click(screen.getByRole("switch", { name: "Enable nowhere" }));
    await screen.findByText(/NW3 · TLS 1.3/);
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByText("Nowhere requires a TLS server name.");
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/^Port/), {
      target: { value: "443" },
    });
    fireEvent.change(screen.getByLabelText(/^SNI/), {
      target: { value: "nw.example" },
    });
    expect(
      screen.getByRole("combobox", { name: /^Network/ }).textContent
    ).toContain("TLS + QUIC");
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(submit).toHaveBeenCalledOnce());
    expect(submit.mock.calls[0]?.[0].protocols).toEqual([
      expect.objectContaining({
        type: "nowhere",
        version: 3,
        security: "tls",
        alpn: ["nw3"],
        network: "mix",
        obfs: "morph",
        sni: "nw.example",
        port: 443,
      }),
    ]);
  });
});

it("requires unique original listeners for an explicit rollback", async () => {
  const submit = vi.fn().mockResolvedValue(true);
  const first = "6681a48f-6d42-4b71-93bf-1d2637db9874",
    second = "d6c98765-a28b-4708-8d40-d86a1c40d916";
  render(
    <ServerForm
      initialValues={
        {
          id: 2,
          name: "node",
          address: "node.test",
          listener_mode: true,
          listener_revision: 3,
          protocols: [
            {
              type: "vless",
              enable: true,
              port: 443,
              security: "none",
              transport: "tcp",
              listener_id: first,
              certificate_slot: "vless",
            },
            {
              type: "vless",
              enable: true,
              port: 8443,
              security: "none",
              transport: "tcp",
              listener_id: second,
              certificate_slot: second,
            },
          ],
        } as API.Server
      }
      onSubmit={submit}
      title="Listeners"
      trigger="Edit listeners"
    />
  );
  fireEvent.click(screen.getByText("Edit listeners", { selector: "button" }));
  const mode = screen.getByLabelText(
    "Use listener IDs (requires updated node software)"
  );
  fireEvent.click(mode);
  expect(mode.getAttribute("aria-checked")).toBe("true");
  const [, secondRemove] = await screen.findAllByText("Remove listener", {
    selector: "button",
  });
  if (!secondRemove) throw new Error("missing listener removal");
  fireEvent.click(secondRemove);
  fireEvent.click(mode);
  expect(mode.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(screen.getByText("Confirm", { selector: "button" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(submit.mock.calls[0]?.[0]).toMatchObject({
    listener_mode: false,
    listener_revision: 3,
    protocols: [expect.objectContaining({ listener_id: first, port: 443 })],
  });
});

it("duplicates an instance with a local row key and submits the opened configuration revision", async () => {
  const submit = vi.fn().mockResolvedValue(true);
  const first = "6681a48f-6d42-4b71-93bf-1d2637db9874";
  const original = {
    id: 7,
    name: "Shared",
    address: "example.test",
    listener_mode: true,
    listener_revision: 2,
    protocols: [
      {
        type: "vless",
        enable: true,
        transport: "tcp",
        security: "none",
        port: 443,
        listener_id: first,
        certificate_slot: "vless",
      },
    ],
  } as API.Server;
  const form = (settings: API.Server) => (
    <ServerForm
      initialValues={settings}
      onSubmit={submit}
      title="Listeners"
      trigger="Edit listeners"
    />
  );
  const view = render(form(original));
  fireEvent.click(screen.getByText("Edit listeners", { selector: "button" }));
  fireEvent.click(
    await screen.findByText("Duplicate listener", { selector: "button" })
  );
  view.rerender(form({ ...original, listener_revision: 3 }));
  fireEvent.click(screen.getByText("Confirm", { selector: "button" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  const payload = submit.mock.calls[0]?.[0];
  expect(payload.listener_revision).toBe(2);
  expect(payload.protocols).toHaveLength(2);
  expect(payload.protocols[0].listener_id).toBe(first);
  expect(payload.protocols[1]).toMatchObject({ type: "vless", port: 443 });
  expect(payload.protocols[1]).not.toHaveProperty("listener_id");
  expect(payload.protocols[1]).not.toHaveProperty("_key");
});

it("activates a legacy server only after the backend advertises support", async () => {
  const submit = vi.fn().mockResolvedValue(true);
  render(
    <ServerForm
      initialValues={
        {
          id: 4,
          name: "Shared",
          address: "node.example",
          protocols: [
            {
              type: "vless",
              port: 443,
              enable: false,
              transport: "tcp",
              security: "none",
            },
          ],
        } as API.Server
      }
      listenerIdSupported
      onSubmit={submit}
      title="Server"
      trigger="Configure"
    />
  );
  fireEvent.click(screen.getByText("Configure", { selector: "button" }));
  fireEvent.click(
    screen.getByLabelText("Use listener IDs (requires updated node software)")
  );
  expect(screen.queryByText("Add listener", { selector: "button" })).toBeNull();
  fireEvent.click(screen.getByText("Confirm", { selector: "button" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  const payload = submit.mock.calls[0]?.[0];
  expect(payload).toMatchObject({
    listener_mode: true,
    listener_revision: 0,
    protocols: [
      expect.objectContaining({ type: "vless", port: 443, enable: false }),
    ],
  });
  expect(payload.protocols[0]).not.toHaveProperty("listener_id");
});
