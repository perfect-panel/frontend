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
import CommissionConvert from "./commission-convert";

const mocks = vi.hoisted(() => ({
  convert: vi.fn(),
  getUserInfo: vi.fn(),
  toastError: vi.fn(),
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

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: mocks.toastError },
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

function renderConvert(onConverted?: () => Promise<unknown>) {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(<CommissionConvert namespace="wallet" onConverted={onConverted} />, {
    wrapper,
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CommissionConvert", () => {
  it("offers the whole commission and converts the amount entered", async () => {
    mocks.commission = 12_345;
    mocks.convert.mockResolvedValue({ data: { data: {} } });
    const onConverted = vi.fn().mockResolvedValue(undefined);
    renderConvert(onConverted);

    fireEvent.click(
      screen.getByRole("button", { name: "Convert to Gift Credit" })
    );
    const input = (await screen.findByLabelText(
      "Conversion Amount"
    )) as HTMLInputElement;
    expect(input.value).toBe("123.45");

    fireEvent.change(input, { target: { value: "100.5" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Conversion" }));

    await waitFor(() =>
      expect(mocks.convert).toHaveBeenCalledWith(
        { amount: 10_050 },
        expect.anything()
      )
    );
    await waitFor(() => expect(onConverted).toHaveBeenCalled());
    expect(mocks.getUserInfo).toHaveBeenCalled();
  });

  it("refuses more than the available commission", async () => {
    mocks.commission = 1000;
    renderConvert();

    fireEvent.click(
      screen.getByRole("button", { name: "Convert to Gift Credit" })
    );
    const input = await screen.findByLabelText("Conversion Amount");
    fireEvent.change(input, { target: { value: "10.01" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Conversion" }));

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Amount exceeds available commission"
      )
    );
    expect(mocks.convert).not.toHaveBeenCalled();
  });

  it("is disabled without commission", () => {
    mocks.commission = 0;
    renderConvert();
    expect(
      (
        screen.getByRole("button", {
          name: "Convert to Gift Credit",
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
  });
});
