// Civic issue taxonomy: departments, SLAs, multilingual lexicons and reply phrases.

export const DEPARTMENTS = {
  SWM: { code: 'SWM', name: 'Solid Waste Management', hi: 'ठोस अपशिष्ट प्रबंधन' },
  DRN: { code: 'DRN', name: 'Drainage & Sewerage', hi: 'ड्रेनेज एवं सीवरेज' },
  WTR: { code: 'WTR', name: 'Narmada Water Supply', hi: 'नर्मदा जल प्रदाय' },
  PWD: { code: 'PWD', name: 'Roads & Engineering', hi: 'सड़क एवं अभियांत्रिकी' },
  ELE: { code: 'ELE', name: 'Street Lighting (Electrical)', hi: 'विद्युत – स्ट्रीट लाइट' },
  VET: { code: 'VET', name: 'Animal Control', hi: 'पशु नियंत्रण' },
  ENC: { code: 'ENC', name: 'Encroachment Removal Cell', hi: 'अतिक्रमण निरोधक दस्ता' },
  HLT: { code: 'HLT', name: 'Public Health & Vector Control', hi: 'जन स्वास्थ्य' },
};

// lexicon weights: phrase (multi-word) = 2, word = 1. Words of length >= 4 also match as prefixes.
export const CATEGORIES = [
  {
    id: 'garbage', label: 'Garbage & Sanitation', hi: 'कचरा व सफाई', hinglish: 'kachra / safai', dept: 'SWM', slaHours: 12, severity: 38,
    icon: '🗑️', color: '#16a34a', rainSensitive: false,
    lexicon: [
      'garbage', 'trash', 'waste', 'rubbish', 'litter', 'dustbin', 'dump', 'dumping', 'dumped', 'sweeping', 'sweeper', 'safai', 'kachra', 'kachara', 'kachre', 'kooda', 'kuda', 'koda', 'gandagi', 'gandgi',
      'garbage vehicle', 'garbage van', 'garbage truck', 'kachra gaadi', 'kachra gadi', 'door to door', 'not collected', 'not picked', 'burning garbage', 'jhaadu',
      'कचरा', 'कचरे', 'कूड़ा', 'कूड़े', 'कुड़ा', 'गंदगी', 'सफाई', 'डस्टबिन', 'झाड़ू', 'कचरा गाड़ी', 'कचरा वाहन', 'कचरे का ढेर',
    ],
    samples: {
      en: 'Garbage van has not come to our lane for 3 days, the dustbin is overflowing',
      hi: 'हमारी गली में तीन दिन से कचरा गाड़ी नहीं आई, चारों तरफ गंदगी फैली है',
      hinglish: 'gali me 3 din se kachra gaadi nahi aayi, bahut gandagi ho gayi hai',
    },
  },
  {
    id: 'drainage', label: 'Drainage & Sewer', hi: 'नाली व सीवर', hinglish: 'naali / sewer', dept: 'DRN', slaHours: 24, severity: 45,
    icon: '🌊', color: '#0284c7', rainSensitive: true,
    lexicon: [
      'drain', 'drainage', 'sewer', 'sewage', 'sewerage', 'gutter', 'manhole', 'chamber', 'overflow', 'overflowing', 'choked', 'clogged', 'blocked drain', 'waterlogging', 'waterlogged', 'nala', 'nalla', 'naala', 'naali', 'nali', 'gutar',
      'open manhole', 'manhole cover', 'dirty water on road', 'sewage water', 'chamber overflow', 'drain blocked', 'drain choked',
      'नाली', 'नाला', 'नाले', 'सीवर', 'सीवरेज', 'गटर', 'चैंबर', 'चेंबर', 'मैनहोल', 'ओवरफ्लो', 'जलभराव', 'चोक', 'ढक्कन', 'गंदा पानी सड़क',
    ],
    samples: {
      en: 'Sewer chamber is overflowing near the school gate, dirty water all over the road',
      hi: 'स्कूल के सामने चैंबर ओवरफ्लो हो रहा है, सड़क पर गंदा पानी भरा है',
      hinglish: 'school ke saamne chamber overflow ho raha hai, road pe ganda paani bhar gaya',
    },
  },
  {
    id: 'water', label: 'Water Supply', hi: 'जल प्रदाय', hinglish: 'paani supply', dept: 'WTR', slaHours: 24, severity: 45,
    icon: '🚰', color: '#2563eb', rainSensitive: false,
    lexicon: [
      'water supply', 'no water', 'tap', 'pipeline', 'pipe', 'leak', 'leakage', 'leaking', 'burst', 'pressure', 'tanker', 'narmada', 'contaminated', 'drinking water', 'dirty water', 'muddy water', 'smelly water', 'tap water',
      'paani', 'pani', 'nal', 'nalon', 'tanki', 'paani nahi', 'pani nahi', 'ganda paani', 'ganda pani', 'pipeline phooti', 'supply nahi',
      'पानी', 'नल', 'नलों', 'पाइपलाइन', 'पाइप', 'लीकेज', 'टैंकर', 'नर्मदा', 'जल', 'प्रेशर', 'गंदा पानी', 'पानी नहीं', 'पेयजल', 'टंकी',
    ],
    samples: {
      en: 'No water supply in our colony since yesterday morning, Narmada line seems damaged',
      hi: 'कल सुबह से हमारी कॉलोनी में नर्मदा का पानी नहीं आया',
      hinglish: 'kal se nal me paani nahi aa raha, jo aata hai wo bhi ganda hai',
    },
  },
  {
    id: 'roads', label: 'Roads & Potholes', hi: 'सड़क व गड्ढे', hinglish: 'sadak / gaddhe', dept: 'PWD', slaHours: 72, severity: 38,
    icon: '🛣️', color: '#ea580c', rainSensitive: true,
    lexicon: [
      'pothole', 'potholes', 'road', 'roads', 'crater', 'broken road', 'damaged road', 'speed breaker', 'footpath', 'divider', 'asphalt', 'tar', 'dug up', 'digging', 'cave in', 'caved',
      'gaddha', 'gadda', 'gaddhe', 'gadde', 'sadak', 'sadke', 'road tooti', 'road toot', 'khudai', 'khoda',
      'गड्ढा', 'गड्ढे', 'गड्डा', 'गड्डे', 'सड़क', 'सडक', 'रोड', 'खुदाई', 'खोदी', 'स्पीड ब्रेकर', 'फुटपाथ', 'डिवाइडर', 'धंस',
    ],
    samples: {
      en: 'Huge potholes on the main road, two bikers fell yesterday',
      hi: 'मेन रोड पर बड़े-बड़े गड्ढे हो गए हैं, कल दो बाइक वाले गिर गए',
      hinglish: 'main road pe bade gaddhe hai, kal 2 bike wale gir gaye',
    },
  },
  {
    id: 'streetlight', label: 'Streetlights', hi: 'स्ट्रीट लाइट', hinglish: 'street light', dept: 'ELE', slaHours: 48, severity: 32,
    icon: '💡', color: '#ca8a04', rainSensitive: false,
    lexicon: [
      'streetlight', 'streetlights', 'street light', 'street lights', 'lamp', 'lamp post', 'light pole', 'pole', 'bulb', 'dark', 'darkness', 'flickering', 'not working light', 'lights off', 'wire hanging', 'live wire', 'exposed wire',
      'batti', 'andhera', 'andhere', 'light band', 'light kharab', 'khamba', 'khambha', 'light nahi',
      'स्ट्रीट लाइट', 'लाइट', 'बत्ती', 'अंधेरा', 'अंधेरे', 'खंभा', 'खंभे', 'बल्ब', 'तार',
    ],
    samples: {
      en: 'All streetlights on our road are off for a week, women feel unsafe walking at night',
      hi: 'एक हफ्ते से हमारी सड़क की सारी स्ट्रीट लाइट बंद हैं, रात में बहुत अंधेरा रहता है',
      hinglish: 'hafte bhar se street light band hai, raat me pura andhera rehta hai',
    },
  },
  {
    id: 'animals', label: 'Stray Animals', hi: 'आवारा पशु', hinglish: 'awara janwar', dept: 'VET', slaHours: 48, severity: 38,
    icon: '🐕', color: '#9333ea', rainSensitive: false,
    lexicon: [
      'dog', 'dogs', 'stray', 'cattle', 'cow', 'cows', 'bull', 'bulls', 'buffalo', 'monkey', 'monkeys', 'pig', 'pigs', 'dog bite', 'bitten', 'bite', 'carcass', 'dead animal', 'dead dog', 'dead cow',
      'kutte', 'kutta', 'kutton', 'awara', 'aawara', 'gaay', 'gaaye', 'saand', 'sand', 'bandar', 'suar', 'kaat', 'kata', 'mara hua',
      'कुत्ते', 'कुत्ता', 'कुत्तों', 'आवारा', 'गाय', 'गायें', 'सांड', 'सांड़', 'बंदर', 'सूअर', 'मवेशी', 'काटा', 'काट', 'मरा हुआ', 'पशु',
    ],
    samples: {
      en: 'Pack of stray dogs chasing children near the park, one kid was bitten today',
      hi: 'पार्क के पास आवारा कुत्तों का झुंड बच्चों के पीछे भागता है, आज एक बच्चे को काट लिया',
      hinglish: 'park ke paas awara kutte bachon ke peeche bhaagte hai, aaj ek bacche ko kaat liya',
    },
  },
  {
    id: 'encroachment', label: 'Encroachment', hi: 'अतिक्रमण', hinglish: 'atikraman', dept: 'ENC', slaHours: 120, severity: 28,
    icon: '🚧', color: '#64748b', rainSensitive: false,
    lexicon: [
      'encroachment', 'encroached', 'illegal construction', 'illegal', 'hawker', 'hawkers', 'vendor', 'vendors', 'cart', 'carts', 'shed', 'occupied', 'blocking footpath', 'footpath blocked', 'unauthorized',
      'atikraman', 'avaidh', 'awaidh', 'thela', 'thele', 'thelewale', 'kabza', 'kabja', 'dukan bahar',
      'अतिक्रमण', 'अवैध', 'अवैध निर्माण', 'ठेला', 'ठेले', 'कब्जा', 'कब्ज़ा', 'गुमटी', 'हॉकर',
    ],
    samples: {
      en: 'Shops have extended onto the footpath and hawkers block the road every evening',
      hi: 'दुकानदारों ने फुटपाथ पर कब्जा कर लिया है, ठेले वालों से रास्ता बंद रहता है',
      hinglish: 'dukan walo ne footpath pe kabza kar liya hai, thele wale poora road block karte hai',
    },
  },
  {
    id: 'health', label: 'Public Health & Mosquitoes', hi: 'जन स्वास्थ्य', hinglish: 'machhar / bimari', dept: 'HLT', slaHours: 48, severity: 42,
    icon: '🦟', color: '#dc2626', rainSensitive: true,
    lexicon: [
      'mosquito', 'mosquitoes', 'mosquitos', 'dengue', 'malaria', 'chikungunya', 'cholera', 'fogging', 'larvae', 'stagnant water', 'stagnant', 'public toilet', 'toilet', 'urinal', 'foul smell', 'stink', 'disease', 'fever', 'infection', 'sick',
      'machhar', 'macchar', 'machar', 'bimari', 'bimaar', 'bukhar', 'badbu', 'sulabh', 'shauchalay',
      'मच्छर', 'मच्छरों', 'डेंगू', 'मलेरिया', 'फॉगिंग', 'फोगिंग', 'बीमारी', 'बीमार', 'बुखार', 'बदबू', 'शौचालय', 'सुलभ', 'हैजा', 'लार्वा', 'दवा छिड़काव',
    ],
    samples: {
      en: 'Too many mosquitoes and 4 dengue cases in our street, please do fogging',
      hi: 'हमारी गली में मच्छर बहुत हैं और 4 लोगों को डेंगू हो गया है, फॉगिंग कराएं',
      hinglish: 'gali me machhar bahut hai, 4 logon ko dengue ho gaya, fogging karwao',
    },
  },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

// Safety-critical cues → priority boost (and P1 safety tip). Matched on normalised text.
export const HAZARD_CUES = [
  { k: ['open manhole', 'manhole open', 'manhole khula', 'खुला मैनहोल', 'मैनहोल खुला', 'bina dhakkan', 'बिना ढक्कन', 'dhakkan nahi', 'ढक्कन नहीं', 'cover missing', 'without cover', 'broken cover', 'cover broken', 'broken manhole', 'manhole cover broken', 'dhakkan toot', 'dhakkan tuta', 'dhakkan toota', 'dhakkan gayab', 'ढक्कन टूटा', 'ढक्कन टूट', 'ढक्कन गायब'], label: 'Open manhole', w: 30 },
  { k: ['live wire', 'exposed wire', 'naked wire', 'current', 'shock', 'electrocution', 'electrocuted', 'jhatka', 'झटका', 'करंट', 'नंगे तार', 'तार लटक', 'wire hanging', 'taar latak', 'nange taar', 'sparking', 'sparks', 'स्पार्किंग', 'करंट आ'], label: 'Electrocution risk', w: 45 },
  { k: ['bite', 'bitten', 'kaat liya', 'kaata', 'काट लिया', 'काटा', 'attacked', 'attack', 'हमला', 'hamla', 'bit', 'bites', 'काट', 'kaat', 'rabies', 'रेबीज'], label: 'Animal attack', w: 28, cats: ['animals'] },
  { k: ['child', 'children', 'kid', 'kids', 'bacche', 'bachche', 'bachon', 'bacchon', 'baccha', 'bachcha', 'बच्चे', 'बच्चों', 'बच्चा', 'school', 'स्कूल', 'son', 'daughter', 'beta', 'beti', 'बेटा', 'बेटी', 'बेटे', 'childrens', 'school bus', 'स्कूली'], label: 'Children at risk', w: 12 },
  { k: ['accident', 'fell', 'fallen', 'injured', 'injury', 'gir gaye', 'gir gaya', 'gir gayi', 'ghayal', 'दुर्घटना', 'हादसा', 'गिर गए', 'गिर गया', 'गिर गई', 'घायल', 'चोट', 'chot', 'accidents', 'slipped', 'phisal', 'फिसल', 'gir sakta', 'gir sakti', 'गिर सकता', 'गिर सकती', 'girte girte', 'गिरते गिरते', 'टकरा', 'takra', 'सरिये', 'sariya'], label: 'Accident / injury', w: 22 },
  { k: ['contaminated', 'vomiting', 'diarrhea', 'diarrhoea', 'cholera', 'jaundice', 'sick', 'ill', 'ulti', 'dast', 'pilia', 'बीमार', 'उल्टी', 'दस्त', 'पीलिया', 'हैजा', 'dengue', 'डेंगू', 'malaria', 'मलेरिया', 'typhoid', 'टाइफाइड', 'keede', 'कीड़े', 'worms', 'platelets', 'प्लेटलेट्स', 'syringe', 'syringes', 'needles', 'biomedical', 'tez bukhar', 'तेज बुखार', 'patients', 'मरीज', 'mareez'], label: 'Health emergency', w: 28 },
  { k: ['cave in', 'caved', 'collapsed', 'collapse', 'sinkhole', 'dhas gayi', 'dhans', 'धंस', 'ढह', 'गिरने वाला', 'girne wala', 'leaning', 'tilting', 'jhuk gaya', 'jhuka', 'झुक', 'could fall', 'may fall', 'kabhi bhi gir', 'कभी भी गिर', 'fallen'], label: 'Structural collapse', w: 35 },
  { k: ['elderly', 'old people', 'senior citizen', 'buzurg', 'बुजुर्ग', 'women', 'ladies', 'girls', 'mahila', 'महिला', 'महिलाओं', 'unsafe', 'असुरक्षित'], label: 'Vulnerable citizens', w: 10 },
  { k: ['fire', 'aag', 'आग', 'flood', 'baadh', 'बाढ़', 'ghar me paani', 'घर में पानी', 'houses flooded', 'ghuton tak'], label: 'Property / flooding risk', w: 18 },
];

export const URGENCY_CUES = ['urgent', 'urgently', 'immediately', 'asap', 'emergency', 'please help', 'turant', 'jaldi', 'fauran', 'तुरंत', 'जल्दी', 'फौरन', 'आपातकाल', 'again', 'repeatedly', 'phir se', 'fir se', 'baar baar', 'बार बार', 'फिर से', 'no one', 'koi nahi', 'कोई नहीं', 'nobody'];

export const SAFETY_TIPS = {
  'Open manhole': { en: 'Please keep children away and, if safe, mark the spot with a branch or bright cloth.', hi: 'कृपया बच्चों को दूर रखें और सुरक्षित हो तो जगह पर कोई निशान लगा दें।', hinglish: 'Bacchon ko door rakhein aur safe ho to jagah par koi nishan laga dein.' },
  'Electrocution risk': { en: 'Do not touch the pole or wires; keep at least 3 metres away. Electrical crew alerted.', hi: 'खंभे या तार को न छुएं, कम से कम 3 मीटर दूर रहें।', hinglish: 'Pole ya taar ko bilkul na chhuein, 3 meter door rahein.' },
  'Animal attack': { en: 'Wash the bite with soap and running water for 15 min and visit the nearest anti-rabies centre.', hi: 'घाव को 15 मिनट साबुन और बहते पानी से धोएं और नज़दीकी एंटी-रेबीज केंद्र जाएं।', hinglish: 'Ghaav ko 15 min sabun aur bahte paani se dhoyein aur anti-rabies centre jaayein.' },
  'Health emergency': { en: 'Boil drinking water and contact the nearest health centre if anyone feels unwell.', hi: 'पीने का पानी उबालकर पिएं और तबीयत खराब हो तो नज़दीकी स्वास्थ्य केंद्र जाएं।', hinglish: 'Peene ka paani ubaal kar piyein, tabiyat kharab ho to health centre jaayein.' },
  'Structural collapse': { en: 'Please avoid the area; barricading has been requested.', hi: 'कृपया उस जगह से दूर रहें, बैरिकेडिंग का अनुरोध भेजा गया है।', hinglish: 'Us jagah se door rahein, barricading request bhej di gayi hai.' },
};
