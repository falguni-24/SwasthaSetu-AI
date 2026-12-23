import type { LanguageCode, UserRole } from '../types';

const PERSON_MAP: Record<string, { hi: string; mr: string }> = {
  'Dr. Anjali Deshmukh': { hi: 'डॉ. अंजलि देशमुख', mr: 'डॉ. अंजली देशमुख' },
  'Dr. R. Kulkarni': { hi: 'डॉ. आर. कुलकर्णी', mr: 'डॉ. आर. कुलकर्णी' },
  'Dr. Rajesh Kulkarni': { hi: 'डॉ. राजेश कुलकर्णी', mr: 'डॉ. राजेश कुलकर्णी' },
  'Dr. S. Patil': { hi: 'डॉ. एस. पाटिल', mr: 'डॉ. एस. पाटील' },
  'Dr. Priya Sharma': { hi: 'डॉ. प्रिया शर्मा', mr: 'डॉ. प्रिया शर्मा' },
  'Dr. Amit Verma': { hi: 'डॉ. अमित वर्मा', mr: 'डॉ. अमित वर्मा' },
  'Ramesh Kulkarni': { hi: 'रमेश कुलकर्णी', mr: 'रमेश कुलकर्णी' },
  'Priya Kulkarni': { hi: 'प्रिया कुलकर्णी', mr: 'प्रिया कुलकर्णी' },
  'Priya Kulkarni (Daughter)': {
    hi: 'प्रिया कुलकर्णी (बेटी)',
    mr: 'प्रिया कुलकर्णी (मुलगी)',
  },
  'Vikram Joshi': { hi: 'विक्रम जोशी', mr: 'विक्रम जोशी' },
  'Sunita Patwardhan': { hi: 'सुनीता पटवर्धन', mr: 'सुनीता पटवर्धन' },
  'Tukaram Shinde': { hi: 'तुकाराम शिंदे', mr: 'तुकाराम शिंदे' },
  'Asha Joshi': { hi: 'आशा जोशी', mr: 'आशा जोशी' },
};

const NAME_TOKEN_MAP: Record<string, string> = {
  dr: 'डॉ.',
  'dr.': 'डॉ.',
  anjali: 'अंजली',
  deshmukh: 'देशमुख',
  kulkarni: 'कुलकर्णी',
  patil: 'पाटील',
  sharma: 'शर्मा',
  verma: 'वर्मा',
  gupta: 'गुप्ता',
  joshi: 'जोशी',
  shinde: 'शिंदे',
  patwardhan: 'पटवर्धन',
  mehta: 'मेहता',
  nair: 'नायर',
  rao: 'राव',
  singh: 'सिंग',
  kapoor: 'कपूर',
  khan: 'खान',
  patel: 'पटेल',
  ramesh: 'रमेश',
  priya: 'प्रिया',
  vikram: 'विक्रम',
  sunita: 'सुनीता',
  tukaram: 'तुकाराम',
  asha: 'आशा',
  rajesh: 'राजेश',
  suresh: 'सुरेश',
  amit: 'अमित',
  neha: 'नेहा',
  pooja: 'पूजा',
  rohit: 'रोहित',
  anil: 'अनिल',
  sneha: 'स्नेहा',
};

function fallbackTransliterateToken(token: string): string {
  const clean = token.replace(/[^a-zA-Z.]/g, '').toLowerCase();
  if (!clean) return token;
  if (NAME_TOKEN_MAP[clean]) return NAME_TOKEN_MAP[clean];
  if (/^[a-z]\.?$/.test(clean)) {
    const ch = clean[0];
    const initials: Record<string, string> = {
      a: 'ए.',
      b: 'बी.',
      c: 'सी.',
      d: 'डी.',
      g: 'जी.',
      k: 'के.',
      m: 'एम.',
      n: 'एन.',
      p: 'पी.',
      r: 'आर.',
      s: 'एस.',
      t: 'टी.',
      v: 'वी.',
    };
    return initials[ch] ?? token;
  }
  return token.replace(/^Dr\.?/i, 'डॉ.');
}

