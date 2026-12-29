import {useEffect, useRef, useState} from 'react';
import {Square, Volume2} from 'lucide-react';
import {voiceApi} from '../services/api';

let active;
export function stopReply() {
  active?.stop();
}

// Only mounted for fresh microphone replies. History and typed questions stay silent.
export default function ReadReply({content, disabled}) {
  const text = content.replace(/https?:\/\/\S+/g, '').replace(/[*#_\x60]/g, '').trim();
  const kn = /[\u0c80-\u0cff]/.test(text);
  const [state,setState] = useState('loading');
  const audio = useRef(null);

  useEffect(() => {
    if (!text) return;
    stopReply();
    const request = new AbortController();
    const sound = new Audio();
    audio.current = sound;
    let url;
    const player = {
      stop() {
        if (active === player) active = null;
        request.abort();
        sound.pause();
        if (url) URL.revokeObjectURL(url);
        setState('done');
      },
    };
    active = player;
    sound.onended = player.stop;
    sound.onplaying = () => { if (active === player) setState('playing'); };
    sound.onerror = () => { if (active === player) setState('error'); };
    const timer = setTimeout(async () => {
      try {
        const {data} = await voiceApi.synthesize(text, request.signal);
        if (active !== player) return;
        url = URL.createObjectURL(data);
        sound.src = url;
        await sound.play();
      } catch (err) {
        if (active === player) setState(err.name === 'NotAllowedError' ? 'blocked' : 'error');
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      if (active === player) player.stop();
      sound.onended = sound.onplaying = sound.onerror = null;
    };
  }, [text]);

  if (!text || state === 'done') return null;
  if (state === 'error') return <small role="status">
    {kn ? 'ಕನ್ನಡ ಧ್ವನಿ ಸಿದ್ಧವಾಗಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ.' : 'Voice unavailable. Check the Piper download.'}
  </small>;
  const blocked = state === 'blocked';
  return <button type="button" disabled={disabled}
    className={'btn mt-2 rounded-pill ' + (blocked ? 'btn-success' : 'btn-danger')}
    onClick={() => blocked ? audio.current.play().catch(()=>setState('error')) : stopReply()}>
    {blocked ? <Volume2 size={20}/> : <Square size={18} fill="currentColor"/>}
    {' '}{blocked ? (kn?'ಆಲಿಸಿ':'Play') : (kn?'ನಿಲ್ಲಿಸಿ':'Stop')}
    {state === 'loading' && ' …'}
  </button>;
}
