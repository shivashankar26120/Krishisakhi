import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ImagePlus, Mic, Send, X, Trash2, ArrowLeft } from 'lucide-react';
import ReadReply, {stopReply} from '../components/ReadReply';
import LeafGuide from '../components/LeafGuide';
import { chatApi, diseaseApi } from '../services/api';
import { LoadingSpinner, EmptyState } from '../components/UI/StateComponents';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function ChatBubble({ msg, recording }) {
  const leaf = msg.retrieval_meta?.leaf;
  const isUser = msg.role === 'user';
  return (
    <div className={`ks-message ${isUser ? 'user' : 'assistant'}`}>
      <div className="ks-bubble" style={{ whiteSpace: 'pre-wrap' }}>
        {msg.preview && <img src={msg.preview} style={{maxWidth:'100%',maxHeight:200}} alt={msg.content} />}
        {leaf ? <LeafGuide result={leaf} language={leaf.language} chat /> : msg.content}
      </div>
      {msg.dictated && <ReadReply id={msg.id} content={msg.content} disabled={recording}/>}
      {msg.created_at && (
        <div className="ks-message-meta">{formatTime(msg.created_at)}</div>
      )}
    </div>
  );
}

function ThinkingBubble({ text }) {
  return (
    <div className="ks-message assistant">
      <div className="ks-bubble" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-flex', gap: 4 }}>
          {[0, 0.15, 0.3].map((d, i) => (
            <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--ks-green-400)', display: 'inline-block', animation: `blink 1s ${d}s infinite` }} />
          ))}
        </span>
        <span style={{ fontSize: 13, color: 'var(--ks-text-3)' }}>{text}</span>
      </div>
    </div>
  );
}

