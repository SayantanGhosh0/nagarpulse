// Indore geography used by the Geo agent. Coordinates are approximate (demo grade).
// Zones are illustrative service zones; production would map to IMC's 19 zones / 85 wards.

export const CITY = { name: 'Indore', center: [22.7196, 75.8577] };

export const ZONES = {
  C: { id: 'C', name: 'Central', office: 'Zonal Office – Rajwada' },
  N: { id: 'N', name: 'North', office: 'Zonal Office – Vijay Nagar' },
  M: { id: 'M', name: 'Mid-East', office: 'Zonal Office – Palasia' },
  S: { id: 'S', name: 'South', office: 'Zonal Office – Bhanwarkuan' },
  W: { id: 'W', name: 'West', office: 'Zonal Office – Annapurna' },
  E: { id: 'E', name: 'East', office: 'Zonal Office – Khajrana' },
  NW: { id: 'NW', name: 'North-West', office: 'Zonal Office – Banganga' },
};

// id, name, Hindi name, extra aliases (roman), lat, lng, zone, ward (illustrative)
const RAW = [
  ['rajwada', 'Rajwada', 'राजवाड़ा', ['rajbada', 'rajwara', 'राजबाड़ा'], 22.7187, 75.8553, 'C', 1],
  ['sarafa', 'Sarafa', 'सराफा', ['sarafa bazaar', 'sarafa bazar', 'sraafa', 'सराफा बाजार'], 22.7178, 75.8571, 'C', 2],
  ['malharganj', 'Malharganj', 'मल्हारगंज', ['malhar ganj'], 22.7236, 75.8430, 'C', 3],
  ['chhawni', 'Chhawni', 'छावनी', ['chawni', 'chhaoni'], 22.7120, 75.8730, 'C', 4],
  ['mhow-naka', 'Mhow Naka', 'महू नाका', ['mhownaka', 'mhow naka square'], 22.7060, 75.8460, 'C', 5],
  ['vijay-nagar', 'Vijay Nagar', 'विजय नगर', ['vijaynagar', 'vijay ngr', 'विजयनगर'], 22.7533, 75.8937, 'N', 6],
  ['scheme-54', 'Scheme 54', 'स्कीम 54', ['scheme no 54', 'scheme no. 54', 'sch 54', 'स्कीम नंबर 54'], 22.7575, 75.8995, 'N', 7],
  ['scheme-78', 'Scheme 78', 'स्कीम 78', ['scheme no 78', 'scheme no. 78', 'sch 78', 'स्कीम नंबर 78'], 22.7622, 75.8885, 'N', 8],
  ['nipania', 'Nipania', 'निपानिया', ['nipaniya'], 22.7690, 75.9180, 'N', 9],
  ['lasudia', 'Lasudia', 'लसूड़िया', ['lasudia mori', 'lasoodiya', 'lasudiya', 'लसूडिया'], 22.7770, 75.9050, 'N', 10],
  ['sukhliya', 'Sukhliya', 'सुखलिया', ['sukhlia'], 22.7570, 75.8760, 'N', 11],
  ['palasia', 'Palasia', 'पलासिया', ['old palasia', 'new palasia', 'palasiya'], 22.7240, 75.8850, 'M', 12],
  ['geeta-bhawan', 'Geeta Bhawan', 'गीता भवन', ['geeta bhavan', 'gita bhawan', 'geetabhawan'], 22.7170, 75.8860, 'M', 13],
  ['lig-colony', 'LIG Colony', 'एलआईजी कॉलोनी', ['lig', 'lig square', 'एलआईजी'], 22.7320, 75.8840, 'M', 14],
  ['navlakha', 'Navlakha', 'नवलखा', ['naulakha'], 22.7030, 75.8780, 'M', 15],
  ['sapna-sangeeta', 'Sapna Sangeeta', 'सपना संगीता', ['sapna sangeeta road', 'sapna sangita'], 22.7040, 75.8640, 'S', 16],
  ['bhawarkua', 'Bhanwarkuan', 'भंवरकुआं', ['bhawarkua', 'bhanwarkua', 'bhawarkuan', 'bhanwar kuan', 'भंवरकुआ', 'भंवरकुंआ'], 22.6930, 75.8670, 'S', 17],
  ['rajendra-nagar', 'Rajendra Nagar', 'राजेंद्र नगर', ['rajendranagar', 'राजेन्द्र नगर'], 22.6790, 75.8390, 'S', 18],
  ['rau', 'Rau', 'राऊ', ['राउ'], 22.6380, 75.8120, 'S', 19],
  ['silicon-city', 'Silicon City', 'सिलिकॉन सिटी', ['silicon city colony', 'सिलिकान सिटी'], 22.6600, 75.8270, 'S', 20],
  ['annapurna', 'Annapurna', 'अन्नपूर्णा', ['annapurna road', 'annpurna'], 22.6960, 75.8410, 'W', 21],
  ['sudama-nagar', 'Sudama Nagar', 'सुदामा नगर', ['sudamanagar'], 22.6990, 75.8310, 'W', 22],
  ['airport-road', 'Airport Road', 'एयरपोर्ट रोड', ['bijasan', 'airport rd', 'बिजासन'], 22.7230, 75.8150, 'W', 23],
  ['gandhi-nagar', 'Gandhi Nagar', 'गांधी नगर', ['gandhinagar', 'गाँधी नगर'], 22.7390, 75.7960, 'W', 24],
  ['chandan-nagar', 'Chandan Nagar', 'चंदन नगर', ['chandannagar'], 22.7290, 75.8200, 'W', 25],
  ['khajrana', 'Khajrana', 'खजराना', ['khajrana square', 'khajarana'], 22.7330, 75.9040, 'E', 26],
  ['bengali-square', 'Bengali Square', 'बंगाली चौराहा', ['bengali chouraha', 'bengali chauraha', 'bengali sq', 'बंगाली स्क्वेयर'], 22.7190, 75.9060, 'E', 27],
  ['tilak-nagar', 'Tilak Nagar', 'तिलक नगर', ['tilaknagar'], 22.7190, 75.8960, 'E', 28],
  ['pipliyahana', 'Pipliyahana', 'पिपलियाहाना', ['pipliya hana', 'pipliyahana square'], 22.7040, 75.9060, 'E', 29],
  ['kanadia', 'Kanadia', 'कनाड़िया', ['kanadia road', 'kanadiya', 'कनाडिया'], 22.7160, 75.9230, 'E', 30],
  ['bicholi', 'Bicholi Mardana', 'बिचौली मर्दाना', ['bicholi', 'bicholi mardana', 'बिचौली'], 22.6980, 75.9230, 'E', 31],
  ['musakhedi', 'Musakhedi', 'मूसाखेड़ी', ['musakhedi square', 'moosakhedi', 'मूसाखेडी'], 22.6930, 75.8890, 'E', 32],
  ['banganga', 'Banganga', 'बाणगंगा', ['baanganga', 'बाणगंगा', 'बानगंगा'], 22.7480, 75.8450, 'NW', 33],
  ['pardesipura', 'Pardesipura', 'परदेशीपुरा', ['pardeshipura', 'परदेसीपुरा'], 22.7360, 75.8700, 'NW', 34],
  ['sanwer-road', 'Sanwer Road', 'सांवेर रोड', ['sanwer rd', 'sanwer road industrial area', 'सांवेर'], 22.7640, 75.8550, 'NW', 35],
  ['super-corridor', 'Super Corridor', 'सुपर कॉरिडोर', ['supercorridor', 'super coridor', 'सुपर कोरिडोर'], 22.7780, 75.8330, 'NW', 36],
];

