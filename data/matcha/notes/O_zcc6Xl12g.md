# All Code Is Slop (Except Mine): Lauren Tan, SpaceXSI

AI Engineer · [Watch on YouTube](https://www.youtube.com/watch?v=O_zcc6Xl12g)

Lauren Tan argues that agents write code based on what they are given, and the codebase is one of their largest inputs. If it contains workarounds, outdated patterns or tech debt, the next agent is likely to copy them. So the way to get good code from agents is not to review harder, but to improve the environment they work in until correct behaviour becomes the default.

She describes that environment as an inverse pyramid of trust. The top layers are deterministic: the codebase, through API design, architecture and refactoring, and static analysis, through lint rules, type systems, compilers and tests. Below them is verification, at runtime and formal, which finds bugs and checks whether the agent understood the goal. At the bottom is prose, such as rules and skills, which depends on judgment. Her principle is that each time you correct an agent, you should turn that correction into a deterministic check or remove the problem by better design. She reports that her team shipped about 11,000 pull requests in a month while the share of reverted changes stayed around half a percent.

## Core takeaways

- Agents copy the patterns already in a codebase, so a messy codebase produces more mess.
- Trust comes from investing in the agent's environment, not from more review.
- Prefer deterministic checks over prose, because code enforces a rule the same way every time.
- Comments give agents a place to justify shortcuts, so they are mostly banned in her team's code.
- Verification lets agents check their own work, and agents make thorough testing cheap.
- Build these foundations before automating, or automation only produces more poor code.

## The trust pyramid

The first two layers limit what agents can do and steer them toward correct code. Verification checks properties that should always hold. Prose remains useful where judgment is needed, but it is the last resort.

<figure>
<picture>
<source srcset="O_zcc6Xl12g.dark.png" media="(prefers-color-scheme: dark)">
<img src="O_zcc6Xl12g.light.png" alt="The inverse trust pyramid, from codebase and static analysis at the top, through verification, to prose at the bottom.">
</picture>
<figcaption>Where to spend effort on an agent's environment. Deterministic checks sit above verification, and prose sits at the bottom.</figcaption>
</figure>

## Making the codebase hard to misuse

Lauren gives examples from Dune, her team's client framework. Features that demand careful, case-by-case judgment tend to produce poor code, so her team banned one such feature.

Folder structure is another example. In an earlier app, agents sometimes imported code meant for the main process into the renderer, which caused slowdowns. Now they live in clearly named top-level folders, and lint rules forbid imports between them.

Comments are a third. Agents used comments to explain why a quick fix was acceptable, and the fixes spread. Her team now bans almost all comments, because comments go stale and cannot be enforced. Lint rules point the agent to the root cause instead.

## Verification and results

Runtime verification means letting the agent run the code and use debugging tools itself. A feature map, a list of the app's features as a user would see them, gives agents and people shared names for things. Formal verification and property-based testing add further checks. She notes that most of her token use now goes to verification.

Her closing advice is to improve the codebase whenever you correct an agent, before building a factory on top.

## Worth studying

- [2:03](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=123s) The trust pyramid and the codebase as an input to agents.
- [5:00](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=300s) Dune and architecture that agents cannot easily misuse.
- [6:56](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=416s) Why comments were replaced with lint rules.
- [9:40](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=580s) Runtime verification and the feature map.
- [11:51](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=711s) Why most tokens now go to verification.
- [13:32](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=812s) About 11,000 pull requests with a low revert rate.
- [15:11](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=911s) Foundations before software factories.
