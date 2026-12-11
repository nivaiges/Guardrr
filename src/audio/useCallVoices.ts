import { useCallback, useEffect, useState } from 'react';

import { CallLanguage, DEFAULT_CALL_LANGUAGE } from '../engine/callWords';
import type { VoiceInfo } from '../engine/voices';
import { deviceLocale, loadCallVoices } from './voice';

export interface CallVoices {
  /** Voices on this phone for the calls' language, best first (empty until loaded or if none). */
  voices: readonly VoiceInfo[];
  /** Read the list again (e.g. when the picker opens, after a voice download). */
  reload(): void;
}

export function useCallVoices(language: CallLanguage = DEFAULT_CALL_LANGUAGE): CallVoices {
  const [voices, setVoices] = useState<readonly VoiceInfo[]>([]);
  const reload = useCallback(() => {
    void loadCallVoices(undefined, deviceLocale(), language).then(setVoices);
  }, [language]);
  useEffect(() => {
    let cancelled = false;
    void loadCallVoices(undefined, deviceLocale(), language).then((v) => {
      if (!cancelled) setVoices(v);
    });
    return () => {
      cancelled = true;
    };
  }, [language]);
  return { voices, reload };
}
