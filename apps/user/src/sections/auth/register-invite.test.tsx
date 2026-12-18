// @vitest-environment jsdom

import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EmailRegisterForm from "./email/register-form";
import PhoneRegisterForm from "./phone/register-form";

vi.mock("@/stores/global", () => ({
  useGlobalStore: () => ({
    common: {
      auth: { email: {}, mobile: {}, register: {} },
      invite: { forced_invite: true },
      verify: {},
    },
  }),
}));

vi.mock("./send-code", () => ({ default: () => null }));
vi.mock("@workspace/ui/composed/area-code-select", () => ({
  AreaCodeSelect: () => null,
}));

afterEach(() => {
  cleanup();
  localStorage.removeItem("invite");
});

describe.each([
  ["email", EmailRegisterForm],
  ["phone", PhoneRegisterForm],
] as const)("%s registration", (_, RegisterForm) => {
  it.each(["prefilled", "manual"])("submits a %s invite", async (source) => {
    if (source === "prefilled") {
      localStorage.setItem("invite", "demo");
    }

    const onSubmit = vi.fn();
    const { container } = render(
      <RegisterForm
        initialValues={{
          email: "test@example.com",
          telephone: "5550100",
          code: "123456",
          password: "test-password",
          repeat_password: "test-password",
        }}
        onSubmit={onSubmit}
        onSwitchForm={vi.fn()}
        setInitialValues={vi.fn()}
      />
    );

    const input = container.querySelector('input[name="invite"]');
    if (source === "prefilled") {
      expect(input).toBeNull();
    } else {
      expect(input).toBeTruthy();
      fireEvent.change(input!, { target: { value: "demo" } });
    }

    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ invite: "demo" })
      );
    });
  });
});
