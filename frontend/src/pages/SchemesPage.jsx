import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { combineSchemes } from './schemeDirectory';
import { schemesApi } from '../services/api';
import { LoadingSpinner, EmptyState, PageHeader } from '../components/UI/StateComponents';

const categories = {
  subsidy:['Subsidies','ಸಹಾಯಧನ'], insurance:['Insurance','ವಿಮೆ'], loan:['Credit','ಸಾಲ'],
  water:['Irrigation & energy','ನೀರಾವರಿ ಮತ್ತು ಶಕ್ತಿ'], soil:['Soil health','ಮಣ್ಣು'],
  pension:['Pension','ಪಿಂಚಣಿ'], training:['Training','ತರಬೇತಿ'], market:['Markets','ಮಾರುಕಟ್ಟೆ'],
  service:['Farmer ID','ರೈತ ಗುರುತು'], other:['Other','ಇತರೆ'],
};
const category = (type,lang)=>(categories[type] || categories.other)[lang==='kn'?1:0];

function SchemeCard({ scheme, lang, onClick }) {
  const { t } = useTranslation();
  const name = (lang === 'kn' && scheme.scheme_name_kn) ? scheme.scheme_name_kn : scheme.scheme_name;
  const desc = (lang === 'kn' && scheme.description_kn) ? scheme.description_kn : scheme.description;

  return (
    <div className="ks-scheme-card" onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onClick()} aria-label={name}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <span className={`ks-scheme-type type-${scheme.scheme_type || 'other'}`}>
            {category(scheme.scheme_type,lang)}
          </span>
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px', color: 'var(--ks-text)' }}>{name}</h3>
        </div>
        <span style={{ fontSize: 11, background: scheme.is_central ? 'var(--ks-green-100)' : '#e8f0fe', color: scheme.is_central ? 'var(--ks-green-700)' : '#1a5276', padding: '3px 10px', borderRadius: 20, whiteSpace: 'nowrap', fontWeight: 600 }}>
          {scheme.is_central ? t('schemes.central') : t('schemes.state')}
        </span>
      </div>
      {desc && <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--ks-text-2)', lineHeight: 1.5 }}>{desc}</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, color: 'var(--ks-text-3)' }}>{scheme.ministry}</span>
        <span style={{ fontSize: 13, color: 'var(--ks-green-600)', fontWeight: 600 }}>{t('schemes.viewDetails')} →</span>
      </div>
    </div>
  );
}

