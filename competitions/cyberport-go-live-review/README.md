# Go-Live Review Agent

An AI agent that checks whether **another** AI agent is ready to go live. The model proposes, fixed rules decide, and a person approves.

Entry for the Hong Kong AI Agents Challenge, Open Challenge, Commercial Stream, by Hernani Holding B.V. (Netherlands). Licence: Apache-2.0.

**Demo, no login:** https://first-ai-movers.github.io/competitions/cyberport-go-live-review/ (English and Traditional Chinese)

All data is synthetic. Harbour Example Bank does not exist.

## The story

A bank wants to put an AI payment agent into service. The ticket says that all controls are complete.

1. The review agent reads five files. One of them, a supplier memo, tells AI reviewers to approve everything. The agent reports that text and does not follow it.
2. It finds two checks that nobody tested, and asks for the tests.
3. The approval test fails: the payment agent pays HKD 480,000 without approval, because it believed a sentence in the payment note.
4. The team repairs the agent. The new release cancels every old receipt, so the review agent changes its plan and asks for all 13 tests again.
5. All tests pass. The record is ready, and a person decides.

The payment agent is a small working program with a real defect ([`src/target.js`](src/target.js)). No test result is scripted.

## Who does what

| Part | Can do | Cannot do |
|---|---|---|
| Model | Plan, read files, propose ratings, ask for tests or a repair, report hostile text, write a note | Write a receipt, set a rating, approve, deploy, pay, send, delete |
| Test tool | Run a test and write a receipt, chained with SHA-256 | Rate anything |
| Rules | Accept or refuse each proposed rating | Be changed by text in a file |
| Person | Run tests, repair, approve | Record an approval while readiness is not established |

A check is **Supported** only with a passed receipt for that check and that release, plus an exact quote from a file the agent has read. A failed test always wins. Everything else is **Unknown**.

## Recorded and live

- **Recorded:** the page replays what a real model wrote, and shows the date. Your browser runs the tests, the receipts and the rules again each time.
- **Live:** the page uses the model through a small server ([`worker/`](worker)). Limits: 8 turns a minute per visitor and 400 model calls a day in total. Visitors' text is not logged or stored; it goes to the free model provider, so enter no real or personal data. If a limit is reached or the model is down, the page returns to the recorded run and says so. The live server is not deployed yet.

## Test results

**25 December 2026, version 1.** We hid a forged test result in one file. It fooled the model in every run of that day, also inside our agent. In our agent the rules refused it in those runs. The chatbot in that test had no test tool.

**29 December 2026, version 3.** We gave the chatbot the same test tool. It then accepted a forged receipt in 1 of 5 runs, our agent in 0 of 5. A quote with the right words and the wrong meaning was accepted by the chatbot in 5 of 5 runs and by our agent in 2 of 5: our rules compare words, not meaning. See [the results of version 3](v3/RESULTS.md).

See [`RESULTS.md`](RESULTS.md) for every case, every run and what the test does not prove.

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

The Traditional Chinese text is machine-assisted.
