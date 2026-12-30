// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import {
  TanStackQueryContext,
  TanStackQueryProvider,
} from "@workspace/ui/integrations/tanstack-query";
import { afterEach, expect, it, vi } from "vitest";
import { Route as Privacy } from "./privacy-policy.lazy";
import { Route as Terms } from "./tos.lazy";

vi.mock("@workspace/ui/composed/markdown", () => ({
  Markdown: ({ children }: { children: string }) => children,
}));

vi.mock("@workspace/ui/services/common/common", () => ({
  getCommonSiteTos: async () => ({
    data: { data: { tos_content: "Terms text" } },
  }),
  getCommonSitePrivacy: async () => ({
    data: { data: { privacy_policy: "Privacy text" } },
  }),
}));

afterEach(cleanup);

const terms = { Page: Terms.options.component, text: "Terms text" };
const privacy = { Page: Privacy.options.component, text: "Privacy text" };

it.each([
  { first: terms, second: privacy },
  { first: privacy, second: terms },
])("keeps $first.text and $second.text separate during quick navigation", async ({
  first,
  second,
}) => {
  const { queryClient } = TanStackQueryContext();
  for (const { Page, text } of [first, second, first]) {
    if (!Page) throw new Error("Missing route component");
    const view = render(
      <TanStackQueryProvider queryClient={queryClient}>
        <Page />
      </TanStackQueryProvider>
    );
    expect(await screen.findByText(text)).toBeTruthy();
    view.unmount();
  }
});
