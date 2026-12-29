'use strict';

const express = require('express');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const { authenticate } = require('../middleware/auth');
const {languageOf, gemini, inScope, offTopic} = require('../services/advisor');
const aiProxy = require('../services/aiProxy');
const db = require('../db/knex');
const logger = require('../config/logger');

const router = express.Router();
const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

router.use(authenticate);

// ── POST /api/chat/sessions ──────────────────────────────────

router.post('/sessions', async (req, res, next) => {
  try {
    const language = req.body.language || 'kn';
    const [session] = await db('chat_sessions')
      .insert({ farmer_id: req.farmer.sub, language, title: 'New conversation' })
      .returning('*');
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/chat/sessions ───────────────────────────────────

router.get('/sessions', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
    const offset = (page - 1) * limit;

    const [sessions, [{ count }]] = await Promise.all([
      db('chat_sessions')
        .where({ farmer_id: req.farmer.sub })
        .orderBy('updated_at', 'desc')
        .limit(limit).offset(offset),
      db('chat_sessions').where({ farmer_id: req.farmer.sub }).count('id as count'),
    ]);

    res.json({ sessions, pagination: { page, limit, total: parseInt(count, 10) } });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/chat/sessions/:sessionId/messages ───────────────

router.get('/sessions/:sessionId/messages', async (req, res, next) => {
  try {
    // Verify session belongs to this farmer
    const session = await db('chat_sessions')
      .where({ id: req.params.sessionId, farmer_id: req.farmer.sub })
      .first();
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    const messages = await db('chat_messages')
      .where({ session_id: req.params.sessionId })
      .orderBy('created_at', 'asc');

    res.json({ session, messages });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/chat/sessions/:sessionId/query ─────────────────
//
// Sends a text question to the NLP/RAG pipeline.
// Saves both the user message and assistant response to history.

const queryValidation = [
  body('question').isString().trim().isLength({ min: 1, max: 2000 }),
  body('language').optional().isIn(['kn', 'en']),
];

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
}

async function answerQuestion(req, res) {
  try {
    const session = await db('chat_sessions')
      .where({ id: req.params.sessionId, farmer_id: req.farmer.sub })
      .first();
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    const { question } = req.body;
    const language = languageOf(question);
    const history = (await db('chat_messages').select('role','content','retrieval_meta')
      .where({ session_id: session.id }).orderBy('created_at','desc').limit(8)).reverse();
    const allowed = inScope(question, history);
    const cloud = process.env.CHAT_MODE?.trim().toLowerCase() === 'gemini';
    const stream = cloud && req.body.stream === true;
    const emit = item => res.write(JSON.stringify(item) + '\n');
    if (stream) res.type('application/x-ndjson');
    const start = Date.now();
    let aiResult;
    let engine = allowed ? 'rag' : 'scope';
    if (!allowed) {
      aiResult = {answer: offTopic(language)};
    } else if (cloud) {
      // Pass only accepted turns and leaf summaries. Photo bytes stay in the disease service.
      const context = history.filter((m,i) => {
        const meta = m.role === 'user' ? history[i+1]?.retrieval_meta : m.retrieval_meta;
        return meta?.agriculture || meta?.leaf;
      });
      try {
        aiResult = {answer: await gemini(question, context, text => {
          if (stream) emit({text});
        }), timings: {generation_ms: Date.now() - start}};
        engine = 'gemini';
      } catch (err) {
        if (err.message === 'BLOCKED') {
          engine = 'scope';
          aiResult = {answer: offTopic(language)};
        } else {
          // Discard incomplete streamed text. Only the final answer enters history.
          if (stream && res.headersSent) emit({reset:true});
          logger.warn('Gemini unavailable. Using RAG for this question.');
        }
      }
    }
    if (!aiResult) {
      const leaf = [...history].reverse().find(m=>m.retrieval_meta?.leaf)?.retrieval_meta.leaf;
      const followUp = history.at(-1)?.retrieval_meta?.leaf ||
        /\b(it|this|that|medicine|precautions|treatment|spreading|idakke)\b|ಇದ|ಅದಕ್ಕೆ|ಔಷಧ|ಹೇಗೆ|ಮುನ್ನೆಚ್ಚರಿಕೆ/i.test(question);
      const prompt = followUp && leaf?.status === 'confident'
        ? (leaf.predicted_class.replaceAll('_',' ') + ' ' + question).slice(0,2000) : question;
      aiResult = await aiProxy.chatQuery(prompt, language);
      if (aiResult.refused || (language === 'kn' && !/[ಀ-೿]/.test(aiResult.answer))) {
        aiResult.answer = language === 'kn' ? 'ವಿಶ್ವಾಸಾರ್ಹ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ಬೆಳೆ ಮತ್ತು ಲಕ್ಷಣಗಳನ್ನು ವಿವರಿಸಿ.'
          : 'I could not verify an answer. Please describe the crop and symptoms.';
      }
    }
    const timings = aiResult.timings || {};
    const records = aiResult.retrieved_records || [];
    const metadata = {agriculture:allowed, engine, records_used:records.length,
      record_ids: records.map(r=>r.record_id)};
    await db.transaction(async trx => {
      const now = Date.now();
      await trx('chat_messages').insert([
        {session_id:session.id,role:'user',content:question,transcription_confidence:req.transcript?.confidence ?? null,created_at:new Date(now-1)},
        {session_id:session.id,role:'assistant',content:aiResult.answer,created_at:new Date(now),
          retrieval_meta:metadata, retrieval_records_used:records.length,
          retrieval_latency_ms:timings.retrieval_s == null ? null : timings.retrieval_s*1000,
          generation_latency_ms:timings.generation_ms ?? (timings.generation_s ?? 0)*1000},
      ]);
      await trx('chat_sessions').where({id:session.id}).update({
        ...(session.title === 'New conversation' && {title:question.slice(0,80)}), updated_at:trx.fn.now(),
      });
    });
    const payload = {session_id:session.id, question, answer:aiResult.answer, retrieval_metadata:metadata, timings};
    if (req.transcript) {
      payload.transcribed_text = question;
      payload.transcription_confidence = req.transcript.confidence;
    }
    if (stream) { emit(payload); res.end(); }
    else res.json(payload);
  } catch (err) {
    const code = /^HTTP_\d+$|^NO_KEY$/.test(err.message) ? err.message : 'UNAVAILABLE';
    logger.warn('Chat unavailable', {code});
    const error = languageOf(req.body.question) === 'kn'
      ? 'ಉತ್ತರ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' : 'Answer unavailable. Please retry.';
    if (res.headersSent) return res.end(JSON.stringify({error,code}) + '\n');
    res.status(503).json({error,code});
  }
}

router.post('/sessions/:sessionId/query', queryValidation, validate, answerQuestion);

// ── POST /api/chat/sessions/:sessionId/voice-query ───────────
//
// Audio input → Whisper STT → NLP/RAG → response text (+ optional TTS)

router.post(
  '/sessions/:sessionId/voice-query',
  audioUpload.single('audio'),
  async (req, res, next) => {
    if (!req.file) return res.status(400).json({ error: 'Audio file is required.' });

    try {
      const session = await db('chat_sessions')
        .where({ id: req.params.sessionId, farmer_id: req.farmer.sub })
        .first();
      if (!session) return res.status(404).json({ error: 'Session not found.' });

      req.transcript = await aiProxy.transcribeAudio(req.file.buffer, req.file.originalname);
      const question = req.transcript.text?.trim();
      if (!question || question.length > 2000) return res.status(422).json({error:'Please repeat your question.'});
      req.body = {question};
      return answerQuestion(req, res);
    } catch (err) {
      logger.error('Voice query error', { message: err.message });
      next(err);
    }
  },
);

// ── DELETE /api/chat/sessions/:sessionId ─────────────────────

router.delete('/sessions/:sessionId', async (req, res, next) => {
  try {
    const deleted = await db('chat_sessions')
      .where({ id: req.params.sessionId, farmer_id: req.farmer.sub })
      .delete();
    if (!deleted) return res.status(404).json({ error: 'Session not found.' });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
