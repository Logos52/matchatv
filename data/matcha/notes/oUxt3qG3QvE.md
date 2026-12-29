# Poteto's secret to quality AI Code

Syntax · [Watch on YouTube](https://www.youtube.com/watch?v=oUxt3qG3QvE)

On Syntax, Lauren Tan explains how she ships thousands of pull requests a month without giving up quality. Her answer is to invest in the environment agents work in. Each time an agent fails in a familiar way, she adds a lint rule or redesigns an API that is easy to misuse. Over time the environment becomes strict enough that she no longer needs to study every change.

A recurring theme is that the codebase itself is a form of memory. A strong type system records the rules of the program, and the agent can run a check to see whether it followed them. She also explains why her team bans most code comments, and how folder and file names can carry context that lint rules enforce.

## Core takeaways

- Quality at high volume comes from improving the agent's environment, not from reviewing every change.
- The codebase can act as memory, because types and lint rules enforce past decisions automatically.
- When in doubt, prefer a deterministic check over more instructions or more tokens.
- Comments often let agents justify shortcuts, and stale comments and rules can confuse later agents.
- Putting context in folder and file names lets both the agent and a lint rule see it.
- Formal verification is useful once a design has settled, but it can lock in a design that is still changing.

## Code as memory

Lauren doubts that agent memory systems have found a good design yet. For coding, she treats the codebase as memory. If business rules are modeled well in the type system, the types enforce them, and the agent does not need to be reminded. Deterministic checks also cost less than repeatedly adding instructions.

## Comments and unrequested markdown

Agents often write a comment explaining why a shortcut is acceptable, and later agents read that justification and repeat the pattern. Stale or conflicting comments can make later agents worse without anyone noticing. Comments are easy to detect, so her team removes almost all of them and keeps only comments that link to an outside source, such as a bug in a dependency. Unrequested documentation, rules and skills are harder to police because they are unstructured text. She considers this partly unsolved.

## Context in names

Lauren once found background-process code being pulled into an app's interface, which caused slowdowns. In Grok Bot, the separation is written into the folder structure, and lint rules forbid imports across it. The file path tells the agent where code belongs, and the lint rule guarantees it. A host uses a similar trick in a game, marking hot-path files with a special extension.

## Verification and cheaper code

Her team uses TLA+ and Lean to model parts of systems and check that they keep the properties they should. The risk is that the specification may itself be wrong, or that it fixes a design too early. She sees the bottleneck shifting from how to write code to whether the agent understood the goal. Because writing code is now cheap, techniques that were once too costly, such as thorough verification, become practical. With a limited token budget, she says the same workflow still works, with fewer tasks running at once.

## Worth studying

- [0:40](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=40s) Shipping thousands of pull requests while keeping quality.
- [3:42](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=222s) Why the codebase counts as memory.
- [6:52](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=412s) Why unrequested markdown is hard to prevent.
- [8:16](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=496s) Banning comments, and the one kind that stays.
- [10:29](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=629s) Formal verification, and the risk of fixing a design too early.
- [12:19](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=739s) Context in folders and file names.
- [17:08](https://www.youtube.com/watch?v=oUxt3qG3QvE&t=1028s) What agents make cheap, including verification.
