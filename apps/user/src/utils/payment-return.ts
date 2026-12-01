import {
  defaultParseSearch,
  defaultStringifySearch,
} from "@tanstack/react-router";

const orderPages = {
  "/payment": "ppanel_order",
  "/purchasing/order": "ppanel_guest_order",
} as const;

// Gateways can append fields to the outer query. Keep the return URL free of
// hash routes and send only the identifier needed to reopen the order.
export function paymentReturnUrl(
  href: string,
  page: keyof typeof orderPages,
  orderNo: string
): string {
  const url = new URL(href);
  url.hash = "";
  url.search = new URLSearchParams({ [orderPages[page]]: orderNo }).toString();
  return url.href;
}

export function restorePaymentPage(href: string): string | undefined {
  const url = new URL(href);
  // Older links keep the order in the fragment. Hash history appends the
  // outer query to it, which can change the order number during parsing.
  const [hashPage = "", hashSearch] = url.hash.slice(1).split("?");
  for (const [page, param] of Object.entries(orderPages)) {
    let orderNo = url.searchParams.get(param);
    if (!orderNo && hashPage.replace(/\/$/, "") === page && hashSearch) {
      const [query = ""] = hashSearch.split("#");
      const { order_no: parsed } = defaultParseSearch(query) as {
        order_no?: unknown;
      };
      // Older hand-built links may contain an unquoted 28-digit order number.
      orderNo =
        typeof parsed === "string"
          ? parsed
          : new URLSearchParams(query).get("order_no");
    }
    if (orderNo) {
      url.search = "";
      url.hash = page + defaultStringifySearch({ order_no: orderNo });
      return url.href === href ? undefined : url.href;
    }
  }
}
