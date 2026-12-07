import type { Tier } from "@/lib/matcha/schema";
import type { ResolvedNetwork } from "@/lib/matcha/select";

import { NetworkIcon } from "./network-icon";
import { Lineup, NetworkHead, networkAnchor } from "./parts";

/** Every network as a row of its shows, like a programme guide, with the networks listed by tier on the left to jump between them. */
export function NetworksView({ tiers, networks }: { tiers: Tier[]; networks: ResolvedNetwork[] }) {
  return (
    <div className="flex gap-10">
      <nav aria-label="Networks" className="sticky top-32 hidden max-h-[calc(100dvh-9rem)] w-48 shrink-0 self-start overflow-y-auto min-[1000px]:block">
        {tiers.map((tier) => (
          <div key={tier.id} className="mb-5">
            <h2 className="mb-1 text-xs font-medium text-muted">{tier.name}</h2>
            {networks
              .filter((item) => item.tier.id === tier.id)
              .map(({ network }) => (
                <a key={network.id} href={`#${networkAnchor(network)}`} className="flex items-center gap-2.5 rounded-md py-1.5 text-sm hover:text-primary">
                  <NetworkIcon network={network} />
                  <span className="min-w-0 truncate">{network.name}</span>
                </a>
              ))}
          </div>
        ))}
      </nav>
      <div className="min-w-0 flex-1">
        {networks.map((item) => (
          <section key={item.network.id} id={networkAnchor(item.network)} className="scroll-mt-32 border-t border-line py-6 first:border-t-0 first:pt-0">
            <NetworkHead item={item} />
            <Lineup item={item} />
          </section>
        ))}
      </div>
    </div>
  );
}