export function localizePersonName(name: string | undefined, lang: LanguageCode): string {
  if (!name) return '';
  if (lang === 'en') return name;
  const trimmed = name.trim();
  const exact = PERSON_MAP[trimmed];
  if (exact) return exact[lang];

  // Translate matching prefixes / Doctor names word-by-word so custom doctor entries translate cleanly
  if (trimmed.toLowerCase().startsWith('dr')) {
    return trimmed
      .split(/\s+/)
      .map((part) => fallbackTransliterateToken(part))
      .join(' ');
  }

  for (const [eng, mapped] of Object.entries(PERSON_MAP)) {
    if (trimmed.toLowerCase().includes(eng.toLowerCase())) {
      return trimmed.replace(new RegExp(eng, 'gi'), mapped[lang]);
    }
  }
  return trimmed;
}

export interface DepartmentDefinition {
  id: string;
  en: string;
  hi: string;
  mr: string;
}

export const HOSPITAL_DEPARTMENTS: readonly DepartmentDefinition[] = [
  {
    id: 'General Medicine',
    en: 'General Medicine',
    hi: 'सामान्य चिकित्सा',
    mr: 'सामान्य वैद्यकशास्त्र',
  },
  {
    id: 'Cardiology',
    en: 'Cardiology',
    hi: 'हृदय रोग विभाग',
    mr: 'हृदयरोग विभाग',
  },
  {
    id: 'Neurology',
    en: 'Neurology',
    hi: 'न्यूरोलॉजी (मस्तिष्क व नस विभाग)',
    mr: 'मेंदू व मज्जासंस्था (न्यूरोलॉजी)',
  },
  {
    id: 'Gynecology & Obstetrics',
    en: 'Gynecology & Obstetrics',
    hi: 'स्त्री रोग व प्रसूति विभाग',
    mr: 'स्त्रीरोग व प्रसूती विभाग',
  },
  {
    id: 'Endocrinology',
    en: 'Endocrinology',
    hi: 'मधुमेह व हार्मोन विभाग',
    mr: 'मधुमेह व एंडोक्राइन विभाग',
  },
  {
    id: 'Pulmonology',
    en: 'Pulmonology',
    hi: 'श्वसन रोग विभाग',
    mr: 'फुफ्फुस व श्वसन विभाग',
  },
  {
    id: 'Orthopaedics',
    en: 'Orthopaedics',
    hi: 'हड्डी व जोड़ विभाग',
    mr: 'अस्थिरोग विभाग',
  },
  {
    id: 'Pediatrics',
    en: 'Pediatrics',
    hi: 'बाल रोग विभाग',
    mr: 'बालरोग विभाग',
  },
  {
    id: 'Gastroenterology',
    en: 'Gastroenterology',
    hi: 'पेट व पाचन रोग विभाग',
    mr: 'पचनसंस्था व पोटाचे विकार विभाग',
  },
  {
    id: 'Nephrology',
    en: 'Nephrology',
    hi: 'गुर्दा (किडनी) रोग विभाग',
    mr: 'मूत्रपिंड (किडनी) विकार विभाग',
  },
  {
    id: 'Urology',
    en: 'Urology',
    hi: 'मूत्र रोग विभाग (यूरोलॉजी)',
    mr: 'मूत्रमार्ग विभाग (यूरोलॉजी)',
  },
  {
    id: 'Dermatology',
    en: 'Dermatology',
    hi: 'त्वचा रोग विभाग',
    mr: 'त्वचारोग विभाग',
  },
  {
    id: 'Oncology',
    en: 'Oncology',
    hi: 'कैंसर रोग विभाग (ऑन्कोलॉजी)',
    mr: 'कर्करोग विभाग (ऑन्कोलॉजी)',
  },
  {
    id: 'Psychiatry',
    en: 'Psychiatry',
    hi: 'मानसिक स्वास्थ्य विभाग',
    mr: 'मानसोपचार विभाग',
  },
  {
    id: 'ENT (Ear, Nose & Throat)',
    en: 'ENT (Ear, Nose & Throat)',
    hi: 'कान, नाक व गला (ENT) विभाग',
    mr: 'कान, नाक व घसा (ENT) विभाग',
  },
  {
    id: 'Ophthalmology',
    en: 'Ophthalmology',
    hi: 'नेत्र रोग विभाग',
    mr: 'नेत्ररोग विभाग',
  },
  {
    id: 'General Surgery',
    en: 'General Surgery',
    hi: 'सामान्य शल्य चिकित्सा',
    mr: 'सामान्य शस्त्रक्रिया विभाग',
  },
  {
    id: 'Dental & Oral Care',
    en: 'Dental & Oral Care',
    hi: 'दंत चिकित्सा विभाग',
    mr: 'दंतचिकित्सा विभाग',
  },
  {
    id: 'Emergency & Trauma',
    en: 'Emergency & Trauma',
    hi: 'आपातकालीन व ट्रॉमा विभाग',
    mr: 'अपघात व तातडीची सेवा विभाग',
  },
  {
    id: 'Physiotherapy & Rehabilitation',
    en: 'Physiotherapy & Rehabilitation',
    hi: 'फिजियोथेरेपी व पुनर्वास विभाग',
    mr: 'फिजिओथेरपी व पुनर्वसन विभाग',
  },
];

