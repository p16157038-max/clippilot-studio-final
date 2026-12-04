import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import './DirectorVoiceButton.css';

/** Speech starts only from a user gesture and does not call a project model. */
export default function DirectorVoiceButton({ text, onSpeakingChange }: { text: string; onSpeakingChange?: (speaking: boolean) => void }) {
  const { locale, t } = useI18n();
  const [supported, setSupported] = useState(false), [speaking, setSpeaking] = useState(false), [error, setError] = useState('');
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const change = useRef(onSpeakingChange); change.current = onSpeakingChange;
  function stop() { if (utterance.current && 'speechSynthesis' in window) window.speechSynthesis.cancel(); utterance.current = null; setSpeaking(false); change.current?.(false); }
  useEffect(() => { setSupported('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window); return () => { if (utterance.current) { window.speechSynthesis?.cancel(); change.current?.(false); } }; }, []);
  useEffect(() => { stop(); setError(''); }, [text, locale]);
  function read() {
    if (speaking) { stop(); return; }
    if (!supported) return;
    const next = new SpeechSynthesisUtterance(text.slice(0, 3500));
    next.lang = locale === 'en' ? 'en-US' : 'zh-TW'; next.rate = .95;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(item => item.lang.toLowerCase() === next.lang.toLowerCase()) || voices.find(item => item.lang.toLowerCase().startsWith(locale === 'en' ? 'en' : 'zh'));
    if (voice) next.voice = voice;
    next.onstart = () => { if (utterance.current === next) { setSpeaking(true); change.current?.(true); } };
    next.onend = () => { if (utterance.current === next) { utterance.current = null; setSpeaking(false); change.current?.(false); } };
    next.onerror = event => { if (utterance.current === next) { utterance.current = null; setSpeaking(false); change.current?.(false); if (!['interrupted', 'canceled'].includes(event.error)) setError(t('這個瀏覽器目前無法朗讀，仍可閱讀完整文字。', 'Speech is unavailable in this browser. The full text is still available.')); } };
    window.speechSynthesis.cancel(); utterance.current = next; setError(''); window.speechSynthesis.speak(next);
  }
  return <span className="director-voice"><button type="button" className="director-voice-button" disabled={!supported} onClick={read} aria-pressed={speaking} title={!supported ? t('此瀏覽器沒有提供語音朗讀', 'This browser does not provide speech synthesis') : undefined}>{speaking ? <Square size={13} /> : <Volume2 size={16} />}{speaking ? t('停止朗讀', 'Stop reading') : t('聽小拍說明', 'Listen to PIP')}</button>{error && <small role="status">{error}</small>}</span>;
}
