// The AI thinks here, so the screen never freezes.
import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/lib/index.js';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = e => handler.onmessage(e);