const DEPT_MAP: Record<string, DepartmentDefinition> = Object.fromEntries(
  HOSPITAL_DEPARTMENTS.map((d) => [d.id.toLowerCase(), d])
);

const DEPT_ALIASES: Record<string, string> = {
  general: 'general medicine',
  cardiologist: 'cardiology',
  neurologist: 'neurology',
  gynecologist: 'gynecology & obstetrics',
  gynaecologist: 'gynecology & obstetrics',
  gynecology: 'gynecology & obstetrics',
  gynaecology: 'gynecology & obstetrics',
  obgyn: 'gynecology & obstetrics',
  endocrinologist: 'endocrinology',
  pulmonologist: 'pulmonology',
  orthopedics: 'orthopaedics',
  orthopedic: 'orthopaedics',
  pediatrician: 'pediatrics',
  paediatrics: 'pediatrics',
  gastroenterologist: 'gastroenterology',
  nephrologist: 'nephrology',
  urologist: 'urology',
  dermatologist: 'dermatology',
  oncologist: 'oncology',
  psychiatrist: 'psychiatry',
  ent: 'ent (ear, nose & throat)',
  ophthalmologist: 'ophthalmology',
  surgeon: 'general surgery',
  dentist: 'dental & oral care',
  emergency: 'emergency & trauma',
  physiotherapy: 'physiotherapy & rehabilitation',
};

export function localizeDepartment(dept: string | undefined, lang: LanguageCode): string {
  if (!dept) return DEPT_MAP['general medicine'][lang];
  const rawKey = dept.trim().toLowerCase();
  const canonicalKey = DEPT_ALIASES[rawKey] ?? rawKey;
  const mapped = DEPT_MAP[canonicalKey];
  return mapped ? mapped[lang] : dept;
}

export function localizeRole(role: UserRole | 'system', lang: LanguageCode): string {
  const map: Record<UserRole | 'system', Record<LanguageCode, string>> = {
    patient: { en: 'Patient', hi: 'मरीज', mr: 'रुग्ण' },
    caregiver: { en: 'Family Caregiver', hi: 'देखभालकर्ता', mr: 'कुटुंब काळजीवाहू' },
    clinic: { en: 'Doctor / Clinic', hi: 'डॉक्टर / क्लिनिक', mr: 'डॉक्टर / क्लिनिक' },
    admin: { en: 'Hospital Admin', hi: 'अस्पताल एडमिन', mr: 'रुग्णालय प्रशासक' },
    system: { en: 'Automated System', hi: 'स्वचालित प्रणाली', mr: 'स्वयंचलित प्रणाली' },
  };
  return map[role]?.[lang] ?? role;
}