export default function ChatPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('kn') ? 'kn' : 'en';

  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sending, setSending] = useState(false);
  const [partial, setPartial] = useState('');
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(null);
  const [opening, setOpening] = useState(false);
  const [speech, setSpeech] = useState('kn-IN');
  const speechRef = useRef(null);
  const dictated = useRef(false);
  const upload = useRef(null);
  const camera = useRef(null);
  const kn = lang === 'kn';
  const busy = opening || sending;
  const [view, setView] = useState('sessions'); // 'sessions' | 'chat'

  // Voice
  const [recording, setRecording] = useState(false);
  useEffect(() => () => {
    const rec = speechRef.current;
    if (rec) { rec.onresult = rec.onerror = rec.onend = null; rec.abort(); }
  }, []);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  // Load sessions
  useEffect(() => {
    chatApi.getSessions()
      .then(({ data }) => setSessions(data.sessions || []))
      .catch(() => {})
      .finally(() => setLoadingSessions(false));
  }, []);

  useEffect(() => { if (view === 'chat') scrollToBottom(); }, [messages, view, partial]);

  const openSession = async (session) => {
    dictated.current = false; setOpening(true); setError(''); setPhoto(null); setInput('');
    setActiveSession(session);
    setView('chat');
    setMessages([]);
    try {
      const { data } = await chatApi.getMessages(session.id);
      setMessages(data.messages || []);
    } catch { setError(t('common.serverError')); } finally { setOpening(false); }
  };

  const newSession = async () => {
    try {
      const { data } = await chatApi.createSession(lang);
      setSessions(prev => [data.session, ...prev]);
      openSession(data.session);
    } catch { setError(t('common.serverError')); }
  };

  const deleteSession = async (id) => {
    try {
      await chatApi.deleteSession(id);
      setSessions(prev => prev.filter(s => s.id !== id));
      if (activeSession?.id === id) { setView('sessions'); setActiveSession(null); setMessages([]); }
    } catch { setError(t('common.serverError')); }
  };

  const choose = event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10485760) {
      setError(t('disease.uploadHint')); return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => setPhoto({ file, preview: reader.result });
    reader.readAsDataURL(file);
  };

  const sendText = async () => {
    const q = input.trim();
    if ((!q && !photo) || busy || recording || !activeSession) return;
    stopReply();
    setError(''); setSending(true); setPartial('');
    const id = activeSession.id;
    const title = photo ? (kn ? 'ಎಲೆಯ ಚಿತ್ರ' : 'Leaf photo') : q.slice(0, 80);
    try {
      if (photo) {
        const fd = new FormData();
        fd.append('file', photo.file);
        fd.append('with_gradcam', 'true');
        fd.append('session_id', id);
        fd.append('language', q ? (/[ಀ-೿]/.test(q) ? 'kn' : 'en') : lang);
        const { data } = await diseaseApi.predict(fd);
        const leaf = {...data, language:fd.get('language')};
        setMessages(prev => [...prev,
          {id:data.analysis_id + '-image',role:'user',content:title,preview:photo.preview},
          {id:data.analysis_id,role:'assistant',retrieval_meta:{leaf}}]);
        setPhoto(null);
      }
      if (q) {
        const stamp = Date.now();
        setMessages(prev => [...prev, {id:stamp, role:'user',content:q}]);
        try {
          const { data } = await chatApi.sendQuery(id, q, setPartial);
          const reply = {id:stamp+1,role:'assistant',content:data.answer,dictated:dictated.current};
          setMessages(prev => [...prev, reply]);
        } catch (err) {
          setMessages(prev => prev.filter(m => m.id !== stamp));
          throw err;
        }
      }
      dictated.current = false;
      setInput('');
      const updated = {...activeSession, title:activeSession.title === 'New conversation' ? title : activeSession.title};
      setActiveSession(updated);
      setSessions(prev => [updated,...prev.filter(s=>s.id!==id)]);
    } catch (err) {
      setError(err.response?.data?.error || (kn ? 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. ಚಿತ್ರ ಅಥವಾ ಪ್ರಶ್ನೆ ಪರಿಶೀಲಿಸಿ.' : 'Could not finish. Check the image or retry your question.'));
    } finally {
      setSending(false); setPartial('');
    }
  };

  const startRecording = () => {
    stopReply();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return setError(t('chat.voiceUnavailable'));
    setError('');
    const rec = new Recognition();
    speechRef.current = rec;
    rec.lang = speech;
    rec.interimResults = true;
    rec.continuous = false;
    const prefix = input.trim();
    rec.onresult = event => {
      const words = Array.from(event.results, result => result[0].transcript).join(' ');
      dictated.current = Boolean(words.trim());
      setInput([prefix,words].filter(Boolean).join(' ').slice(0,2000));
    };
    rec.onerror = event => setError(t('chat.voiceUnavailable') + ' (' + event.error + ')');
    rec.onend = () => { speechRef.current = null; setRecording(false); };
    try { setRecording(true); rec.start(); }
    catch { speechRef.current=null; setRecording(false); setError(t('chat.voiceUnavailable')); }
  };

  // Sessions list view
  if (view === 'sessions') {
    return (
      <div className="ks-page">
        <div className="ks-page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ margin: 0 }}>{t('chat.title')}</h1>
            <p style={{ margin: 0 }}>{t('chat.subtitle')}</p>
          </div>
          <button className="btn btn-primary" style={{ padding: '10px 16px', fontSize: 14 }} disabled={busy || recording} onClick={newSession}>
            + {t('chat.newChat')}
          </button>
        </div>
        <div className="ks-page-content">
          {error && <p role="alert">{error}</p>}
          {loadingSessions ? <LoadingSpinner /> : sessions.length === 0 ? (
            <EmptyState icon="💬" title={t('chat.noSessions')} desc={t('chat.startChat')}
              action={<button className="btn btn-primary mt-3" disabled={busy || recording} onClick={newSession}>+ {t('chat.newChat')}</button>} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {sessions.map(s => (
                <div key={s.id} className="ks-history-item" style={{ background: 'white' }}>
                  <button style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => openSession(s)}>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{s.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--ks-text-3)', marginTop: 2 }}>{new Date(s.updated_at || s.created_at).toLocaleDateString()}</div>
                  </button>
                  <button
                    style={{ background: 'none', border: 'none', color: 'var(--ks-text-3)', cursor: 'pointer', padding: '4px 8px', borderRadius: 6 }}
                    onClick={() => { if (window.confirm(t('chat.confirmDelete'))) deleteSession(s.id); }}
                    aria-label={t('chat.deleteSession')}
                  ><Trash2 size={16}/></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Chat view
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px - 72px)' }}>
      {/* Chat header */}
      <div style={{ background: 'var(--ks-surface)', borderBottom: '1px solid var(--ks-border)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, padding: 0 }} disabled={busy || recording} aria-label={t('common.back')} onClick={() => setView('sessions')}><ArrowLeft/></button>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{activeSession?.title}</div>
          <div style={{ fontSize: 11, color: 'var(--ks-green-600)' }}>🤖 {t('chat.assistant')}</div>
        </div>
        <button className="btn btn-sm btn-outline-primary" style={{ fontSize: 12 }} disabled={busy || recording} onClick={newSession}>+ {t('chat.newChat')}</button>
      </div>

      {/* Messages */}
      <div className="ks-chat-messages" style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--ks-text-3)', fontSize: 14 }}>
            💬 {t('chat.subtitle')}
          </div>
        )}
        {messages.map(m => <ChatBubble key={m.id} msg={m} recording={recording} />)}
        {partial ? <ChatBubble msg={{role:'assistant',content:partial}}/> :
          busy && <ThinkingBubble text={t(photo ? 'disease.analyzing' : 'chat.thinking')} />}
        <div ref={messagesEndRef} />
      </div>

      <div style={{background:'white',padding:'8px 14px 0',borderTop:'1px solid var(--ks-border)'}}>
        {error && <small role="alert" className="text-danger d-block">{error}</small>}
        {photo && <div className="d-flex align-items-center gap-2 mb-2">
          <img src={photo.preview} alt={t('disease.uploadBtn')} width={64} height={64} style={{objectFit:'cover',borderRadius:10}}/>
          <small>{kn ? 'ಎಲೆಯನ್ನು ವಿಶ್ಲೇಷಿಸಿ' : 'Analyze leaf'}</small>
          <button className="btn ms-auto" disabled={busy} aria-label={t('common.cancel')} onClick={()=>setPhoto(null)}><X/></button>
        </div>}
        <div className="d-flex gap-2 align-items-center">
          <input hidden type="file" ref={upload} accept="image/jpeg,image/png,image/webp" onChange={choose}/>
          <input hidden type="file" ref={camera} accept="image/*" capture="environment" onChange={choose}/>
          <button className="btn p-1" disabled={busy} title={t('disease.uploadBtn')} onClick={()=>upload.current.click()}><ImagePlus size={21}/></button>
          <button className="btn p-1" disabled={busy} title={t('disease.cameraBtn')} onClick={()=>camera.current.click()}><Camera size={21}/></button>
          <label className="ms-auto" style={{fontSize:12}}>{kn ? 'ಮೈಕ್' : 'Mic'} <select disabled={busy || recording} value={speech} onChange={e=>setSpeech(e.target.value)}>
            <option value="kn-IN">ಕನ್ನಡ</option><option value="en-IN">English</option>
          </select></label>
          <button className={recording ? 'btn btn-danger btn-sm':'btn btn-outline-success btn-sm'} disabled={busy}
            aria-label={t(recording?'chat.stopRecording':'chat.voiceInput')}
            onClick={()=>recording ? speechRef.current?.stop() : startRecording()}>
            {recording ? '■ ' + t('chat.stopRecording') : <Mic size={19}/>}
          </button>
        </div>
      </div>
      <div className="ks-chat-input-area" style={{borderTop:0}}>
        <textarea className="form-control" rows={2} maxLength={2000} disabled={busy} readOnly={recording}
          placeholder={t(recording?'chat.recording':'chat.placeholder')} value={input}
          onChange={e=>{if (!e.target.value) dictated.current=false; setInput(e.target.value);}}
          onKeyDown={e=>{if(e.key==='Enter' && !e.shiftKey && !e.nativeEvent.isComposing){e.preventDefault();sendText();}}}/>
        <button className="btn btn-primary" disabled={busy || recording || (!input.trim() && !photo)} onClick={sendText} aria-label={t('chat.send')}><Send size={19}/></button>
      </div>
    </div>
  );
}
