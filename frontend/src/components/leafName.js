import care from './leafCare.json';
const crops = {Corn:['Maize','ಮೆಕ್ಕೆಜೋಳ'],Grape:['Grape','ದ್ರಾಕ್ಷಿ'],Potato:['Potato','ಆಲೂಗಡ್ಡೆ'],Tomato:['Tomato','ಟೊಮೇಟೊ']};
export function leafName(label, kn) {
  const index = kn ? 1 : 0;
  return care[label] ? crops[label.split('_')[0]][index] + ' · ' + care[label].name[index] : label;
}

