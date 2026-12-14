import { describe, expect, it } from "vitest";
import { appUrlTransform } from "./markdown-elements";

describe("appUrlTransform", () => {
  it("preserves ClashBox import links with encoded subscription parameters", () => {
    const url =
      "clashbox://install-config?configUrl=https%3A%2F%2Fexample.com%2Fsub%3Ftoken%3Ddemo&configName=My%20Plan";
    expect(appUrlTransform(url)).toBe(url);
  });

  it("rejects unlisted schemes with a ClashBox prefix", () => {
    expect(appUrlTransform("clashbox-extra://install-config")).toBe("");
  });
});
