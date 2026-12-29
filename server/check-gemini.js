'use strict';
require('dotenv').config();
const {gemini} = require('./src/services/advisor');
(async () => {
  for (const q of ['What is crop rotation?', 'ಟೊಮೇಟೊ ಬೆಳೆಗೆ ನೀರು ಯಾವಾಗ ಕೊಡಬೇಕು?']) {
    const start = Date.now();
    const text = await gemini(q);
    console.log(q, Date.now()-start, 'ms', text);
  }
})().catch(e => {
  console.error('Gemini check failed:', /^(NO_KEY|HTTP_\d+|LANGUAGE_OR_EMPTY|INCOMPLETE)$/.test(e.message)
    ? e.message : e.cause?.code || e.name);
  process.exitCode = 1;
});
