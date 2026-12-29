import care from './leafCare.json';
import {useTranslation} from 'react-i18next';

import { leafName } from './leafName';

export default function LeafGuide({result, language, chat=false}) {
  const {i18n} = useTranslation();
  const kn = (language || i18n.language).startsWith('kn');
  const idx = kn ? 1 : 0;
  const label = result.predicted_class;
  const entry = care[label];
  const overlay = result.gradcam_overlay_b64;
  const certain = entry && result.status === 'confident' && result.confidence >= 0.55;
  const refLink = (url, title) => <a href={url} target="_blank" rel="noopener noreferrer">{title} ↗</a>;
  return <section className="rounded-4 p-3 mb-3" style={{background:'var(--ks-green-50)',lineHeight:1.65,fontSize:14,whiteSpace:'normal'}}>
    {chat && <h3 className="fs-6 fw-bold">{leafName(label,kn)} · {Math.round(result.confidence*100)}%</h3>}
    {chat && overlay && <img src={'data:image/png;base64,'+overlay} alt="Grad-CAM" width="224" className="rounded mb-2 mw-100"/>}
    {overlay && <details className="mb-2" open>
      <summary className="fw-semibold">{kn?'ಮಾದರಿ ಗಮನಿಸಿದ ಭಾಗಗಳು':'What influenced the model?'} · Grad-CAM</summary>
      {kn?'ಕೆಂಪು ಮತ್ತು ಹಳದಿ ಭಾಗಗಳು ಈ ಫಲಿತಾಂಶಕ್ಕೆ ಹೆಚ್ಚು ಪ್ರಭಾವ ಬೀರಿವೆ. ಇವು ಸೋಂಕಿನ ಗಡಿ ಅಥವಾ ರೋಗದ ಪುರಾವೆ ಅಲ್ಲ.':'Red and yellow highlight regions that contributed more to this prediction. They cannot confirm infection or show its exact boundary.'}
    </details>}
    {result.gradcam_error && <p>{kn?'ಶಾಖ ನಕ್ಷೆ ಲಭ್ಯವಿಲ್ಲ.':'Heatmap unavailable.'}</p>}
    {!certain ? <strong>{kn?'ಔಷಧಿ ಬಳಸಬೇಡಿ. ಉತ್ತಮ ಬೆಳಕಿನಲ್ಲಿ ಒಂದೇ ಎಲೆಯ ಸ್ಪಷ್ಟ ಚಿತ್ರ ಕಳುಹಿಸಿ ಅಥವಾ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.':'Hold off on treatment. Retake a clear, well-lit photo of one leaf or ask an agronomist.'}</strong> :
      <>
        <strong>{kn?'ಪರಿಶೀಲಿಸಬೇಕಾದ ಲಕ್ಷಣಗಳು':'What to check'}</strong>
        <p>{entry.sign[idx]}</p>
        <strong>{kn?'ಆರೈಕೆ ಮತ್ತು ತಡೆಗಟ್ಟುವಿಕೆ':'Care and prevention'}</strong>
        <p>{entry.action[idx]}</p>
        {entry.medicine && <div className="p-3 mb-2 bg-white rounded">
          <strong>{kn?'ತಜ್ಞರೊಂದಿಗೆ ಪರಿಶೀಲಿಸಲು ಲೇಬಲ್ ಉದಾಹರಣೆ':'Label example to discuss with an agronomist'}</strong>
          <p className="my-1">{entry.medicine}</p>
          {refLink(entry.label,kn?'ಭಾರತದ ಅಧಿಕೃತ ಲೇಬಲ್':'Indian product label')}
          <p className="mt-2 mb-0">{kn?'ಚಿತ್ರ ಮಾತ್ರ ನೋಡಿ ಸಿಂಪಡಿಸಬೇಡಿ. ಬೆಳೆ, ರೋಗ ಮತ್ತು ಸ್ಥಳೀಯ ಅನುಮತಿ ಖಚಿತಪಡಿಸಿ. ಪ್ರಮಾಣ, ರಕ್ಷಣಾ ಉಡುಪು, ಮರುಪ್ರವೇಶ ಹಾಗೂ ಕೊಯ್ಲಿನ ಮುನ್ನ ಕಾಯುವ ಅವಧಿಗೆ ಪ್ರಸ್ತುತ ಲೇಬಲ್ ಅನುಸರಿಸಿ.':'Do not spray based on a photo. Confirm the crop, diagnosis and current local approval. Follow the current label for dose, protective equipment, re-entry and harvest intervals.'}</p>
        </div>}
        {entry.url && !entry.medicine && <p>{kn?'ಔಷಧಿ ಆಯ್ಕೆಗೂ ಮೊದಲು ಸ್ಥಳೀಯ ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರದಲ್ಲಿ ಖಚಿತಪಡಿಸಿ.':'Confirm with the local Krishi Vigyan Kendra before choosing a treatment.'}</p>}
        {entry.url && refLink(entry.url,kn?'ಲಕ್ಷಣಗಳ ಉಲ್ಲೇಖ':'Symptom reference')}
      </>}
    <small className="d-block mt-2">{kn?'ಮಾದರಿ ಮೆಕ್ಕೆಜೋಳ, ದ್ರಾಕ್ಷಿ, ಆಲೂಗಡ್ಡೆ ಮತ್ತು ಟೊಮೇಟೊ ಎಲೆಗಳಿಗೆ ಮಾತ್ರ. ಅಂಕವು ರೋಗದ ತೀವ್ರತೆಯಲ್ಲ.':'Only for maize, grape, potato and tomato leaves. The score measures model confidence, not severity.'}</small>
  </section>;
}
