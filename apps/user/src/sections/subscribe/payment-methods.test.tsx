// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PaymentMethods from "./payment-methods";

const mocks = vi.hoisted(() => ({
  methods: vi.fn(),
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
});
