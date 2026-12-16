import { describe, expect, it } from "vitest";
import { appUrlTransform } from "./markdown-elements";

describe("appUrlTransform", () => {
  it.each([
    "mihomo",
    "clash-verge",
    "flclash",
    "karing",
    "solaris",
  ])("preserves %s subscription imports with encoded parameters", (scheme) => {
    const url = `${scheme}://install-config?url=https%3A%2F%2Fexample.com%2Fsub%3Fa%3D1%26b%3D2&name=My%20Plan`;
    expect(appUrlTransform(url)).toBe(url);
  });

  it.each([
    "mihomo://install-plugin?url=https://example.com/plugin",
    "clash-verge://install-config-extra?url=test",
    "flclash-extra://install-config?url=test",
    "karing://connect",
    "solaris://install-config.example.com?url=test",
    "javascript:alert(1)",
  ])("rejects unsupported links such as %s", (url) => {
    expect(appUrlTransform(url)).toBe("");
  });

  it("preserves ClashBox import links with encoded subscription parameters", () => {
    const url =
      "clashbox://install-config?configUrl=https%3A%2F%2Fexample.com%2Fsub%3Ftoken%3Ddemo&configName=My%20Plan";
    expect(appUrlTransform(url)).toBe(url);
  });

  it("rejects unlisted schemes with a ClashBox prefix", () => {
    expect(appUrlTransform("clashbox-extra://install-config")).toBe("");
  });
});
