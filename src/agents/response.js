// Response Agent: replies to the citizen in their own language (English / Hindi / Hinglish).
import { CATEGORY_BY_ID, SAFETY_TIPS } from '../data/taxonomy.js';

function fmtTime(ts, lang) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now.getTime() + 864e5).toDateString() === d.toDateString();
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (lang === 'hi') return `${sameDay ? 'आज' : tomorrow ? 'कल' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} ${t}`;
  if (lang === 'hinglish') return `${sameDay ? 'aaj' : tomorrow ? 'kal' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} ${t}`;
  return `${sameDay ? 'today' : tomorrow ? 'tomorrow' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${t}`;
}

export function responseAgent({ lang, incident, merged, geo, hazards }) {
  const cat = CATEGORY_BY_ID[incident.category];
  const loc = geo.locality;
  const eta = fmtTime(incident.slaDue, lang);
  const tip = hazards.map((h) => SAFETY_TIPS[h.label]).find(Boolean);
  const n = incident.reportCount;
  const unclear = incident.needsReview && (incident.confidence || 0) < 0.3;
  let text;
  if (lang === 'hi') {
    text = `धन्यवाद! ${loc ? loc.hi + ' में ' : ''}${cat.hi} की आपकी शिकायत ${incident.id} दर्ज हो गई है। प्राथमिकता: ${incident.priority.level}। ${incident.dept.hi} की टीम ${incident.crew} को भेजा गया है, अनुमानित समाधान: ${eta}।`;
    if (merged) text += ` यह समस्या ${n - 1} अन्य नागरिक भी बता चुके हैं, आपकी रिपोर्ट जोड़ दी गई है ताकि काम जल्दी हो।`;
    if (geo.needsLocation) text += ' कृपया सटीक स्थान के लिए लोकेशन पिन भेजें।';
    if (unclear) text += ' कृपया समस्या थोड़ा और बताएं (जैसे कचरा, नाली, पानी, सड़क, लाइट), एक अधिकारी इसे जांच रहे हैं।';
    if (tip) text += ` ⚠️ ${tip.hi}`;
  } else if (lang === 'hinglish') {
    text = `Dhanyavaad! ${loc ? loc.name + ' me ' : ''}${cat.hinglish} ki aapki shikayat ${incident.id} darj ho gayi hai. Priority: ${incident.priority.level}. ${incident.dept.name} team ${incident.crew} ko assign kar diya hai, ${eta} tak solve hone ki ummeed hai.`;
    if (merged) text += ` Ye problem ${n - 1} aur logon ne bhi report ki hai, aapki report jod di gayi hai taaki kaam jaldi ho.`;
    if (geo.needsLocation) text += ' Kripya sahi jagah ke liye location pin bhejein.';
    if (unclear) text += ' Kripya problem thoda detail me batayein (kachra, naali, paani, sadak, light), ek officer ise check kar raha hai.';
    if (tip) text += ` ⚠️ ${tip.hinglish}`;
  } else {
    text = `Thank you! Your ${cat.label.toLowerCase()} complaint${loc ? ' in ' + loc.name : ''} is registered as ${incident.id}. Priority ${incident.priority.level} (${incident.priority.label}). ${incident.dept.name} crew ${incident.crew} has been assigned; expected resolution by ${eta}.`;
    if (merged) text += ` ${n - 1} other citizen${n - 1 > 1 ? 's have' : ' has'} reported this already, so we linked your report to speed things up.`;
    if (geo.needsLocation) text += ' Please share a location pin so the crew can find the exact spot.';
    if (unclear) text += ' Could you describe the problem in a few words (garbage, drain, water, road, light…)? An officer is reviewing it.';
    if (tip) text += ` ⚠️ ${tip.en}`;
  }
  return { lang, text, channel: 'in-app + WhatsApp/SMS' };
}