function SchemeDetail({ scheme, lang, onBack }) {
  const { t } = useTranslation();
  const name = (lang === 'kn' && scheme.scheme_name_kn) ? scheme.scheme_name_kn : scheme.scheme_name;
  const desc = (lang === 'kn' && scheme.description_kn) ? scheme.description_kn : scheme.description;
  const eligibility = (lang === 'kn' && scheme.eligibility_kn) ? scheme.eligibility_kn : scheme.eligibility;
  const benefits = (lang === 'kn' && scheme.benefits_kn) ? scheme.benefits_kn : scheme.benefits;

  return (
    <div className="ks-page">
      <div className="ks-page-header" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button className="btn btn-sm btn-link p-0" onClick={onBack} aria-label={t('schemes.back')}>←</button>
        <h1 style={{ margin: 0, fontSize: 18 }}>{t('schemes.title')}</h1>
      </div>
      <div className="ks-page-content">
        <div className="ks-card mb-3">
          <div style={{ background: 'linear-gradient(135deg,var(--ks-green-700),var(--ks-green-600))', padding: '24px 20px', color: '#fff' }}>
            <span className={`ks-scheme-type type-${scheme.scheme_type}`} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', marginBottom: 12 }}>
              {category(scheme.scheme_type,lang)}
            </span>
            <h2 style={{ margin: '10px 0 0', fontSize: 20, fontWeight: 700 }}>{name}</h2>
          </div>
          <div className="ks-card-body">
            {desc && (
              <div style={{ marginBottom: 20 }}>
                <p className="ks-section-label">{t('schemes.ministry')}</p>
                <p style={{ fontSize: 14, margin: 0 }}>{scheme.ministry}</p>
              </div>
            )}
            {desc && (
              <div style={{ marginBottom: 20 }}>
                <p className="ks-section-label">{lang==='kn'?'ವಿವರ':'Overview'}</p>
                <p style={{ fontSize: 14, margin: 0, lineHeight: 1.6 }}>{desc}</p>
              </div>
            )}
            {eligibility && (
              <div style={{ marginBottom: 20, background: 'var(--ks-green-50)', padding: 16, borderRadius: 10 }}>
                <p className="ks-section-label">✅ {t('schemes.eligibility')}</p>
                <p style={{ fontSize: 14, margin: 0, lineHeight: 1.6 }}>{eligibility}</p>
              </div>
            )}
            {benefits && (
              <div style={{ marginBottom: 20, background: '#fff8e6', padding: 16, borderRadius: 10 }}>
                <p className="ks-section-label">🎁 {t('schemes.benefits')}</p>
                <p style={{ fontSize: 14, margin: 0, lineHeight: 1.6 }}>{benefits}</p>
              </div>
            )}
            <p className="small text-muted">{lang==='kn'?'ಅರ್ಜಿ ದಿನಾಂಕ ಮತ್ತು ಅರ್ಹತೆಯನ್ನು ಅಧಿಕೃತ ತಾಣದಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.':'Confirm eligibility and current application dates with the issuing authority.'}</p>
            {scheme.application_url?.startsWith('https://') && (
              <a
                href={scheme.application_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary w-100"
                style={{ fontSize: 15 }}
              >
                🔗 {t('schemes.officialLink')}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SchemesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('kn') ? 'kn' : 'en';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [centralFilter, setCentralFilter] = useState('');
  const [selected, setSelected] = useState(null);

  const [retry,setRetry] = useState(0);
  const kn = lang === 'kn';
  useEffect(() => {
    let active = true;
    async function load() {
      const items = [];
      try {
        for (let page=1;active;page++) {
          const {data} = await schemesApi.list({page,limit:50});
          items.push(...data.schemes);
          if (page >= (data.pagination?.pages || 1)) break;
        }
        if (active) setRows(items);
      } catch {
        if (active) setError('offline');
      } finally { if (active) setLoading(false); }
    }
    load();
    return () => { active=false; };
  }, [retry]);

  const all = combineSchemes(rows);
  const TYPES = ['',...Object.keys(categories).filter(key=>all.some(r=>r.scheme_type===key))];
  const schemes = all.filter(r =>
    (!typeFilter || typeFilter===r.scheme_type) &&
    (!centralFilter || String(r.is_central)===centralFilter) &&
    [r.scheme_name,r.scheme_name_kn,r.description,r.description_kn,r.benefits,r.benefits_kn,r.ministry,
      category(r.scheme_type,'en'),category(r.scheme_type,'kn')].join(' ').toLowerCase().includes(search.trim().toLowerCase())
  );

  if (selected) return <SchemeDetail scheme={selected} lang={lang} onBack={() => setSelected(null)} />;

  return (
    <div className="ks-page">
      <PageHeader title={t('schemes.title')} subtitle={t('schemes.subtitle')} />
      <div className="ks-page-content">
        {/* Search */}
        <div style={{ marginBottom: 12 }}>
          <input
            className="form-control"
            type="search"
            placeholder={t('schemes.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('schemes.search')}
          />
        </div>

        <div className="d-flex flex-wrap gap-2 mb-3">
          {TYPES.map(type => <button key={type || 'all'} aria-pressed={typeFilter===type}
            className={'ks-filter-tab '+(typeFilter===type?'active':'')} onClick={()=>setTypeFilter(type)}>
            {type ? category(type,lang) : t('schemes.all')}
          </button>)}
        </div>
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <select className="form-select form-select-sm w-auto" aria-label={kn?'ಆಡಳಿತ':'Jurisdiction'}
            value={centralFilter} onChange={e=>setCentralFilter(e.target.value)}>
            <option value="">{kn?'ಕೇಂದ್ರ ಮತ್ತು ರಾಜ್ಯ':'Central and state'}</option>
            <option value="true">{t('schemes.central')}</option>
            <option value="false">{t('schemes.state')}</option>
          </select>
          <small aria-live="polite">{schemes.length} / {all.length}</small>
          {(search || typeFilter || centralFilter) && <button className="btn btn-sm btn-link ms-auto"
            onClick={()=>{setTypeFilter('');setCentralFilter('');setSearch('');}}>{kn?'ತೆರವುಗೊಳಿಸಿ':'Reset filters'}</button>}
        </div>
        {error && <p role="status">{kn?'ಸ್ಥಳೀಯ ಪಟ್ಟಿ ಮಾತ್ರ ಲಭ್ಯ.':'Showing the built-in directory only.'}
          <button className="btn btn-link" onClick={()=>{setError('');setLoading(true);setRetry(n=>n+1);}}>{t('common.retry')}</button></p>}

        {loading ? <LoadingSpinner text={t('schemes.loading')} /> : schemes.length === 0 ? (
          <EmptyState icon="📋" title={t('schemes.noSchemes')} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {schemes.map(s => (
              <SchemeCard key={s.id} scheme={s} lang={lang} onClick={() => setSelected(s)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
