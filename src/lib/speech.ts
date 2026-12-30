import { useCallback, useEffect, useRef, useState } from 'react';
import type { SttServerMessage } from '../../shared/api';

export type SpeechState = 'idle' | 'starting' | 'recording' | 'stopping';

export function speechUnsupportedReason(): string | null {
  if (!window.isSecureContext) return 'Voice input needs a secure connection (HTTPS or localhost).';
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === 'undefined') return 'This browser does not support voice input.';
  return null;
}

function micError(error: unknown) {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone access was denied. Allow it in your browser settings, or type your answer.';
  if (name === 'NotFoundError') return 'No microphone was found. You can still type your answer.';
  return 'Could not start voice input. You can still type your answer.';
}

interface Session {
  stream?: MediaStream;
  context?: AudioContext;
  socket?: WebSocket;
  timer?: number;
  closed: boolean;
}

function releaseAudio(s: Session) {
  s.stream?.getTracks().forEach((t) => t.stop());
  s.stream = undefined;
  void s.context?.close().catch(() => {});
  s.context = undefined;
}

function teardown(s: Session) {
  s.closed = true;
  window.clearTimeout(s.timer);
  releaseAudio(s);
  s.socket?.close();
}

/** Streams microphone audio to the server and reports the running transcript. */
export function useSpeech(onText: (text: string) => void) {
  const [state, setState] = useState<SpeechState>('idle');
  const [error, setError] = useState('');
  const session = useRef<Session | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const end = useCallback((s: Session, message = '') => {
    teardown(s);
    if (session.current !== s) return;
    session.current = null;
    setState('idle');
    setError(message);
  }, []);

  const cancel = useCallback(() => {
    if (session.current) end(session.current);
    setError('');
  }, [end]);

  useEffect(() => cancel, [cancel]);

  const start = useCallback(async () => {
    if (session.current) return;
    const s: Session = { closed: false };
    session.current = s;
    setError('');
    setState('starting');
    try {
      // Create the context during the click so Safari allows audio.
      const context = new AudioContext();
      s.context = context;
      void context.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      if (s.closed) return stream.getTracks().forEach((t) => t.stop());
      s.stream = stream;
      await context.audioWorklet.addModule(`${import.meta.env.BASE_URL}pcm-worklet.js`);
      if (s.closed) return;

      const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${scheme}://${window.location.host}/api/stt?rate=${context.sampleRate}`);
      socket.binaryType = 'arraybuffer';
      s.socket = socket;
      socket.onclose = () => {
        if (!s.closed) end(s, 'The voice input connection was lost. Please try again.');
      };
      socket.onmessage = (event) => {
        if (s.closed) return;
        const msg = JSON.parse(event.data) as SttServerMessage;
        if (msg.type === 'ready') {
          const node = new AudioWorkletNode(context, 'pcm-capture', { channelCount: 1, channelCountMode: 'explicit' });
          node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
            if (socket.readyState === WebSocket.OPEN && s.stream) socket.send(e.data);
          };
          const mute = context.createGain();
          mute.gain.value = 0;
          context.createMediaStreamSource(stream).connect(node).connect(mute).connect(context.destination);
          setState('recording');
        } else if (msg.type === 'partial') onTextRef.current(msg.text);
        else if (msg.type === 'final') {
          if (msg.text) onTextRef.current(msg.text);
          end(s, msg.text ? '' : 'No speech was detected. Try again or type your answer.');
        } else end(s, msg.message);
      };
    } catch (e) {
      end(s, micError(e));
    }
  }, [end]);

  const stop = useCallback(() => {
    const s = session.current;
    if (!s) return;
    if (s.socket?.readyState !== WebSocket.OPEN) return end(s);
    releaseAudio(s);
    setState('stopping');
    s.socket.send('stop');
    s.timer = window.setTimeout(() => end(s), 10000);
  }, [end]);

  return { state, error, start, stop, cancel };
}
