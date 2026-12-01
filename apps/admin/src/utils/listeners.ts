export function canonicalListenerType(type: string) {
  const normalized = type.trim().toLowerCase();
  switch (normalized) {
    case "hysteria2":
      return "hysteria";
    case "ssr":
    case "shadowsocks-r":
      return "shadowsocksr";
    default:
      return normalized;
  }
}

export interface ListenerChoice {
  listener_id?: string;
  protocol: string;
  port: number;
  label: string;
}

export function getListenerChoices(
  protocols: readonly API.Protocol[],
  bound?: string
): ListenerChoice[] {
  const choices = protocols
    .filter((p) => p.enable || (bound && p.listener_id === bound))
    .map((p) => ({
      listener_id: p.listener_id,
      protocol: p.type,
      port: p.port,
      label: [
        p.type,
        p.transport,
        p.host,
        p.sni !== p.host && p.sni,
        p.port ? `:${p.port}` : "",
        p.path || p.service_name,
      ]
        .filter(Boolean)
        .join(" · "),
    }));
  const counts = new Map<string, number>();
  for (const choice of choices)
    counts.set(choice.label, (counts.get(choice.label) || 0) + 1);
  return choices.map((choice) =>
    (counts.get(choice.label) || 0) > 1 && choice.listener_id
      ? { ...choice, label: `${choice.label} · ${choice.listener_id}` }
      : choice
  );
}
