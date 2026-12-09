// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CommissionDeduct from "./commission-deduct";

const mocks = vi.hoisted(() => ({
  convert: vi.fn(),
  getUserInfo: vi.fn(),
  commission: 0,
}));

vi.mock("@workspace/ui/services/user/user", () => ({
  postV1PublicUserCommissionConvert: mocks.convert,
}));

vi.mock("@/stores/global", () => ({
  useGlobalStore: () => ({
    user: { commission: mocks.commission },
    common: { currency: { currency_symbol: "¥" } },
    getUserInfo: mocks.getUserInfo,
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

function renderDeduct(order?: { amount?: number; fee_amount?: number }) {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<CommissionDeduct order={order} />, { wrapper });
  return invalidate;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CommissionDeduct", () => {
  it("converts only what the order still needs", async () => {
    mocks.commission = 8000;
    mocks.convert.mockResolvedValue({ data: { data: {} } });
    const invalidate = renderDeduct({ amount: 3150, fee_amount: 150 });

    fireEvent.click(screen.getByRole("button"));

    await waitFor(() =>
      expect(mocks.convert).toHaveBeenCalledWith(
        { amount: 3000 },
        expect.anything()
      )
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["preCreateOrder"] })
    );
    expect(mocks.getUserInfo).toHaveBeenCalled();
  });

  it("converts the whole commission when it does not cover the order", async () => {
    mocks.commission = 500;
    mocks.convert.mockResolvedValue({ data: { data: {} } });
    renderDeduct({ amount: 3000, fee_amount: 0 });

    fireEvent.click(screen.getByRole("button"));

    await waitFor(() =>
      expect(mocks.convert).toHaveBeenCalledWith(
        { amount: 500 },
        expect.anything()
      )
    );
  });

  it("is hidden without commission or without an amount to pay", () => {
    mocks.commission = 0;
    renderDeduct({ amount: 3000, fee_amount: 0 });
    expect(screen.queryByRole("button")).toBeNull();
    cleanup();

    mocks.commission = 500;
    renderDeduct({ amount: 0, fee_amount: 0 });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
