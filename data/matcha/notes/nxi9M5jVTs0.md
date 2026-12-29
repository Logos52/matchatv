# From Assistant to Software Factory: 3 levels

Matt Palmer · [Watch on YouTube](https://www.youtube.com/watch?v=nxi9M5jVTs0)

Matt Palmer explains how Grok Bot differs from a chat assistant, then walks through three levels of using it: an assistant that handles one-off tasks, a bot that owns one repeatable job, and a team of bots that pass work to each other. The thread through all three is taking the person out of the loop. At the first level you still ask for each task. At the second, a bot runs a workflow when triggered. At the third, one bot hands work to another, so feedback can become a fix without anyone carrying it between steps. He calls that hand-off the start of a software factory, and says the pattern applies to other knowledge work, such as support or sales.

He also separates Grok Bot from Grok Build. Bot is a lightweight harness for quick knowledge work and for reacting to events. Build is a heavier coding harness for complex engineering. Together, Bot can gather and filter context, then start a coding agent with only the relevant details.

## Core takeaways

- Grok Bot is proactive: it can act on a schedule or when an event happens, not only when asked.
- Bot is a lightweight harness for knowledge work; Build is a coding harness for complex work.
- Level 1, an assistant: delegate one-off tasks and let the bot keep tools in sync.
- Level 2, a bot with a job: give one bot a repeatable workflow and share it with the team.
- Level 3, a team of bots: let bots owned by different teams hand work to each other.
- A software factory here means stepping out of the loop yourself and reviewing the result.

## What makes a bot different from a chat

Most chat assistants wait to be asked. A bot can act on a timer or when something happens, such as a receipt arriving in an inbox. It can notice a change, such as a flight time moving, and offer to fix what follows. It works in meetings and Slack, and it has its own computer, so it can use websites and connected tools.

## The three levels

**Level 1: an assistant.** Connect a calendar, Slack or email and ask for things. Palmer's example is a launch that gets rescheduled. By hand, that means moving invites, messaging people and updating timelines. An assistant bot can do the rescheduling and keep everything in sync.

**Level 2: a bot with a job.** A job is a workflow that repeats, such as fixing production bugs. You give a bot the steps and tools it needs, and it runs them when triggered. Installed in a Slack channel, a team bot can investigate a reported bug, check the logs, and ask whether to start a coding agent, passing it a small, clean set of context.

**Level 3: a team of bots.** This step removes the person who used to pass work along. A support team can own a bot that collects feedback. When the feedback is a bug, that bot calls the triage bot, which starts the fix. Each bot has its own identity and owner.

<figure>
<picture>
<source srcset="nxi9M5jVTs0.dark.png" media="(prefers-color-scheme: dark)">
<img src="nxi9M5jVTs0.light.png" alt="Three levels of using Grok Bot: an assistant, a bot with a job, and a team of bots, each taking the person further out of the loop.">
</picture>
<figcaption>Each level takes the person further out of the loop, from one-off tasks to bots that hand work to each other.</figcaption>
</figure>

## Worth studying

- [0:31](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=31s) What makes Grok Bot proactive.
- [3:54](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=234s) Bot as a lightweight harness and Build as a coding harness.
- [6:06](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=366s) Level 1: the rescheduled launch.
- [8:48](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=528s) Level 2: a production triage bot.
- [14:42](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=882s) Level 3: a support bot handing bugs to triage.
- [16:36](https://www.youtube.com/watch?v=nxi9M5jVTs0&t=996s) Recap: the loop from feedback to finished work.
