'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const axios = require('axios');
const marketWeek = require('../services/marketWeek');
const router = express.Router();
const endpoint = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';
const csv = path.join(__dirname, '../../data/mandi_fallback.csv');
const fields = ['state', 'district', 'market', 'commodity'];
const cache = new Map();
const pending = new Map();
let backup;

function normalize(row) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.trim().toLowerCase().replace(/_x0020_|\s+/g, '_'), String(value ?? '').trim(),
  ]));
}

function savedRows() {
  if (backup) return backup;
  // The government CSV can contain quoted commas, double quotes and line breaks.
  const raw = fs.readFileSync(csv, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let headers;
  let cells = [];
  for (const match of raw.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    if (!match[0]) break;
    cells.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    if (match[3] === ',') continue;
    if (!headers) headers = cells;
    else if (cells.length === headers.length) {
      rows.push(normalize(Object.fromEntries(headers.map((key, i) => [key, cells[i]]))));
    }
    cells = [];
  }
  backup = rows;
  return rows;
}

function matches(row, filters) {
  return Object.entries(filters).every(([key, value]) =>
    row[key]?.toLowerCase() === value.toLowerCase());
}

async function fetchRows(filters, day, deadline = Date.now() + 20000) {
  const params = { 'api-key': process.env.MANDI_API_KEY, format: 'json', limit: 1000 };
  if (day) params['filters[arrival_date]'] = day;
  for (const [key, value] of Object.entries(filters)) {
    params['filters[' + (key === 'state' ? 'state.keyword' : key) + ']'] = value;
  }
  const rows = [];
  for (let page = 0; page < 50 && Date.now() < deadline; page++) {
    const { data } = await axios.get(endpoint, {
      params: { ...params, offset: rows.length }, maxRedirects: 0,
      timeout: Math.max(1, Math.min(12000, deadline - Date.now())),
    });
    if (!Array.isArray(data?.records) || !Number.isSafeInteger(Number(data.total)) ||
        (data.offset != null && Number(data.offset) !== rows.length)) {
      throw new Error('Invalid market response');
    }
    const batch = data.records.map(normalize);
    if (batch.some(row => !row.commodity || !matches(row, filters))) {
      throw new Error('Unexpected market records');
    }
    rows.push(...batch);
    if (rows.length >= Number(data.total)) return rows;
    if (!batch.length) break;
  }
  throw new Error('Incomplete market response');
}

async function load(filters, refresh) {
  const key = JSON.stringify(filters);
  const cached = cache.get(key);
  if (!refresh && cached && Date.now() - cached.time < 300000) return cached;
  if (process.env.MANDI_API_KEY) {
    try {
      if (!pending.has(key)) {
        pending.set(key, fetchRows(filters).then(rows => {
          const result = { rows, source: 'api', time: Date.now() };
          if (cache.size >= 40) cache.delete(cache.keys().next().value);
          cache.set(key, result);
          return result;
        }).finally(() => pending.delete(key)));
      }
      return await pending.get(key);
    } catch (err) {
      // Never log request URLs or Axios configuration containing the API key.
      console.warn('Mandi request failed:', err.response?.status || err.code || 'invalid response');
      if (cached) return { ...cached, source: 'cache' };
    }
  }
  return { rows: savedRows().filter(row => matches(row, filters)), source: 'csv' };
}

router.get(['/prices', '/commodities'], async (req, res) => {
  const filters = {};
  for (const field of fields) {
    const value = req.query[field];
    if (value == null || value === '') continue;
    if (typeof value !== 'string' || value.length > 150) return res.sendStatus(400);
    if (value.trim()) filters[field] = value.trim();
  }
  try {
    const refresh = req.query.refresh === 'true';
    const weekly = req.query.week === 'true' && filters.state && Object.keys(filters).length === 1;
    let result;
    if (weekly) {
      const key = 'week:' + filters.state;
      const recent = cache.get(key);
      if (!refresh && recent && Date.now() - recent.time < 300000) result = recent;
      else {
        if (!pending.has(key)) {
          pending.set(key, load(filters, refresh)
            .then(current => marketWeek(filters.state, current,
              (day, deadline) => fetchRows(filters, day, deadline)))
            .then(week => {
              if (cache.size >= 40) cache.delete(cache.keys().next().value);
              cache.set(key, { ...week, time: Date.now() });
              return week;
            }).finally(() => pending.delete(key)));
        }
        result = await pending.get(key);
      }
    } else result = await load(filters, refresh);
    const { rows, source, reportDates } = result;
    const info = { status: 'ok', available: true, source, reportDates };
    if (req.path === '/commodities') {
      return res.json({ ...info, commodities: [...new Set(rows.map(r => r.commodity))].sort() });
    }
    // The Mandi screen loads one complete state so subsequent selections are instant.
    const all = filters.state && req.query.all === 'true';
    const offset = all ? 0 : Math.max(0, parseInt(req.query.offset, 10) || 0);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20));
    const records = all ? rows : rows.slice(offset, offset + limit);
    return res.json({ ...info, total: rows.length, offset, count: records.length, records });
  } catch {
    return res.status(503).json({ status: 'unavailable', available: false, records: [] });
  }
});

module.exports = router;
