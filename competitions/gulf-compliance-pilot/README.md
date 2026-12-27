# GulfCompliancePilot

An agent for founders who want to start a business in Dubai. You describe your plan in your own words. The agent works out which official rules apply, asks for what is missing, checks each rule, and shows an official source for every result. A person approves the report before it opens.

Entry for the Create AI Agents Championship (Dubai), category Best Business AI Agent. Registered by Dr. Hernani Costa, Hernani Holding B.V. (Netherlands). Licence: Apache-2.0.

**Try it, no login and nothing to install:** https://first-ai-movers.github.io/competitions/gulf-compliance-pilot/

Prototype. It gives information from official pages, not legal or tax advice. The companies in the samples and tests are made up. No customer uses it yet, and no lawyer or tax adviser has checked it yet.

## Who does what

| Part | Can do | Cannot do |
|---|---|---|
| Rules that read | Find amounts, countries and names in your text | Guess. No match means the agent asks |
| AI reader (small language model, in your browser) | Suggest an answer, with the sentence it came from | Decide, write text, name a rule or a source |
| Checks | Apply 10 fixed rules from the UAE government portal | Show a result without a valid source |
| Source check | Refuse a result with no source, an unknown source, or a source read more than 90 days ago | Be switched off |
| Person | Correct every answer, approve the report | Approve while a question is open |

## Your data

Your text stays in your browser. With the AI reader on, the browser downloads the model from Hugging Face and its software from jsDelivr. Nothing you write is sent.

## Sources

22 short quotes from 7 pages of [u.ae](https://u.ae/), the official portal of the UAE government, read on 26 December 2026. `tools/build-sources.mjs` stops if a quote is not on its page word for word.

## Test results, 27 December 2026

We wrote 36 made-up business plans with the facts each one states, before running any model. Half were used for tuning. The other half was run once, after the design was fixed.

| Held-out half, 33 stated facts | Read correctly | Wrong | Left for the person to answer |
|---|---|---|---|
| Rules only | 12 | 1 | 21 |
| Rules and AI reader | 16 | 1 | 17 |

The one wrong value came from a rule ("will be exported" read as an activity). We fixed it after this run, so the table shows the result before the fix. The same team wrote the texts and the agent, so an outside test is still needed.

- Logic: 19 of 19 tests pass (`npm test`).
- Three failures and their repairs: [`evidence/`](evidence). Model comparison: [`evidence/model-choice.md`](evidence/model-choice.md).
- Cost per run: no paid service is used. The model runs on the visitor's device.

## Run it

```
npm test
python3 -m http.server 8000      # then open http://localhost:8000
npm i --no-save @huggingface/transformers@4.3.2 && node eval/run.mjs heldout
```

## Limits

- It covers 10 checks, not all rules. Sector licences, visas, banking and rents are not included.
- It reads English only.
- Rules change. After 90 days without a new reading, the agent refuses its own sources.
