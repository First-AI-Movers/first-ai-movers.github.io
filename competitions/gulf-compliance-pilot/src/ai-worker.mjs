// Runs the model in a background worker, so the page stays usable. The person's text is never sent anywhere.
import { suggest, MODEL, REVISION } from './reader.mjs';
let model;
self.onmessage = async ({ data }) => {
  try {
    if (!model) {
      const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');
      model = await pipeline('zero-shot-classification', MODEL, { dtype: 'q8', device: 'wasm', revision: REVISION, progress_callback: (p) => { if (p.status === 'progress' && p.file?.endsWith('.onnx')) self.postMessage({ progress: Math.round(p.progress) }); } });
    }
    const score = async (text, statements) => { const r = await model(text, statements, { hypothesis_template: '{}', multi_label: true }); return statements.map((x) => r.scores[r.labels.indexOf(x)]); };
    self.postMessage({ done: await suggest(data.text, data.known, score) });
  } catch (e) { self.postMessage({ failed: String(e.message ?? e) }); }
};
