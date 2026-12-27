# Failure 2: the agent took other people's facts for the company's own

- Found: 27 December 2026, while testing models on the tuning texts.
- Input A: "My cousin has a free zone company. I want a normal Dubai city licence for my car repair garage." Expected: mainland, or a question. Actual: free zone.
- Input B: "We import olive oil from Spain ..." Expected: no home country. Actual: Spain.
- Fix: sentences about someone else are left out. A country counts only where the text speaks about the company itself.
- Retest: both inputs, in `test/reader.test.mjs`, "reading words". For input A the AI reader now suggests mainland and shows the sentence.
