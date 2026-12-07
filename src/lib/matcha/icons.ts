// Lucide icons by name, for network icons. The whole set is in here, so only server code imports
// this file: server components render the icon and hand the result to client parts.

import type { LucideIcon } from "lucide-react";
import * as lucide from "lucide-react";

const pascal = (name: string) => name.replace(/(^|-)([a-z0-9])/g, (_, __, letter: string) => letter.toUpperCase());

/**
 * The icon component for a name such as "heart-pulse", or undefined when Lucide has none. Old names
 * Lucide keeps as aliases work too ("music" draws "eighth-notes"). Only icons carry a displayName,
 * which keeps out the other exports, such as the bare Icon component.
 */
export function lucideIcon(name: string): LucideIcon | undefined {
  const found = (lucide as unknown as Record<string, unknown>)[pascal(name)] as { displayName?: unknown } | undefined;
  return found && typeof found === "object" && typeof found.displayName === "string" ? (found as LucideIcon) : undefined;
}

export const isLucideIcon = (name: string): boolean => lucideIcon(name) !== undefined;
