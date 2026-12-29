// Supplemental official programs. Keep DB entries and retain their IDs when enriching them.
const entries = [
  ['pension', 'PM-KMY · Kisan Maandhan', 'ಪಿಎಂ ಕಿಸಾನ್ ಮಾನ್‌ಧನ್', 'https://pmkisan.gov.in/Documents/PMKMYSalientFeatures.pdf',
    'A contributory pension for small and marginal farmers.', 'ಸಣ್ಣ ಮತ್ತು ಅತಿ ಸಣ್ಣ ರೈತರಿಗೆ ವಂತಿಗೆ ಆಧಾರಿತ ಪಿಂಚಣಿ.',
    'Check entry age, landholding and exclusions with a Common Service Centre.', 'ಸಾಮಾನ್ಯ ಸೇವಾ ಕೇಂದ್ರದಲ್ಲಿ ವಯಸ್ಸು, ಜಮೀನು ಹಾಗೂ ಹೊರತಾಗುವ ಷರತ್ತು ಪರಿಶೀಲಿಸಿ.',
    'Pension support after the qualifying age, subject to contributions.', 'ವಂತಿಗೆ ಷರತ್ತಿನಂತೆ ನಿಗದಿತ ವಯಸ್ಸಿನ ನಂತರ ಪಿಂಚಣಿ.'],
  ['water', 'PM-KUSUM · Solar pumps', 'ಪಿಎಂ ಕುಸುಮ್ · ಸೌರ ಪಂಪು', 'https://pmkusum.mnre.gov.in/',
    'Explore solar irrigation pumps and solarisation of existing pumps.', 'ಸೌರ ಪಂಪ್ ಹಾಗೂ ಹಾಲಿ ಪಂಪ್‌ಗೆ ಸೌರಶಕ್ತಿ ಸೌಲಭ್ಯ.',
    'Check your state agency for open components, pump type and connection rules.', 'ಲಭ್ಯ ಘಟಕ, ಪಂಪಿನ ವಿಧ ಮತ್ತು ಸಂಪರ್ಕದ ಷರತ್ತನ್ನು ರಾಜ್ಯ ಸಂಸ್ಥೆಯಲ್ಲಿ ತಿಳಿಯಿರಿ.',
    'Eligible installations can receive support for solar irrigation.', 'ಅರ್ಹ ಘಟಕಗಳಿಗೆ ಸೌರ ನೀರಾವರಿ ನೆರವು.'],
  ['soil', 'Soil Health Card', 'ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಚೀಟಿ', 'https://soilhealth.dac.gov.in/files/FAQ_Final_English.pdf',
    'Understand nutrient levels before purchasing fertiliser.', 'ಗೊಬ್ಬರ ಕೊಳ್ಳುವ ಮುನ್ನ ಮಣ್ಣಿನ ಪೋಷಕಾಂಶ ತಿಳಿಯಿರಿ.',
    'Ask your agriculture office about plot sampling and the nearest testing lab.', 'ಮಣ್ಣಿನ ಮಾದರಿ ಹಾಗೂ ಹತ್ತಿರದ ಪ್ರಯೋಗಾಲಯದ ಬಗ್ಗೆ ಕೃಷಿ ಕಚೇರಿಯಲ್ಲಿ ಕೇಳಿ.',
    'Soil test results with nutrient recommendations.', 'ಮಣ್ಣಿನ ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶ ಮತ್ತು ಪೋಷಕಾಂಶ ಸಲಹೆ.'],
  ['loan', 'Agriculture Infrastructure Fund (AIF)', 'ಕೃಷಿ ಮೂಲಸೌಕರ್ಯ ನಿಧಿ', 'https://agriinfra.dac.gov.in/',
    'Finance for post-harvest and shared farm infrastructure.', 'ಕೊಯ್ಲಿನ ನಂತರದ ಹಾಗೂ ಸಾಮೂಹಿಕ ಕೃಷಿ ಸೌಲಭ್ಯಗಳಿಗೆ ಹಣಕಾಸು.',
    'Farmers, FPOs and other eligible groups should confirm project and loan eligibility with a lender.', 'ರೈತರು ಮತ್ತು ರೈತ ಉತ್ಪಾದಕರ ಸಂಘಗಳು ಯೋಜನೆ ಹಾಗೂ ಸಾಲದ ಅರ್ಹತೆಯನ್ನು ಬ್ಯಾಂಕಿನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
    'Interest support for qualifying infrastructure loans such as storage projects.', 'ಅರ್ಹ ಸಂಗ್ರಹಣಾ ಸೌಲಭ್ಯಗಳಂತಹ ಯೋಜನೆಗಳ ಸಾಲಕ್ಕೆ ಬಡ್ಡಿ ನೆರವು.'],
  ['market', 'eNAM · National Agriculture Market', 'ಇ-ನಾಮ್ · ರಾಷ್ಟ್ರೀಯ ಕೃಷಿ ಮಾರುಕಟ್ಟೆ', 'https://enam.gov.in/resources/registration-guideline',
    'A trading service for participating agricultural markets.', 'ಭಾಗವಹಿಸುವ ಕೃಷಿ ಮಾರುಕಟ್ಟೆಗಳಲ್ಲಿ ಆನ್‌ಲೈನ್ ವ್ಯಾಪಾರ ಸೇವೆ.',
    'Check registration documents and availability at the nearest participating mandi.', 'ಹತ್ತಿರದ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ನೋಂದಣಿ ದಾಖಲೆ ಹಾಗೂ ಸೇವೆ ಪರಿಶೀಲಿಸಿ.',
    'Registered farmers can access trading and price discovery services.', 'ನೋಂದಾಯಿತ ರೈತರಿಗೆ ವ್ಯಾಪಾರ ಮತ್ತು ಬೆಲೆ ಮಾಹಿತಿ.'],
  ['training', 'Krishi Vigyan Kendra (KVK)', 'ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರ', 'https://kvk.icar.gov.in/',
    'Local farm training and demonstrations through ICAR centres.', 'ಐಸಿಎಆರ್ ಕೇಂದ್ರಗಳ ಮೂಲಕ ಸ್ಥಳೀಯ ಕೃಷಿ ತರಬೇತಿ ಮತ್ತು ಪ್ರಾತ್ಯಕ್ಷಿಕೆ.',
    'Contact the district centre for dates and enrolment.', 'ದಿನಾಂಕ ಹಾಗೂ ನೋಂದಣಿಗಾಗಿ ಜಿಲ್ಲಾ ಕೇಂದ್ರ ಸಂಪರ್ಕಿಸಿ.',
    'Practical guidance from agricultural specialists.', 'ಕೃಷಿ ತಜ್ಞರಿಂದ ಪ್ರಾಯೋಗಿಕ ಮಾರ್ಗದರ್ಶನ.'],
  ['water', 'Krishi Bhagya · Karnataka', 'ಕೃಷಿ ಭಾಗ್ಯ · ಕರ್ನಾಟಕ', 'https://raitamitra.karnataka.gov.in/',
    'Rainwater harvesting and farm pond support in dryland areas.', 'ಒಣಭೂಮಿ ಪ್ರದೇಶದಲ್ಲಿ ಮಳೆ ನೀರು ಸಂಗ್ರಹ ಮತ್ತು ಕೃಷಿ ಹೊಂಡಕ್ಕೆ ನೆರವು.',
    'Check current taluk coverage and land criteria at a Raitha Samparka Kendra.', 'ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರದಲ್ಲಿ ತಾಲ್ಲೂಕಿನ ವ್ಯಾಪ್ತಿ ಮತ್ತು ಜಮೀನಿನ ಷರತ್ತು ಪರಿಶೀಲಿಸಿ.',
    'Eligible works can improve access to stored rainwater.', 'ಅರ್ಹ ಕಾಮಗಾರಿಗಳಿಂದ ಸಂಗ್ರಹಿಸಿದ ಮಳೆ ನೀರಿನ ಬಳಕೆ.','KA'],
  ['service', 'FRUITS · Karnataka farmer registration', 'ಫ್ರೂಟ್ಸ್ · ಕರ್ನಾಟಕ ರೈತ ನೋಂದಣಿ', 'https://fruits.karnataka.gov.in/',
    'Farmer registration and identification service for Karnataka.', 'ಕರ್ನಾಟಕ ರೈತರ ನೋಂದಣಿ ಮತ್ತು ಗುರುತಿನ ಸೇವೆ.',
    'Check identification and land record requirements on the portal.', 'ಗುರುತು ಮತ್ತು ಭೂದಾಖಲೆ ಅಗತ್ಯಗಳನ್ನು ಜಾಲತಾಣದಲ್ಲಿ ಪರಿಶೀಲಿಸಿ.',
    'Use the farmer ID for participating services. Registration does not guarantee a subsidy.', 'ಸಂಬಂಧಿತ ಸೇವೆಗಳಿಗೆ ರೈತ ಗುರುತಿನ ಸಂಖ್ಯೆ ಬಳಸಿ. ನೋಂದಣಿ ಸಹಾಯಧನದ ಖಾತರಿಯಲ್ಲ.','KA'],
];

