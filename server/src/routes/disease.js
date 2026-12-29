'use strict';

const express = require('express');
const multer = require('multer');
const { authenticate } = require('../middleware/auth');
const aiProxy = require('../services/aiProxy');
const db = require('../db/knex');
const logger = require('../config/logger');

const router = express.Router();

// Multer — memory storage (buffer forwarded to AI service)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are accepted.'));
    }
  },
});

// All disease routes require authentication
router.use(authenticate);

// ── POST /api/disease/predict ────────────────────────────────
//
// Accepts: multipart/form-data
//   file        : image file
//   with_gradcam: 'true' | 'false' (optional, default false)
//   crop_name   : string (optional, stored in history)
//   notes       : string (optional, stored in history)

router.post('/predict', upload.single('file'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Image file is required.' });
  }

  try {
    const session = req.body.session_id && await db('chat_sessions')
      .where({id:req.body.session_id, farmer_id:req.farmer.sub}).first();
    if (req.body.session_id && !session) return res.status(404).json({error:'Session not found'});
    const withGradcam = req.body.with_gradcam === 'true';
    const cropName = req.body.crop_name || null;
    const notes = req.body.notes || null;

    // Forward to AI service
    const result = await aiProxy.predictDisease(req.file.buffer, req.file.originalname, withGradcam);

    // Persist to disease history
    // Note: FastAPI returns `predicted_class` and `status` ('confident'|'uncertain')
    const saved = await db.transaction(async trx => {
      const [record] = await trx('disease_analyses')
        .insert({
          farmer_id: req.farmer.sub,
          predicted_disease: result.predicted_class,          // AI returns predicted_class
          confidence: result.confidence,
          low_confidence: result.status === 'uncertain',      // AI returns status, not low_confidence
          top5_predictions: JSON.stringify(result.top5 || []),
          gradcam_url: null,  // image storage to be added in later stage
          crop_name: cropName,
          notes,
        })
        .returning('id');

      if (session) {
        const {predicted_class, confidence, status} = result;
        const kn = req.body.language === 'kn';
        const title = kn ? 'ಎಲೆಯ ಚಿತ್ರ' : 'Leaf photo';
        const name = predicted_class.replaceAll('_',' ').replace(/ +/g,' ').trim();
        const summary = status === 'confident'
          ? (kn ? 'ಸಂಭವನೀಯ ಫಲಿತಾಂಶ • ' : 'Possible match • ') + name
          : (kn ? 'ಸ್ಪಷ್ಟವಾದ ಚಿತ್ರ ಕಳುಹಿಸಿ' : 'Uncertain • please send a clearer leaf photo');
        const now = Date.now();
        await trx('chat_messages').insert([
          {session_id:session.id,role:'user',content:title,created_at:new Date(now-1)},
          {session_id:session.id,role:'assistant',content:summary,created_at:new Date(now),
            retrieval_meta:{leaf:{predicted_class, confidence, status, language:kn?'kn':'en'}}},
        ]);
        await trx('chat_sessions').where({id:session.id}).update({
          ...(session.title==='New conversation' && {title:summary}), updated_at:trx.fn.now(),
        });
      }
      return record;
    });
    res.json({
      analysis_id: saved.id,
      ...result,
    });
  } catch (err) {
    logger.error('Disease predict route error', { message: err.message });
    next(err);
  }
});

// ── GET /api/disease/history ─────────────────────────────────

router.get('/history', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
    const offset = (page - 1) * limit;

    const [analyses, [{ count }]] = await Promise.all([
      db('disease_analyses')
        .where({ farmer_id: req.farmer.sub })
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .select('id', 'predicted_disease', 'confidence', 'low_confidence', 'top5_predictions',
                'crop_name', 'notes', 'image_url', 'gradcam_url', 'created_at'),
      db('disease_analyses')
        .where({ farmer_id: req.farmer.sub })
        .count('id as count'),
    ]);

    res.json({
      analyses,
      pagination: {
        page,
        limit,
        total: parseInt(count, 10),
        pages: Math.ceil(count / limit),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/disease/history/:id ─────────────────────────────

router.get('/history/:id', async (req, res, next) => {
  try {
    const analysis = await db('disease_analyses')
      .where({ id: req.params.id, farmer_id: req.farmer.sub })
      .first();

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis not found.' });
    }
    res.json({ analysis });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
