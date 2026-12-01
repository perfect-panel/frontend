import { canonicalListenerType } from "@/utils/listeners";
import {
  generateMLKEM768KeyPair,
  generateRealityKeyPair,
  generateShadowsocks2022Key,
} from "../generate";
import { toB64Url } from "../generate/util";

type Listener = Record<string, any>;

export function listenerRowKey(row: Listener) {
  return row.listener_id || row._key || row.type;
}

// Empty rows offer protocol defaults. A persisted or deliberately added listener
// survives a disable/enable cycle, including activation of existing legacy rows.
export function keepListener(
  row: Listener,
  editableRow: Listener,
  activating: boolean,
  stored: readonly Listener[]
) {
  return Boolean(
    row.enable ||
      row.listener_id ||
      editableRow._key ||
      (activating &&
        stored.some(
          (p) =>
            canonicalListenerType(p.type) === canonicalListenerType(row.type)
        ))
  );
}

export function canReturnToLegacy(
  rows: readonly Listener[],
  stored: readonly Listener[]
) {
  const types = new Set<string>();
  return rows.every((row) => {
    const type = canonicalListenerType(row.type);
    const original =
      row.listener_id && stored.find((p) => p.listener_id === row.listener_id);
    if (types.has(type) || original?.certificate_slot !== type) return false;
    types.add(type);
    return true;
  });
}

// A copy gets a new panel-assigned ID and fresh per-listener credentials;
// client-generated VLESS encryption retains the key algorithms and order.
export function copyListener<T extends Listener>(row: T) {
  const {
    listener_id: _id,
    certificate_slot: _slot,
    cert_pin_sha256: _pin,
    _key,
    ...copy
  } = row;
  if (
    canonicalListenerType(row.type) === "shadowsocks" &&
    String(row.cipher).startsWith("2022-")
  ) {
    Object.assign(copy, { server_key: generateShadowsocks2022Key(row.cipher) });
  } else if (canonicalListenerType(row.type) === "shadowsocksr") {
    Object.assign(copy, {
      server_key: toB64Url(crypto.getRandomValues(new Uint8Array(24))),
    });
  } else if (row.server_key) {
    Object.assign(copy, { server_key: "" });
  }

  if (
    row.security !== "reality" &&
    (row.reality_private_key || row.reality_public_key || row.reality_short_id)
  ) {
    Object.assign(copy, {
      reality_private_key: "",
      reality_public_key: "",
      reality_short_id: "",
    });
  }
  if (row.security === "reality") {
    const key = generateRealityKeyPair();
    Object.assign(copy, {
      reality_private_key: key.privateKey,
      reality_public_key: key.publicKey,
      reality_short_id: Array.from(
        crypto.getRandomValues(new Uint8Array(8)),
        (b) => b.toString(16).padStart(2, "0")
      ).join(""),
    });
  }
  if (row.obfs_password) {
    Object.assign(copy, {
      obfs_password: toB64Url(crypto.getRandomValues(new Uint8Array(24))),
    });
  }
  if (
    row.encryption !== "mlkem768x25519plus" &&
    (row.encryption_private_key || row.encryption_password)
  ) {
    Object.assign(copy, {
      encryption_private_key: "",
      encryption_password: "",
    });
  }
  if (row.type === "vless" && row.encryption === "mlkem768x25519plus") {
    const keys = String(row.encryption_private_key || "")
      .split(".")
      .map((key) =>
        key.replace(/=+$/, "").length === 43
          ? generateRealityKeyPair()
          : generateMLKEM768KeyPair()
      );
    Object.assign(copy, {
      encryption_private_key: keys.map((p) => p.privateKey).join("."),
      encryption_password: keys.map((p) => p.publicKey).join("."),
    });
  }
  return copy;
}