export const LOCALITIES = RAW.map(([id, name, hi, aliases, lat, lng, zone, ward]) => ({
  id, name, hi, aliases, lat, lng, zone, ward,
}));

export const LOCALITY_BY_ID = Object.fromEntries(LOCALITIES.map((l) => [l.id, l]));

// Vulnerable / high-footfall points of interest used by the Priority agent.
export const POIS = [
  { name: 'MY Hospital', kind: 'hospital', lat: 22.7135, lng: 75.8805, aliases: ['my hospital', 'm y hospital', 'एमवाय अस्पताल', 'एमवाय हॉस्पिटल'] },
  { name: 'Choithram Hospital', kind: 'hospital', lat: 22.6935, lng: 75.8455, aliases: ['choithram', 'चोइथराम'] },
  { name: 'Bombay Hospital', kind: 'hospital', lat: 22.7535, lng: 75.9035, aliases: ['bombay hospital', 'बॉम्बे हॉस्पिटल'] },
  { name: 'CHL Hospital', kind: 'hospital', lat: 22.7310, lng: 75.8870, aliases: ['chl hospital', 'chl'] },
  { name: 'Holkar Science College', kind: 'school', lat: 22.6990, lng: 75.8700, aliases: ['holkar college', 'holkar science college', 'होलकर कॉलेज'] },
  { name: 'DAVV Takshashila Campus', kind: 'school', lat: 22.6880, lng: 75.8730, aliases: ['davv', 'takshashila', 'देवी अहिल्या विश्वविद्यालय'] },
  { name: 'Daly College', kind: 'school', lat: 22.7050, lng: 75.8740, aliases: ['daly college', 'डेली कॉलेज'] },
  { name: 'Govt. School Khajrana', kind: 'school', lat: 22.7345, lng: 75.9015, aliases: [] },
  { name: 'Govt. School Banganga', kind: 'school', lat: 22.7470, lng: 75.8470, aliases: [] },
  { name: 'Govt. School Musakhedi', kind: 'school', lat: 22.6920, lng: 75.8905, aliases: [] },
  { name: 'Khajrana Ganesh Temple', kind: 'crowd', lat: 22.7300, lng: 75.9000, aliases: ['khajrana ganesh', 'khajrana mandir', 'खजराना गणेश', 'खजराना मंदिर'] },
  { name: 'Annapurna Temple', kind: 'crowd', lat: 22.6955, lng: 75.8425, aliases: ['annapurna mandir', 'annapurna temple', 'अन्नपूर्णा मंदिर'] },
  { name: 'Indore Junction', kind: 'crowd', lat: 22.7170, lng: 75.8680, aliases: ['railway station', 'indore junction', 'रेलवे स्टेशन'] },
  { name: 'Sarwate Bus Stand', kind: 'crowd', lat: 22.7150, lng: 75.8700, aliases: ['sarwate', 'sarvate', 'सरवटे'] },
  { name: '56 Dukan', kind: 'crowd', lat: 22.7243, lng: 75.8836, aliases: ['56 dukan', 'chappan dukan', 'chhappan dukan', '56 दुकान', 'छप्पन दुकान'] },
  { name: 'Sarafa Night Market', kind: 'crowd', lat: 22.7181, lng: 75.8566, aliases: ['sarafa chaupati', 'सराफा चौपाटी'] },
  { name: 'Treasure Island Mall', kind: 'crowd', lat: 22.7230, lng: 75.8800, aliases: ['treasure island', 'ti mall'] },
  { name: 'Devi Ahilya Bai Holkar Airport', kind: 'crowd', lat: 22.7218, lng: 75.8011, aliases: ['airport', 'एयरपोर्ट'] },
];
