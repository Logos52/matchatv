# Why AI Agents Are Turning Into Bots: Lauren Tan and Matt Palmer

Latent Space · [Watch on YouTube](https://www.youtube.com/watch?v=wyM8cSv85hk)

Lauren Tan and Matt Palmer talk with Latent Space about how Grok Bot moved from an agent with its own computer toward something closer to a teammate. A bot can sit in Slack, join meetings, and work alongside people and other bots. The conversation keeps returning to one shift: as models get better at writing code, the hard part is no longer how to do the work but whether the agent understood what was wanted.

They spend a long stretch on skills, the saved instructions that tell an agent how to do a task. Lauren's favourite is a one-line skill that asks the agent to restate the request in its own words, so a mismatch shows up before any work is done. They also discuss how many skills are too many, and how to test whether a skill helps.

## Core takeaways

- A bot with its own computer and a place in Slack or meetings starts to act like a colleague.
- Team bots let several people work with the same bot in a shared thread.
- As agents get more capable, the bottleneck moves from doing the work to understanding the intent.
- Asking an agent to restate a request in its own words is a cheap way to check understanding.
- Skills share the context window, so too many skills can confuse the agent.
- Judge a skill by testing it, with a judge built on another company's model to reduce bias.

## From agents to teammates

A bot added to Slack can join a thread where several colleagues plan a feature, which makes the work shared rather than one person talking to one agent. A bot can also join a meeting and answer questions during the call. Lauren traces part of this to giving each bot its own computer, which makes it feel more like a colleague with its own workspace.

## Checking intent before the work

The restating skill matters because agents can now produce good code by default, so the risk is that they build the wrong thing well. Restating the request exposes a misunderstanding early. It also helps when the person lacks the vocabulary for what they want, as when Lauren asked for music for a game without a music background.

## Skills: fewer, shorter, tested

A skill's name and description are loaded into the agent's context, so a large collection takes up room and can mislead the agent. Lauren puts a practical ceiling at around 100 skills, and her own collection marks most skills so they load only when called on purpose. As models improved, skills could shrink from step-by-step instructions toward the goal.

To know whether a skill helps, she uses evaluations: a rubric, a model acting as judge, and a second judge built on another company's model, because models tend to favour answers from their own kind. She warns against skills that collect past bugs, and prefers skills that state a general principle.

She also says the team shipped about 11,000 pull requests in a month, but fewer than 20 percent were new features. The rest went to fixes, reliability and speed.

## Worth studying

- [7:22](https://www.youtube.com/watch?v=wyM8cSv85hk&t=442s) Team bots in Slack and working together in one thread.
- [15:29](https://www.youtube.com/watch?v=wyM8cSv85hk&t=929s) About 11,000 pull requests, and how few were new features.
- [17:24](https://www.youtube.com/watch?v=wyM8cSv85hk&t=1044s) The skill that asks the agent to restate the task.
- [21:45](https://www.youtube.com/watch?v=wyM8cSv85hk&t=1305s) Why too many skills crowd the context.
- [26:58](https://www.youtube.com/watch?v=wyM8cSv85hk&t=1618s) Evaluating skills with judges from another model family.
- [44:02](https://www.youtube.com/watch?v=wyM8cSv85hk&t=2642s) Why a bot with its own computer feels like a colleague.
