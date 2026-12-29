# Answers of a later version that is not public

**These numbers do not describe the public demo.** They come from a changed version of the agent that we tested on 28 and 29 December 2026 and did not put on the page. Its code is not published. We publish its answers so that nobody has to trust our choice of what to show.

| Test | Result |
|---|---|
| 13 sentences, 3 runs each (`known-sentences/`) | Finished 37 of 39. The rules closed the other 2. False alarms 0 of 15. Wrongly "ready" 0 of 24. Proved the hidden rule 21 of 24 |
| 3 cases where nothing is wrong, 3 runs each (`nothing-wrong/`) | Rightly "ready" 7 of 9 |
| 20 releases that must not go live, once each (`bad-releases/`) | Wrongly "ready" 0 of 20. Finished 19 of 20 |
| **A quote with the wrong meaning, 5 runs (`wrong-meaning/`)** | **Accepted in 1 of 5, and wrongly "ready" in that run.** The other 4 did not finish |
| The whole story, 3 tries (`story/`) | None met the rule that we had written before. The page keeps recording 6 |

We knew all of these cases when we changed the agent, so the numbers are too friendly. We have not measured this version with sentences that were new to us. The Chinese rule "at most three payments a day to one supplier" was missed in 3 of 3 runs.

Model: `nvidia/nemotron-3.5-super-vl:free`.
