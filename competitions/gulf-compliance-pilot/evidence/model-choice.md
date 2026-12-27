# Why this model

Measured on 27 December 2026, on the 18 tuning texts in `eval/cases.json`, on one shared Linux machine. Compressed 8-bit versions of each model.

| Model | Size | What happened |
|---|---|---|
| Qwen2.5 0.5B Instruct | 512 MB | Unusable text in this compressed version. Stopped after 10 of 18 texts (time limit). |
| SmolLM2 360M Instruct | not recorded | Unusable text on most inputs |
| Qwen3 0.6B | 618 MB | Often right, but it invented profits and staff numbers, some copied from the example in its instructions |
| DistilBERT question answering | 66 MB | Always gives an answer, also when the text has none |
| **DeBERTa v3 xsmall zero-shot** (MIT licence) | 87 MB | Rarely sure, but right when it was sure. **Chosen.** |

The chosen model cannot write text. It only scores how well a sentence supports a statement, so it has no way to invent a fact or a source.
