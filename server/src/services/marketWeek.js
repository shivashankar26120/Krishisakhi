'use strict';

const fs = require('fs');
const path = require('path');

function reportDay(value) {
  const parts = String(value).split(/[T ]/)[0].split(/[-/]/);
  if (parts.length !== 3) return '';
  if (parts[0].length === 4) parts.reverse();
  return parts.map(part => part.padStart(2, '0')).join('/');
}

// Use Indian calendar days even when the server runs in UTC.
async function marketWeek(state, current, fetchDate, now = Date.now(),
  directory = path.join(__dirname, '../../data/mandi-week')) {
  const dates = Array.from({ length: 7 }, (_, i) =>
    new Date(now + 19800000 - i * 86400000).toISOString().slice(0, 10).split('-').reverse().join('/'));
  const file = path.join(directory, Buffer.from(state.toLowerCase()).toString('hex') + '.json');
  const records = new Map();
  function add(rows) {
    for (const row of rows) {
      const day = reportDay(row.arrival_date);
      if (!dates.includes(day) || row.state?.toLowerCase() !== state.toLowerCase()) continue;
      const key = [day, row.district, row.market, row.commodity, row.variety, row.grade];
      records.set(JSON.stringify(key), { ...row, arrival_date: day });
    }
  }
  try { add(JSON.parse(fs.readFileSync(file, 'utf8'))); } catch { /* First visit */ }
  add(current.rows);
  if (current.source === 'api') {
    const deadline = Date.now() + 6500;
    for (const day of dates.slice(1)) {
      if (Date.now() >= deadline) break;
      if (Array.from(records.values()).some(row => row.arrival_date === day)) continue;
      try {
        const batch = await fetchDate(day, deadline);
        // Some deployments silently ignore unsupported filters.
        if (batch.some(row => reportDay(row.arrival_date) !== day)) break;
        add(batch);
      } catch { break; }
    }
  }
  const rows = [...records.values()].sort((a, b) =>
    dates.indexOf(a.arrival_date) - dates.indexOf(b.arrival_date));
  if (rows.length && current.source === 'api') {
    try {
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(rows));
      fs.renameSync(file + '.tmp', file);
    } catch { console.warn('Mandi weekly cache could not be saved'); }
  }
  return { rows, source: current.source === 'api' ? 'api' : 'cache',
    reportDates: [...new Set(rows.map(row => row.arrival_date))] };
}

module.exports = marketWeek;
