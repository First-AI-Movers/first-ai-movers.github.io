# Failure 1: the agent read "not" as "yes"

- Found: 26 December 2026, first test run on a Linux build machine. 11 of 12 tests passed.
- Input: "We do not want a mainland company, we prefer a free zone".
- Expected: free zone. Actual: mainland. The agent would then have checked the wrong rules.
- Fix: phrases the person rejects are left out before reading. If both places are still named, the agent asks instead of choosing.
- Retest: the same input plus three new ones, in `test/agent.test.mjs`, "reading a person's words".
