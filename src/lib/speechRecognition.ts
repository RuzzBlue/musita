import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capgo/capacitor-speech-recognition';

export type SpeechStopFn = () => Promise<void>;

export interface SpeechCallbacks {
  onTranscript: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

const WEB_ERROR_MESSAGES: Record<string, string> = {
  'not-allowed':
    'Microphone blocked. Allow mic access in browser settings, then try again.',
  'service-not-allowed':
    'Speech recognition blocked. Use Chrome and allow microphone access.',
  'audio-capture': 'No microphone found or it is in use by another app.',
  'network': 'Speech recognition needs internet on this browser.',
  'no-speech': 'No speech detected. Tap Record and speak clearly.',
  'aborted': 'Recording stopped.',
  'language-not-supported': 'Language not supported for speech recognition.',
};

function webSpeechCtor(): (new () => WebSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export async function isSpeechAvailable(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { available } = await SpeechRecognition.available();
      return available;
    } catch {
      return false;
    }
  }
  return webSpeechCtor() !== null;
}

async function startNativeSpeech(cb: SpeechCallbacks): Promise<SpeechStopFn> {
  const perm = await SpeechRecognition.requestPermissions();
  if (perm.speechRecognition !== 'granted') {
    const msg = 'Microphone permission denied. Open app settings and allow Musita to use the microphone.';
    cb.onError(msg);
    cb.onEnd();
    throw new Error(msg);
  }

  const { available } = await SpeechRecognition.available();
  if (!available) {
    const msg = 'Speech recognition is not available on this device.';
    cb.onError(msg);
    cb.onEnd();
    throw new Error(msg);
  }

  const handles: PluginListenerHandle[] = [];
  let ended = false;
  const endOnce = () => {
    if (ended) return;
    ended = true;
    cb.onEnd();
  };

  handles.push(
    await SpeechRecognition.addListener('partialResults', (event) => {
      const text = event.accumulatedText || event.matches?.[0];
      if (text) cb.onTranscript(text);
    })
  );

  handles.push(
    await SpeechRecognition.addListener('error', (event) => {
      cb.onError(event.message ?? 'Speech recognition error');
      endOnce();
    })
  );

  handles.push(
    await SpeechRecognition.addListener('listeningState', (event) => {
      if (event.state === 'stopped' || event.status === 'stopped') {
        endOnce();
      }
    })
  );

  try {
    await SpeechRecognition.start({
      language: 'en-US',
      maxResults: 1,
      partialResults: true,
      popup: false,
    });
  } catch (err) {
    for (const h of handles) await h.remove();
    const msg = err instanceof Error ? err.message : 'Could not start speech recognition.';
    cb.onError(msg);
    cb.onEnd();
    throw err;
  }

  return async () => {
    try {
      await Promise.race([
        SpeechRecognition.forceStop({ timeout: 400 }),
        new Promise<void>((resolve) => setTimeout(resolve, 600)),
      ]);
    } catch {
      // forceStop can time out on some Android builds
    }
    for (const h of handles) await h.remove();
    endOnce();
  };
}

async function startWebSpeech(cb: SpeechCallbacks): Promise<SpeechStopFn> {
  const Ctor = webSpeechCtor();
  if (!Ctor) {
    const msg =
      'Speech recognition is not supported here. On phone, install the Musita app. On desktop, use Chrome.';
    cb.onError(msg);
    cb.onEnd();
    throw new Error(msg);
  }

  if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    const msg =
      'Speech needs HTTPS. Use localhost on desktop, or test on phone with the built Musita app.';
    cb.onError(msg);
    cb.onEnd();
    throw new Error(msg);
  }

  const recognition = new Ctor();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((r) => r[0]?.transcript ?? '')
      .join('');
    if (transcript) cb.onTranscript(transcript);
  };

  recognition.onerror = (event) => {
    const msg = WEB_ERROR_MESSAGES[event.error] ?? `Speech error: ${event.error}`;
    if (event.error !== 'aborted') cb.onError(msg);
    cb.onEnd();
  };

  recognition.onend = () => {
    cb.onEnd();
  };

  try {
    recognition.start();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not start microphone.';
    cb.onError(msg);
    cb.onEnd();
    throw err;
  }

  return async () => {
    recognition.stop();
  };
}

export async function startSpeechRecognition(cb: SpeechCallbacks): Promise<SpeechStopFn> {
  if (Capacitor.isNativePlatform()) {
    return startNativeSpeech(cb);
  }
  return startWebSpeech(cb);
}

interface WebSpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: WebSpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: WebSpeechRecognitionErrorEvent) => void) | null;
}

interface WebSpeechRecognitionEvent {
  results: { length: number; [index: number]: { [index: number]: { transcript: string } } };
}

interface WebSpeechRecognitionErrorEvent {
  error: string;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  }
}