const STAGE_LABELS: Record<string, Record<LanguageCode, string>> = {
  DOCTOR_REQUEST: {
    en: '1. Doctor Submits Discharge Request',
    hi: '1. डॉक्टर द्वारा डिस्चार्ज अनुरोध',
    mr: '१. डॉक्टरांची डिस्चार्ज विनंती',
  },
  ADMIN_VERIFY: {
    en: '2. Admin Verifies Discharge Details',
    hi: '2. एडमिन द्वारा विवरण सत्यापन',
    mr: '२. प्रशासकाकडून तपशील तपासणी',
  },
  BILLING_CLEARANCE: {
    en: '3. Billing Clearance',
    hi: '3. बिलिंग स्वीकृति',
    mr: '३. बिलिंग मंजुरी',
  },
  PHARMACY_VERIFY: {
    en: '4. Pharmacy Verification',
    hi: '4. फ़ार्मेसी जांच',
    mr: '४. औषधालय तपासणी',
  },
  DOCTOR_FINAL_APPROVAL: {
    en: '5. Doctor Final Approval',
    hi: '5. डॉक्टर की अंतिम स्वीकृति',
    mr: '५. डॉक्टरांची अंतिम मंजुरी',
  },
  DIGITAL_SUMMARY_GENERATED: {
    en: '6. Digital Summary Generated',
    hi: '6. डिजिटल समरी तैयार',
    mr: '६. डिजिटल समरी तयार',
  },
  PATIENT_NOTIFIED: {
    en: '7. Patient Receives Notification',
    hi: '7. मरीज को सूचना भेजी गई',
    mr: '७. रुग्णाला सूचना प्राप्त',
  },
  RECOVERY_TRACKING_ACTIVE: {
    en: '8. Recovery Tracking Active',
    hi: '8. रिकवरी ट्रैकिंग सक्रिय',
    mr: '८. रिकव्हरी ट्रॅकिंग सुरू',
  },
};

export function localizeWorkflowStage(
  stageId: string,
  fallback: string,
  lang: LanguageCode
): string {
  return STAGE_LABELS[stageId]?.[lang] ?? fallback;
}

const STATUS_MAP: Record<string, Record<LanguageCode, string>> = {
  PENDING: { en: 'PENDING', hi: 'लंबित', mr: 'प्रलंबित' },
  APPROVED: { en: 'APPROVED', hi: 'स्वीकृत', mr: 'मंजूर' },
  REJECTED: { en: 'REJECTED', hi: 'अस्वीकृत', mr: 'नाकारले' },
  COMPLETED: { en: 'COMPLETED', hi: 'पूर्ण', mr: 'पूर्ण झाले' },
  READY: { en: 'READY', hi: 'तैयार', mr: 'तयार' },
  NEEDS_REVIEW: { en: 'NEEDS REVIEW', hi: 'समीक्षा आवश्यक', mr: 'तपासणी आवश्यक' },
  PROCESSING: { en: 'PROCESSING', hi: 'प्रक्रिया में', mr: 'प्रक्रिया सुरू' },
  FAILED: { en: 'FAILED', hi: 'विफल', mr: 'अयशस्वी' },
  SCHEDULED: { en: 'SCHEDULED', hi: 'निर्धारित', mr: 'नियोजित' },
  MISSED: { en: 'MISSED', hi: 'छूट गया', mr: 'चुकले' },
  HEALTHY: { en: 'HEALTHY', hi: 'स्वस्थ (सक्रिय)', mr: 'सक्षम (उत्तम)' },
  IMPROVING: { en: 'IMPROVING', hi: 'सुधार हो रहा है', mr: 'सुधारणा होत आहे' },
  STABLE: { en: 'STABLE', hi: 'स्थिर', mr: 'स्थिर' },
  NEEDS_ATTENTION: { en: 'NEEDS DOCTOR', hi: 'डॉक्टर ध्यान दें', mr: 'डॉक्टर सल्ला आवश्यक' },
  ROUTINE: { en: 'Routine', hi: 'सामान्य', mr: 'नेहमीचे' },
  PRIORITY: { en: 'Priority', hi: 'प्राथमिकता', mr: 'प्राधान्य' },
  OK: { en: 'OK', hi: 'ठीक', mr: 'ठीक' },
  ALARM: { en: 'ALARM', hi: 'चेतावनी', mr: 'इशारा' },
  MORNING: { en: 'morning', hi: 'सुबह', mr: 'सकाळ' },
  AFTERNOON: { en: 'afternoon', hi: 'दोपहर', mr: 'दुपार' },
  NIGHT: { en: 'night', hi: 'रात', mr: 'रात्र' },
};

