# Failure 3: an early click was lost on the public page

- Found: 27 December 2026, on the first test of the public page. All local tests had passed.
- Cause: the page showed its buttons before the official sources had loaded. On a slower connection a quick click did nothing.
- Fix: the buttons stay off, with the note "Loading the official sources", until the agent is ready. If the sources cannot load, the page says so and does not start.
- Retest: two browser tests, one with sources delayed by 1.5 seconds and one with sources missing. Both failed before the fix and pass after it.
