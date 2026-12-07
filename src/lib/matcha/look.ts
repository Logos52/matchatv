// A network's icon and colour. Pure, so the client, the server and the tests share it.

import { NETWORK_COLORS, type Network, type NetworkColor } from "./schema";

export const DEFAULT_ICON = "tv";

/** FNV-1a over the id: the same id always gives the same number, on every machine. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 0x01000193) >>> 0;
  }
  return value;
}

/** The network's own colour, or one picked from its id so it stays put. */
export function networkColor(network: Pick<Network, "id" | "color">): NetworkColor {
  return network.color ?? NETWORK_COLORS[hash(network.id) % NETWORK_COLORS.length];
}

/** The network's Lucide icon name, or "tv". */
export function networkIconName(network: Pick<Network, "icon">): string {
  return network.icon ?? DEFAULT_ICON;
}
