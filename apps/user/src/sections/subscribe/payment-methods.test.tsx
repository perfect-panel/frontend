// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PaymentMethods from "./payment-methods";

const mocks = vi.hoisted(() => ({
  methods: vi.fn(),
  balance: 0,
}));

vi.mock("@/stores/global", () => ({
  useGlobalStore: () => ({ user: { balance: mocks.balance } }),
}));

vi.mock("@workspace/ui/services/user/user", () => ({
  getV1PublicPortalPaymentMethod: mocks.methods,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

const balance = { id: -1, name: "Balance", icon: "" };
const epay = { id: 1, name: "Alipay", icon: "" };

function renderMethods(props: {
  value: number;
  free?: boolean;
  due?: number;
  onChange: (value: number) => void;
}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<PaymentMethods {...props} />, { wrapper });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.balance = 0;
});

describe("PaymentMethods", () => {
  it("settles a free order with the balance and hides the methods", async () => {
    mocks.methods.mockResolvedValue({
      data: { data: { list: [balance, epay] } },
    });
    const onChange = vi.fn();

    renderMethods({ value: 1, free: true, onChange });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(-1));
    expect(screen.queryByText("Payment Method")).toBeNull();
    expect(screen.queryByText("Alipay")).toBeNull();
  });

  it("keeps the choice when the balance method is not offered", async () => {
    mocks.methods.mockResolvedValue({ data: { data: { list: [epay] } } });
    const onChange = vi.fn();

    renderMethods({ value: 1, free: true, onChange });

    expect(await screen.findByText("Alipay")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalledWith(-1);
  });

  it("lists the methods for an order that has an amount to pay", async () => {
    mocks.methods.mockResolvedValue({
      data: { data: { list: [balance, epay] } },
    });
    const onChange = vi.fn();

    renderMethods({ value: 1, onChange });

    expect(await screen.findByText("Alipay")).toBeTruthy();
    expect(screen.getByText("Balance")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("disables the balance and moves off it when it cannot pay the order", async () => {
    mocks.balance = 500;
    mocks.methods.mockResolvedValue({
      data: { data: { list: [balance, epay] } },
    });
    const onChange = vi.fn();

    renderMethods({ value: -1, due: 1000, onChange });

    await waitFor(() => expect(onChange).toHaveBeenCalledWith(1));
    expect(screen.getByText("Insufficient balance")).toBeTruthy();
    expect(screen.queryByText("Balance")).toBeNull();
    expect((document.getElementById("-1") as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it("keeps the balance when it covers the order", async () => {
    mocks.balance = 1000;
    mocks.methods.mockResolvedValue({
      data: { data: { list: [balance, epay] } },
    });
    const onChange = vi.fn();

    renderMethods({ value: -1, due: 1000, onChange });

    await screen.findByText("Alipay");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText("Insufficient balance")).toBeNull();
    expect(screen.getByText("Balance")).toBeTruthy();
  });

  it("stays on the balance when no other method is offered", async () => {
    mocks.methods.mockResolvedValue({ data: { data: { list: [balance] } } });
    const onChange = vi.fn();

    renderMethods({ value: -1, due: 1000, onChange });

    await screen.findByText("Insufficient balance");
    expect(onChange).not.toHaveBeenCalled();
  });
});
