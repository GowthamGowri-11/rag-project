import { useState, useEffect, useRef, useCallback } from 'react';

const SPEAKER_STORAGE_KEY = 'atlyx_chat_speaker_enabled';

/**
 * Browser Text-to-Speech helper for reading assistant answers aloud.
 * Isolated from voice-input recognition — toggling this never changes query flow.
 */
export function useSpeechSynthesis() {
  const [isSupported] = useState(() =>
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  );
  const [speakerEnabled, setSpeakerEnabled] = useState(() => {
    try {
      return sessionStorage.getItem(SPEAKER_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const utteranceRef = useRef(null);

  const stop = useCallback(() => {
    if (!isSupported) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    utteranceRef.current = null;
    setIsSpeaking(false);
  }, [isSupported]);

  const speak = useCallback((text, lang = 'en-IN') => {
    if (!isSupported || !speakerEnabled) return;
    const clean = String(text || '')
      .replace(/\*{1,3}/g, '')
      .replace(/[_#>`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) return;

    stop();

    try {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = lang || 'en-IN';
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        utteranceRef.current = null;
        setIsSpeaking(false);
      };
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Speech synthesis unavailable:', err);
      setIsSpeaking(false);
    }
  }, [isSupported, speakerEnabled, stop]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerEnabled((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(SPEAKER_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      if (!next) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        setIsSpeaking(false);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isSupported,
    speakerEnabled,
    isSpeaking,
    toggleSpeaker,
    speak,
    stop
  };
}
