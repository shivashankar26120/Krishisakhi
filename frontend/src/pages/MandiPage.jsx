import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { marketApi } from '../services/api';
import { LoadingSpinner, ErrorState, PageHeader } from '../components/UI/StateComponents';

// Use the reporting names from AGMARKNET, including its historical spellings.
const states = [
  'Andaman and Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chattisgarh', 'Dadra and Nagar Haveli', 'Daman and Diu', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Keralam', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'NCT of Delhi',
  'Odisha', 'Pondicherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

let backupRequest;
function readBackup() {
  backupRequest ??= fetch(import.meta.env.BASE_URL + 'mandi-backup.json')
    .then(response => response.json())
    .catch(() => { backupRequest = null; return {}; });
  return backupRequest;
}

function options(rows, field) {
  return [...new Set(rows.map(row => row[field]).filter(Boolean))].sort();
}

function Filter({ label, items, value, onChange, placeholder, disabled }) {
  return (
    <label className="col-12 col-sm-6 col-lg-3">
      <span className="small fw-semibold d-block mb-1">{label}</span>
      <select className="form-select" disabled={disabled} value={value}
        onChange={event => onChange(event.target.value)}>
        {placeholder && <option value="">{placeholder}</option>}
        {items.map(item => <option key={item}>{item}</option>)}
      </select>
    </label>
  );
}

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
function price(value) {
  return value && Number.isFinite(Number(value)) ? '₹' + rupees.format(value) : '—';
}

export default function MandiPage() {
  const { t } = useTranslation();
  const [request, setRequest] = useState({ state: 'Karnataka', refresh: false });
  const [result, setResult] = useState(null);
  const savedOnly = !!request.savedOnly;
  const [district, setDistrict] = useState('');
  const [market, setMarket] = useState('');
  const [crop, setCrop] = useState('');
  const [search, setSearch] = useState('');

  function selectCrop(value) { setCrop(value); setSearch(''); }
  function selectMarket(value) { setMarket(value); selectCrop(''); }
  function selectDistrict(value) { setDistrict(value); selectMarket(''); }
  function load(state, refresh = false) {
    if (!refresh) selectDistrict('');
    setResult(null);
    setRequest({ state, refresh, savedOnly });
  }

  useEffect(() => {
    let active = true;
    const { state, refresh, savedOnly: offline } = request;
    const backup = readBackup().then(data => {
      const records = data[state === 'Kerala' ? 'Keralam' : state] || [];
      const saved = { source: 'backup', records };
      if (active && (offline || records.length)) setResult(current => current || saved);
      return saved;
    });
    if (!offline) {
      marketApi.getPrices({ state, refresh, all: true, week: true }).then(({ data }) => {
        if (!data.available || !Array.isArray(data.records)) throw new Error();
        return data;
      }).catch(() => null).then(async data => {
        const saved = await backup;
        if (!active) return;
        if (data?.records.length && ['api', 'cache'].includes(data.source)) {
          setResult({ ...data, directory: saved.records });
        } else setResult(saved.records.length || data ? saved : { error: true });
      });
    }
    return () => { active = false; };
  }, [request]);

  const rows = result?.records || [];
  const directory = result?.directory || [];
  const districts = options([...rows, ...directory], 'district');
  const selectedDistrict = districts.includes(district) ? district : '';
  const districtRows = selectedDistrict ? rows.filter(r => r.district === selectedDistrict) : rows;
  const savedDistrict = directory.filter(r => r.district === selectedDistrict);
  const markets = options([...districtRows, ...savedDistrict], 'market');
  const selectedMarket = selectedDistrict && markets.includes(market) ? market : '';
  const recentRows = selectedMarket ? districtRows.filter(r => r.market === selectedMarket) : districtRows;
  const historical = !recentRows.length && savedDistrict.length > 0;
  const marketRows = historical
    ? savedDistrict.filter(r => !selectedMarket || r.market === selectedMarket)
    : recentRows;
  const crops = options(marketRows, 'commodity');
  const selectedCrop = crops.includes(crop) ? crop : '';
  const query = search.trim().toLowerCase();
  const filtered = marketRows.filter(r => (!selectedCrop || r.commodity === selectedCrop)
    && r.commodity.toLowerCase().includes(query));
  const refresh = () => load(request.state, true);

  return (
    <div className="ks-page">
      <PageHeader title={t('mandi.title')} subtitle={t('mandi.subtitle')} />
      <div className="ks-page-content">
        <label className="form-check form-switch mb-3">
          <input className="form-check-input" type="checkbox" checked={savedOnly}
            onChange={e => {
              setResult(null);
              setRequest({ state: request.state, refresh: false, savedOnly: e.target.checked });
            }} />
          {t('mandi.backupMode')}
        </label>
        <div className="row g-3 mb-3">
          <Filter label={t('mandi.state')} items={states} value={request.state} onChange={load} />
          <Filter label={t('mandi.district')} items={districts} value={selectedDistrict}
            disabled={!districts.length} onChange={selectDistrict} placeholder={t('mandi.allDistricts')} />
          <Filter label={t('mandi.market')} items={markets} value={selectedMarket}
            disabled={!selectedDistrict} onChange={selectMarket} placeholder={t('mandi.allMarkets')} />
          <Filter label={t('mandi.commodity')} items={crops} value={selectedCrop}
            disabled={!crops.length} onChange={selectCrop} placeholder={t('mandi.allCrops')} />
        </div>
        <div className="d-flex gap-2 mb-3">
          <input className="form-control" type="search" placeholder={t('mandi.search')}
            aria-label={t('mandi.search')} value={search} onChange={e => setSearch(e.target.value)} />
          <button className="btn btn-outline-primary text-nowrap" onClick={refresh} disabled={!result}>
            <RefreshCw size={16} className="me-1" />{t('mandi.refresh')}
          </button>
        </div>
        {!result ? <LoadingSpinner text={t('mandi.loading')} />
          : result.error ? <ErrorState message={t('mandi.unavailable')} onRetry={refresh} />
          : <>
            {!historical && result.reportDates?.length > 0 && <p className="small text-secondary">
              {t('mandi.week')} · {options(recentRows, 'arrival_date').length}/7
            </p>}
            {(historical || result.source !== 'api') && <div className="alert alert-warning" role="status">
              {historical && t('mandi.missingWeek') + ' '}
              {t(historical || result.source === 'backup' ? 'mandi.historical' : 'mandi.saved')}
            </div>}
            <div className="d-flex justify-content-between mb-2 small" aria-live="polite">
              <strong>{t('mandi.rows', { count: filtered.length })}</strong>
              <span>₹ {t('mandi.perQuintal')}</span>
            </div>
            {!filtered.length ? <div className="ks-empty">{t('mandi.noData')}</div> : (
              <div className="table-responsive rounded-3 border">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-success">
                    <tr>{['commodity', 'minPrice', 'modalPrice', 'maxPrice', 'market', 'arrivalDate']
                      .map(key => <th scope="col" key={key}>{t('mandi.' + key)}</th>)}</tr>
                  </thead>
                  <tbody>
                    {filtered.map((row, index) => (
                      <tr key={index}>
                        <th scope="row">{row.commodity}
                          <div className="fw-normal text-secondary">{t('mandi.variety')} · {row.variety || '—'}</div>
                          <div className="fw-normal text-secondary">{t('mandi.grade')} · {row.grade || '—'}</div>
                        </th>
                        <td>{price(row.min_price)}</td>
                        <td className="text-success fw-bold">{price(row.modal_price)}</td>
                        <td>{price(row.max_price)}</td>
                        <td>{row.market}<div className="text-secondary">{row.district}</div></td>
                        <td className="text-nowrap">{row.arrival_date || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-center text-secondary small mt-3">{t('mandi.source')} · AGMARKNET</p>
          </>}
      </div>
    </div>
  );
}