export const directory = entries.map(([scheme_type,scheme_name,scheme_name_kn,application_url,
  description,description_kn,eligibility,eligibility_kn,benefits,benefits_kn,state]) => ({
  id:application_url,scheme_type,scheme_name,scheme_name_kn,application_url,description,description_kn,
  eligibility,eligibility_kn,benefits,benefits_kn,is_central:state!=='KA',
  ministry:new URL(application_url).hostname,
}));

export function combineSchemes(rows) {
  const existing = rows.map(row => {
    if (row.scheme_name.includes('Kisan Credit Card')) return {...row,
      application_url:'https://rules.myscheme.gov.in/en/check-eligibility/kcc',
      benefits:'Ask your bank for the current limit and interest terms.',benefits_kn:'ಪ್ರಸ್ತುತ ಸಾಲ ಮಿತಿ ಹಾಗೂ ಬಡ್ಡಿಗೆ ಬ್ಯಾಂಕ್ ಸಂಪರ್ಕಿಸಿ.'};
    if (row.scheme_name.includes('Raitha Siri')) return {...row,
      description:'Support for millet cultivation in Karnataka.',description_kn:'ಕರ್ನಾಟಕದಲ್ಲಿ ಸಿರಿಧಾನ್ಯ ಕೃಷಿಗೆ ನೆರವು.',
      eligibility:'Confirm eligible crops and district coverage at your Raitha Samparka Kendra.',eligibility_kn:'ಅರ್ಹ ಬೆಳೆ ಮತ್ತು ಜಿಲ್ಲೆ ಕುರಿತು ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರದಲ್ಲಿ ವಿಚಾರಿಸಿ.',
      benefits:'Check the current millet incentive notice before applying.',benefits_kn:'ಅರ್ಜಿ ಮೊದಲು ಪ್ರಸ್ತುತ ಸಿರಿಧಾನ್ಯ ಪ್ರೋತ್ಸಾಹಧನ ಪ್ರಕಟಣೆ ಪರಿಶೀಲಿಸಿ.'};
    return row;
  });
  return [...existing,...directory.filter(item=>!existing.some(r=>r.scheme_name===item.scheme_name))];
}
