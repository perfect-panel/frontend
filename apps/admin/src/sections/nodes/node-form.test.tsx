// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getListenerChoices } from "@/utils/listeners";
import NodeForm from "./node-form";

const first = "6681a48f-6d42-4b71-93bf-1d2637db9874";
const second = "d6c98765-a28b-4708-8d40-d86a1c40d916";
const protocols = [
  {
    listener_id: first,
    type: "vless",
    transport: "tcp",
    port: 443,
    enable: true,
  },
  {
    listener_id: second,
    type: "vless",
    transport: "xhttp",
    path: "/x",
    port: 443,
    enable: true,
  },
] as API.Protocol[];
vi.mock("@/stores/node", () => ({ useNode: () => ({ tags: [] }) }));
vi.mock("@/stores/server", () => ({
  useServer: () => ({
    servers: [
      { id: 7, name: "Shared", address: "node.example", listener_mode: true },
    ],
    getAvailableProtocols: (id?: number) =>
      id === 7 ? getListenerChoices(protocols) : [],
  }),
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));
vi.mock("@workspace/ui/components/scroll-area", () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@workspace/ui/composed/combobox", () => ({
  Combobox: ({
    options,
    onChange,
    value,
    placeholder,
  }: {
    options: { label: string; value: string | number }[];
    value: string | number;
    onChange: (v: string | number) => void;
    placeholder: string;
  }) => (
    <select
      aria-label={placeholder}
      onChange={(e) => {
        const choice = options.find((p) => String(p.value) === e.target.value);
        if (choice) onChange(choice.value);
      }}
      value={value || ""}
    >
      <option value="" />
      {options.map((p) => (
        <option key={p.value} value={p.value}>
          {p.label}
        </option>
      ))}
    </select>
  ),
}));
afterEach(cleanup);

it("binds the second same-port VLESS by ID and keeps a manually configured public port", async () => {
  const submit = vi.fn().mockResolvedValue(true);
  render(
    <NodeForm
      initialValues={{
        name: "Edge",
        address: "public.example",
        port: 9443,
        protocol: "vless",
        server_id: 7,
        listener_id: first,
        tags: [],
      }}
      onSubmit={submit}
      title="Entry"
      trigger="Edit node"
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit node" }));
  const choice = screen.getByRole("combobox", {
    name: "Select protocol…",
  }) as HTMLSelectElement;
  expect(choice.value).toBe(first);
  fireEvent.change(choice, { target: { value: second } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(submit.mock.calls[0]?.[0]).toMatchObject({
    server_id: 7,
    listener_id: second,
    protocol: "vless",
    port: 9443,
    address: "public.example",
  });
});

it("requires an explicit choice when the selected server has several instances", async () => {
  const submit = vi.fn().mockResolvedValue(true);
  render(<NodeForm onSubmit={submit} title="Node" trigger="New entry" />);
  fireEvent.click(screen.getByText("New entry", { selector: "button" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Select server…" }), {
    target: { value: "7" },
  });
  const choice = screen.getByRole("combobox", {
    name: "Select protocol…",
  }) as HTMLSelectElement;
  expect(choice.value).toBe("");
  fireEvent.change(choice, { target: { value: second } });
  fireEvent.click(screen.getByText("Confirm", { selector: "button" }));
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
  expect(submit.mock.calls[0]?.[0]).toMatchObject({
    listener_id: second,
    protocol: "vless",
    server_id: 7,
    port: 443,
  });
});