export function localizeStatusBadge(status: string | undefined, lang: LanguageCode): string {
  if (!status) return '';
  const normalized = status.trim().toUpperCase();
  return STATUS_MAP[normalized]?.[lang] ?? status;
}

export function localizeMixedText(text: string | undefined, lang: LanguageCode): string {
  if (!text) return '';
  if (lang === 'en') return text;

  let out = text;
  for (const [eng, mapped] of Object.entries(PERSON_MAP)) {
    out = out.replace(new RegExp(eng.replace(/\./g, '\\.'), 'gi'), mapped[lang]);
  }
  const sortedDepts = [...HOSPITAL_DEPARTMENTS].sort(
    (a, b) => b.en.length - a.en.length
  );
  for (const dept of sortedDepts) {
    const escaped = dept.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(escaped, 'gi'), dept[lang]);
  }

  const hospitalMap: Record<LanguageCode, { hospital: string; opd: string; withDr: string; at: string; on: string }> = {
    en: { hospital: 'City Care Hospital', opd: 'OPD', withDr: 'with', at: 'at', on: 'on' },
    hi: { hospital: 'सिटी केयर अस्पताल', opd: 'ओपीडी', withDr: 'के साथ:', at: 'बजे', on: 'तारीख' },
    mr: { hospital: 'सिटी केअर रुग्णालय', opd: 'ओपीडी', withDr: 'यांच्यासोबत:', at: 'वाजता', on: 'दिनांक' },
  };
  const hm = hospitalMap[lang];
  out = out
    .replace(/City Care Hospital OPD Room 204/gi, `${hm.hospital} ${hm.opd} 204`)
    .replace(/City Care Hospital/gi, hm.hospital)
    .replace(/Diabetes Clinic Wing B/gi, lang === 'hi' ? 'डायबिटीज क्लिनिक विंग B' : 'मधुमेह क्लिनिक विंग B')
    .replace(/\bOPD\b/g, hm.opd)
    .replace(/\bwith\s+/gi, `${hm.withDr} `)
    .replace(/Scheduled (\d+) daily medication reminders via EventBridge Scheduler \+ SNS\/SES\./gi,
      lang === 'hi'
        ? 'SMS और ईमेल द्वारा $1 दैनिक दवा रिमाइंडर सेट किए गए।'
        : 'SMS आणि ईमेलद्वारे $1 दैनंदिन औषध स्मरणपत्रे सेट केली आहेत.')
    .replace(/Scheduled (\d+) daily medicine reminders via SMS and Email\./gi,
      lang === 'hi'
        ? 'SMS और ईमेल द्वारा $1 दैनिक दवा रिमाइंडर सेट किए गए।'
        : 'SMS आणि ईमेलद्वारे $1 दैनंदिन औषध स्मरणपत्रे सेट केली आहेत.')
    .replace(/Follow-up reminder set for/gi,
      lang === 'hi' ? 'फ़ॉलो-अप रिमाइंडर तिथि:' : 'फॉलो-अप स्मरणपत्र दिनांक:');

  return out;
}

