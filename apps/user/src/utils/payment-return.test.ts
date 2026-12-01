import {
  defaultParseSearch,
  defaultStringifySearch,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { paymentReturnUrl, restorePaymentPage } from "./payment-return";

describe("checkout after a gateway return", () => {
  const site = "https://mirror.example.test:8443/panel/index.html";
  const orderNo = "2026113015000012345678901234";

  it.each([
    ["/payment", "ppanel_order"],
    ["/purchasing/order", "ppanel_guest_order"],
  ] as const)("returns to %s and can retry the same pending order", (page, key) => {
    const canonical = `${site}#${page}${defaultStringifySearch({ order_no: orderNo })}`;
    const previous = `${site}?utm_source=shop&lang=zh#${page}?order_no=${orderNo}&tab=details`;
    expect(restorePaymentPage(previous)).toBe(canonical);
    expect(restorePaymentPage(`${canonical}&tab=details`)).toBe(canonical);
    const target = paymentReturnUrl(previous, page, orderNo);
    expect(target).toBe(`${site}?${key}=${orderNo}`);
    const returned = restorePaymentPage(
      `${target}&result=cancelled&channel=card#provider`
    );
    expect(returned).toBe(canonical);
    const routedSearch = defaultParseSearch(
      new URL(returned ?? site).hash.split("?")[1] ?? ""
    );
    expect(routedSearch).toEqual({ order_no: orderNo });
    expect(paymentReturnUrl(canonical, page, orderNo)).toBe(target);
  });

  it("keeps an encoded order identifier in a single parameter", () => {
    const target = paymentReturnUrl(site, "/payment", "A&B+1");
    expect(target).toBe(`${site}?ppanel_order=A%26B%2B1`);
    expect(restorePaymentPage(target)).toBe(
      `${site}#/payment?order_no=A%26B%2B1`
    );
  });

  it("leaves ordinary application links alone", () => {
    expect(
      restorePaymentPage(`${site}?lang=zh#/auth?redirect=/dashboard`)
    ).toBeUndefined();
    expect(
      restorePaymentPage(`${site}#/payment?order_no=ORD-123`)
    ).toBeUndefined();
  });
});
