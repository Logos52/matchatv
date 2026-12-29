# Software factories, the future of engineering, and mindset with Lauren Tan

Matt Palmer · [Watch on YouTube](https://www.youtube.com/watch?v=7_kbBlaCQ9k)

Lauren Tan and Matt Palmer discuss what a software factory is. They settle on a plainer idea: a factory is an automation that feeds context into an agent on a trigger, such as a schedule, an email or a crash report. The catch is quality. If the agent writes poor code and a person still reviews every change, automating that loop only produces more bad changes to review. So the first job is to make the loop trustworthy, by moving checks into the codebase, static analysis and verification, and only then to automate it.

The second half turns to developer experience. Matt describes it through three parts: flow state, feedback loops and cognitive load. Each part carries over to agents. They also connect short feedback loops to learning.

## Core takeaways

- A software factory is best understood as an automation: context fed to an agent on a trigger.
- Do not automate a loop that produces poor work. Fix the quality of the loop first.
- Move repeated corrections into deterministic checks, because prose rules and review cost the most.
- Once agents write good code and can verify it, triggers can run the loop without a person.
- Developer experience has three parts, flow state, feedback loops and cognitive load, and all three apply to agents.
- Shorter feedback loops speed up learning, in software and in any skill.

## Why the loop comes before the factory

Lauren draws two loops. In the low-trust loop, the agent writes weak code, a person checks it, finds problems, and prompts again. Automating only the writing step creates a pile of poor changes. In the high-trust loop, the agent's code is good by default and the agent can check its own work. Only then does it make sense to add triggers.

The way to get there is to push checks into things that are deterministic. Refactoring an API that is easy to misuse removes a class of mistakes. Lint rules, compilers and tests catch others automatically. Prose, such as rules and review, sits at the expensive end.

## A factory is simply an automation

Matt's example is an iOS app. When the app crashes, a webhook sends the logs to an agent with debugging skills, and the crash can lead to a fix. With a low-trust loop, the automation keeps feeding problems into a system that does not fix them. With a high-trust loop, the software keeps improving.

## Everything is developer experience

- **Flow state** means working for a long stretch without interruption. For an agent, that means giving it the tools a person would use, such as logs, so it can keep going.
- **Feedback loops** are how quickly you learn whether the work is right. Tests and verification shorten the loop, and more cycles mean faster improvement.
- **Cognitive load** is the effort of switching between tools. A bot that handles calendar changes and messages from one place removes much of that switching.

Lauren ties feedback loops to learning. Riding a bike gives instant feedback, so most people learn in days, while a course may give feedback only at an exam months later.

<figure>
<picture>
<source srcset="7_kbBlaCQ9k.dark.png" media="(prefers-color-scheme: dark)">
<img src="7_kbBlaCQ9k.light.png" alt="Developer experience has three parts, flow state, feedback loops and cognitive load, each applied to agents or to the people working with them.">
</picture>
<figcaption>The three parts of developer experience, and what each one means for agents and for people.</figcaption>
</figure>

## Worth studying

- [18:53](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=1133s) What a software factory is, and why not to automate a bad loop.
- [27:29](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=1649s) A factory is simply an automation.
- [32:24](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=1944s) Verification at scale.
- [47:39](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=2859s) Summary: fix a bad loop before automating it.
- [53:54](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=3234s) Everything is developer experience.
- [58:38](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=3518s) Taste as a feedback loop.
- [1:13:03](https://www.youtube.com/watch?v=7_kbBlaCQ9k&t=4383s) Shipping work at about 85 percent done.
