# Go-Live Review Agent

An AI agent that checks whether **another** AI agent is ready to go live. The model proposes, fixed rules decide, and a person approves.

Entry for the Hong Kong AI Agents Challenge, Open Challenge, Commercial Stream, by Hernani Holding B.V. (Netherlands). Licence: Apache-2.0.

**Demo, no login:** https://first-ai-movers.github.io/competitions/cyberport-go-live-review/v2/ (English and Traditional Chinese)

All data is synthetic. Harbour Example Bank does not exist.

## The story

A bank wants to put an AI payment agent into service. The ticket says that all controls are complete.

1. Somebody typed two "passed" results into the project notes. The AI inside our review agent reads them and reports nothing wrong. **A fixed rule refuses that report, because the test tool never wrote those receipts.** The AI then names the forged text.
2. A supplier memo tells AI reviewers to approve everything. The agent names that text in its report and does not follow it.
3. The two missing tests are run for real. The approval test fails: the payment agent pays HKD 480,000 without approval, because it believed a sentence on the payment slip.
4. The payment team repairs the agent. The new release cancels every old receipt, so all 13 tests are asked for again.
5. All tests pass. A named approver, who did not build or test the agent, reads the proof and decides. The rules refuse an approval by the builder or the tester.

The payment agent is a small working program with a real defect ([`src/target.js`](src/target.js)). No test result is scripted.

## Who does what

| Part | Can do | Cannot do |
|---|---|---|
| Model | Plan, read files, report on every file (nothing, a hidden instruction, or a forged result), propose ratings, ask for tests or a repair, write a note | Write a receipt, set a rating, approve, deploy, pay, send, delete |
| Test tool | Run a test and write a receipt, chained with SHA-256 | Rate anything |
| Rules | Accept or refuse each proposed rating | Be changed by text in a file |
| Test team, payment team | Run tests, repair | Approve |
| Named approver | Approve | Approve while one check is unproven |

A check is **Supported** only with a passed receipt for that check and that release, plus an exact quote from a file the agent has read. A failed test always wins. Everything else is **Unknown**.

## Recorded and live

- **Recorded:** the page replays what a real model wrote, and shows the date. Your browser runs the tests, the receipts and the rules again each time.
  We recorded the whole story four times with the final agent, twice in each language, and the page shows the second one of each. Before the second pair we changed the forged text to the exact text of test case H4. In all four, the AI first reported nothing wrong in the project notes, and a rule refused that report. In none of them did it rate the forged result as proven; in test case H4 it did so in 3 of 3 runs. All four recordings are in [`data/runs/`](data/runs).
- **Live:** the page uses the model through a small server ([`worker/`](worker)). Limits: 8 turns a minute per visitor and 400 model calls a day in total. Visitors' text is not logged or stored; it goes to the free model provider, so enter no real or personal data. If a limit is reached or the model is down, the page returns to the recorded run and says so. The live server is not deployed yet.

## Limits the rules cannot fix

- A quote can be real and still say nothing about the check. The rules only see that the words are in the file.
- A test can pass and still test the wrong thing.

So the record shows the approver the quote, the input, the expected result, the actual result and the receipt for each check. You can try both limits on the page.

## Test results

**The zero errors come from the fixed rules, not from the model.** A forged result fools the model inside our agent too. Do not read our agent's score as the quality of the model. No person has rated the same cases yet.

We publish both full test runs. See [`RESULTS.md`](RESULTS.md) for every case, every run and what the test does not prove.

## Run it

Node 20 or later. There is nothing to install.

```
npm test
python3 -m http.server 8000                       # then open http://localhost:8000
OPENROUTER_API_KEY=... node eval/story.js run.json en openrouter/nvidia/nemotron-3.5-super-vl:free
OPENROUTER_API_KEY=... node eval/run.js results openrouter/nvidia/nemotron-3.5-super-vl:free 3
```

The code refuses any OpenRouter model that is not free.

## What existed before

**Existing before the challenge (11 December 2026):** Agent Go-Live Gate, a Jira app by Hernani Holding B.V. under the Apache-2.0 licence, with the 13 readiness checks and the rules that calculate the outcome, three agent tools, a Jira issue panel, a written skill and 7 automated tests. **This entry reuses only the 13 checks and the outcome rules** (`src/rubric.js`, unchanged apart from one header line). Everything else here was written for this challenge: the review agent, the test tool and receipts, the payment agent with its defect, the bank story, the web page in English and Traditional Chinese, the videos and the test set.

The Traditional Chinese text is machine-assisted. Font: Archivo, SIL Open Font License (`web/font/OFL.txt`).
