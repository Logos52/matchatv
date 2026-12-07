import type { LucideProps } from "lucide-react";
import { createElement } from "react";

import { lucideIcon } from "@/lib/matcha/icons";
import { DEFAULT_ICON, networkColor, networkIconName } from "@/lib/matcha/look";
import type { Network } from "@/lib/matcha/schema";

/**
 * A network's icon, drawn alone in the network's colour with nothing behind it. `current` draws it in
 * the colour of the text around it instead, as on a show card. Server only: it reaches the whole icon set.
 * The icon is looked up by name, so it is made with createElement: every Lucide icon is a fixed module
 * component, nothing is defined during render.
 */
export function NetworkIcon({ network, size = 18, current = false, className = "" }: { network: Network; size?: number; current?: boolean; className?: string }) {
  const icon = lucideIcon(networkIconName(network)) ?? lucideIcon(DEFAULT_ICON);
  if (!icon) return null;
  // data-net is not among Lucide's typed props. Lucide passes every prop on to the <svg>.
  const props = {
    "aria-hidden": true,
    focusable: "false",
    size,
    "data-net": current ? undefined : networkColor(network),
    className: `shrink-0 ${current ? "" : "text-(--net)"} ${className}`,
  } as LucideProps;
  return createElement(icon, props);
}
