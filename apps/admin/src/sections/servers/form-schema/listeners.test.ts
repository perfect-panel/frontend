import { describe, expect, it } from "vitest";
import { getListenerChoices } from "@/utils/listeners";
import { canReturnToLegacy, copyListener, keepListener } from "./listeners";

const a = {
  listener_id: "6681a48f-6d42-4b71-93bf-1d2637db9874",
  type: "vless",
  enable: true,
  transport: "grpc",
  service_name: "first",
  port: 443,
  certificate_slot: "vless",
};
const b = {
  ...a,
  listener_id: "d6c98765-a28b-4708-8d40-d86a1c40d916",
  service_name: "second",
  certificate_slot: "d6c98765-a28b-4708-8d40-d86a1c40d916",
};

describe("listener identity in admin forms", () => {
  it("allows returning only with unique original bindings, including hidden and disabled rows", () => {
    expect(canReturnToLegacy([a], [a, b])).toBe(true);
    expect(canReturnToLegacy([b], [a, b])).toBe(false);
    expect(canReturnToLegacy([a, { ...b, enable: false }], [a, b])).toBe(false);
    expect(canReturnToLegacy([{ ...a, listener_id: undefined }], [a, b])).toBe(
      false
    );
    expect(
      canReturnToLegacy(
        [{ ...a, type: "hysteria2" }],
        [{ ...a, type: "hysteria", certificate_slot: "hysteria" }]
      )
    ).toBe(true);
  });
  it("retains existing disabled rows on activation and disabled drafts while omitting untouched defaults", () => {
    const row = { type: "hysteria2", enable: false };
    expect(keepListener(row, row, true, [{ type: "hysteria" }])).toBe(true);
    expect(keepListener(row, row, true, [{ type: "vless" }])).toBe(false);
    expect(keepListener(row, { ...row, _key: "draft-1" }, false, [])).toBe(
      true
    );
  });
  it("strips server-owned identity and regenerates independent secrets when copying", () => {
    const original = {
      ...a,
      _key: "draft-4",
      cert_pin_sha256: "old",
      security: "reality",
      reality_private_key: "private",
      reality_public_key: "public",
      reality_short_id: "0000",
      server_key: "secret",
      encryption: "mlkem768x25519plus",
      encryption_private_key: "a".repeat(43),
      encryption_password: "b".repeat(43),
    };
    const copy = copyListener(original);
    expect(copy).toMatchObject({
      port: 443,
      transport: "grpc",
      service_name: "first",
      server_key: "",
    });
    for (const field of [
      "listener_id",
      "certificate_slot",
      "cert_pin_sha256",
      "_key",
    ])
      expect(copy).not.toHaveProperty(field);
    expect(copy.reality_short_id).toMatch(/^[a-f0-9]{16}$/);
    expect(copy.reality_private_key).not.toBe(original.reality_private_key);
    expect(copy.encryption_password).toHaveLength(43);
    expect(copy.encryption_password).not.toBe(original.encryption_password);
    expect(original.reality_private_key).toBe("private");
  });
  it.each([
    ["2022-blake3-aes-128-gcm", 16],
    ["2022-blake3-aes-256-gcm", 32],
  ] as const)("copies %s with a fresh key of the right length, including on older panels", (cipher, length) => {
    const source = {
      type: "shadowsocks",
      cipher,
      server_key: "x".repeat(length),
    };
    const first = copyListener(source);
    const second = copyListener(source);
    expect(first.server_key).toHaveLength(length);
    expect(
      new Set([source.server_key, first.server_key, second.server_key]).size
    ).toBe(3);
  });
  it("shows the service name, disambiguates equal labels and retains the bound disabled choice", () => {
    const rows = [
      a,
      b,
      { ...b, listener_id: "other", enable: false },
    ] as unknown as API.Protocol[];
    expect(getListenerChoices(rows)).toMatchObject([
      { listener_id: a.listener_id, label: expect.stringContaining("first") },
      { listener_id: b.listener_id, label: expect.stringContaining("second") },
    ]);
    const bound = getListenerChoices(rows, "other");
    expect(bound).toHaveLength(3);
    expect(new Set(bound.map((p) => p.label)).size).toBe(3);
  });
});
