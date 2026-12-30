// Runs Gipformer decoding in a child process, so a native failure cannot stop the API.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sherpa = require('sherpa-onnx-node');
const { paths, threads } = JSON.parse(process.argv[2]);
const SAMPLE_RATE = 16000;
const post = (msg) => process.send?.(msg);

const recognizer = new sherpa.OnlineRecognizer({
  featConfig: { sampleRate: SAMPLE_RATE, featureDim: 80 },
  modelConfig: {
    transducer: { encoder: paths.encoder, decoder: paths.decoder, joiner: paths.joiner },
    tokens: paths.tokens,
    numThreads: threads,
    provider: 'cpu',
    debug: 0,
  },
  decodingMethod: 'modified_beam_search',
  maxActivePaths: 4,
  enableEndpoint: 1,
  rule1MinTrailingSilence: 2.4,
  rule2MinTrailingSilence: 1.2,
  rule3MinUtteranceLength: 20,
});

const sessions = new Map();

function decode(stream) {
  while (recognizer.isReady(stream)) recognizer.decode(stream);
  return recognizer.getResult(stream).text.trim();
}

const join = (parts) => parts.filter(Boolean).join(' ');

process.on('disconnect', () => process.exit(0));

process.on('message', ({ type, id, samples, sampleRate }) => {
  try {
    if (type === 'open') {
      sessions.set(id, { stream: recognizer.createStream(), done: [], shown: '', rate: SAMPLE_RATE });
      return;
    }
    const s = sessions.get(id);
    if (!s) return;
    if (type === 'audio') {
      s.rate = sampleRate;
      s.stream.acceptWaveform({ samples, sampleRate });
      let current = decode(s.stream);
      if (recognizer.isEndpoint(s.stream)) {
        if (current) s.done.push(current);
        recognizer.reset(s.stream);
        current = '';
      }
      const text = join([...s.done, current]);
      if (text !== s.shown) {
        s.shown = text;
        post({ type: 'partial', id, text });
      }
    } else if (type === 'finish') {
      sessions.delete(id);
      // One second of silence lets the encoder emit the last words.
      // sherpa-onnx aborts if the sample rate changes within a stream.
      s.stream.acceptWaveform({ samples: new Float32Array(s.rate), sampleRate: s.rate });
      s.stream.inputFinished();
      post({ type: 'final', id, text: join([...s.done, decode(s.stream)]) });
    } else if (type === 'close') {
      sessions.delete(id);
    }
  } catch (error) {
    sessions.delete(id);
    post({ type: 'error', id, message: String(error?.message ?? error) });
  }
});

post({ type: 'loaded' });
