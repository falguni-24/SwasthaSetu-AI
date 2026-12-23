import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { TranslateClient, TranslateTextCommand } from '@aws-sdk/client-translate';
import { safeLog } from '../shared/logger';
import {
  SAFETY_DISCLAIMER,
  type LanguageCode,
  type LocalizedRecoveryPlan,
} from '../shared/types';

async function translateString(
  client: TranslateClient,
  text: string,
  targetLanguage: 'hi' | 'mr'
): Promise<string> {
  if (!text.trim()) return text;
  const res = await client.send(
    new TranslateTextCommand({
      SourceLanguageCode: 'en',
      TargetLanguageCode: targetLanguage,
      Text: text,
    })
  );
  return res.TranslatedText ?? text;
}

export async function translatePlanWithAws(
  englishPlan: LocalizedRecoveryPlan,
  targetLanguage: 'hi' | 'mr',
  translateClient = new TranslateClient({})
): Promise<LocalizedRecoveryPlan> {
  const [diagnosisSummary, dietInstructions, activityInstructions, warningSigns, followUpInstructions] =
    await Promise.all([
      translateString(translateClient, englishPlan.diagnosisSummary, targetLanguage),
      Promise.all(
        englishPlan.dietInstructions.map((d) =>
          translateString(translateClient, d, targetLanguage)
        )
      ),
      Promise.all(
        englishPlan.activityInstructions.map((a) =>
          translateString(translateClient, a, targetLanguage)
        )
      ),
      Promise.all(
        englishPlan.warningSigns.map((w) =>
          translateString(translateClient, w, targetLanguage)
        )
      ),
      englishPlan.followUpInstructions
        ? translateString(
            translateClient,
            englishPlan.followUpInstructions,
            targetLanguage
          )
        : Promise.resolve(undefined),
    ]);

  // Preserve exact medicine names and numeric dosages verbatim for patient safety;
  // only translate human timing notes.
  const medications = await Promise.all(
    englishPlan.medications.map(async (med) => ({
      ...med,
      timingNote: await translateString(
        translateClient,
        med.timingNote,
        targetLanguage
      ),
    }))
  );

  return {
    language: targetLanguage,
    diagnosisSummary,
    medications,
    dietInstructions,
    activityInstructions,
    warningSigns,
    followUpDate: englishPlan.followUpDate,
    followUpInstructions,
  };
}

export function buildSpokenRecoveryScript(plan: LocalizedRecoveryPlan): string {
  const morningMeds = plan.medications
    .filter((m) => m.slot === 'morning')
    .map((m) => `${m.name} ${m.dosage}`)
    .join(', ');
  const afternoonMeds = plan.medications
    .filter((m) => m.slot === 'afternoon')
    .map((m) => `${m.name} ${m.dosage}`)
    .join(', ');
  const nightMeds = plan.medications
    .filter((m) => m.slot === 'night')
    .map((m) => `${m.name} ${m.dosage}`)
    .join(', ');

  if (plan.language === 'hi') {
    return [
      plan.diagnosisSummary,
      morningMeds ? `सुबह की दवाइयाँ: ${morningMeds}.` : '',
      afternoonMeds ? `दोपहर की दवाइयाँ: ${afternoonMeds}.` : '',
      nightMeds ? `रात की दवाइयाँ: ${nightMeds}.` : '',
      `खतरे के संकेत: ${plan.warningSigns.join(', ')}.`,
      SAFETY_DISCLAIMER.hi,
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (plan.language === 'mr') {
    return [
      plan.diagnosisSummary,
      morningMeds ? `सकाळची औषधे: ${morningMeds}.` : '',
      afternoonMeds ? `दुपारची औषधे: ${afternoonMeds}.` : '',
      nightMeds ? `रात्रीची औषधे: ${nightMeds}.` : '',
      `धोक्याची लक्षणे: ${plan.warningSigns.join(', ')}.`,
      SAFETY_DISCLAIMER.mr,
    ]
      .filter(Boolean)
      .join(' ');
  }

  return [
    plan.diagnosisSummary,
    morningMeds ? `Morning medicines: ${morningMeds}.` : '',
    afternoonMeds ? `Afternoon medicines: ${afternoonMeds}.` : '',
    nightMeds ? `Night medicines: ${nightMeds}.` : '',
    `Warning signs to call your doctor immediately: ${plan.warningSigns.join(', ')}.`,
    SAFETY_DISCLAIMER.en,
  ]
    .filter(Boolean)
    .join(' ');
}

export async function synthesizeVoiceWithPolly(
  plan: LocalizedRecoveryPlan,
  summaryId: string,
  patientId: string,
  pollyClient = new PollyClient({}),
  s3Client = new S3Client({}),
  audioBucket = process.env.AUDIO_BUCKET_NAME ?? ''
): Promise<string> {
  const script = buildSpokenRecoveryScript(plan).slice(0, 2900);
  // Note: Amazon Polly supports en-IN and hi-IN (Kajal Neural).
  // Marathi (mr) shares Devanagari script and uses hi-IN as best-effort Polly synthesis;
  // the frontend also provides a Web Speech mr-IN option.
  const pollyLang = plan.language === 'en' ? 'en-IN' : 'hi-IN';
  const voiceId =
    plan.language === 'en'
      ? ((process.env.POLLY_VOICE_EN ?? 'Kajal') as 'Kajal')
      : ((process.env.POLLY_VOICE_HI ?? 'Kajal') as 'Kajal');

  const pollyRes = await pollyClient.send(
    new SynthesizeSpeechCommand({
      Engine: 'neural',
      LanguageCode: pollyLang,
      VoiceId: voiceId,
      OutputFormat: 'mp3',
      Text: script,
    })
  );

  const audioBytes = await pollyRes.AudioStream?.transformToByteArray();
  const audioKey = `audio/${patientId}/${summaryId}/${plan.language}.mp3`;

  if (audioBytes && audioBucket) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: audioBucket,
        Key: audioKey,
        Body: Buffer.from(audioBytes),
        ContentType: 'audio/mpeg',
        ServerSideEncryption: 'aws:kms',
        SSEKMSKeyId: process.env.KMS_KEY_ARN,
      })
    );
  }

  return audioKey;
}

const PHRASE_TRANSLATIONS: Record<
  'hi' | 'mr',
  {
    diagPrefix: string;
    diagSuffix: string;
    morningNote: string;
    afternoonNote: string;
    nightNote: string;
    dietFallback: string;
    activityFallback: string;
    chestPain: string;
    breath: string;
    dizziness: string;
    bleeding: string;
    fever: string;
  }
> = {
  hi: {
    diagPrefix: 'आपका उपचार इस समस्या के लिए हुआ है:',
    diagSuffix: 'कृपया अपने डिस्चार्ज पेपर के अनुसार ही सभी दवाइयाँ समय पर लें।',
    morningNote: 'सुबह नाश्ते के बाद लें',
    afternoonNote: 'दोपहर भोजन के बाद लें',
    nightNote: 'रात को सोने से पहले लें',
    dietFallback: 'कम नमक और हल्का घर का बना पौष्टिक भोजन लें। डॉक्टर की सलाह अनुसार पानी पिएँ।',
    activityFallback: 'पर्याप्त आराम करें और भारी वजन न उठाएँ। डॉक्टर की अनुमति से हल्की सैर शुरू करें।',
    chestPain: 'सीने में दर्द या दबाव',
    breath: 'साँस फूलना या साँस लेने में कठिनाई',
    dizziness: 'चक्कर आना या बेहोशी महसूस होना',
    bleeding: 'काला मल या असामान्य रक्तस्राव',
    fever: 'तेज़ बुखार या अचानक सूजन',
  },
  mr: {
    diagPrefix: 'तुमच्यावर खालील आजारासाठी उपचार झाले आहेत:',
    diagSuffix: 'कृपया तुमच्या डिस्चार्ज कागदाप्रमाणे सर्व औषधे वेळेवर घ्या.',
    morningNote: 'सकाळी नाश्त्यानंतर घ्या',
    afternoonNote: 'दुपारी जेवणानंतर घ्या',
    nightNote: 'रात्री झोपण्यापूर्वी घ्या',
    dietFallback: 'कमी मीठ व कमी तेलकट घरगुती ताजे अन्न घ्या. डॉक्टरांच्या सल्ल्यानुसार पाणी प्या.',
    activityFallback: 'पुरेशी विश्रांती घ्या आणि जड वजन उचलू नका. डॉक्टरांच्या सल्ल्याने हलके चालणे सुरू करा.',
    chestPain: 'छातीत दुखणे किंवा जडपणा येणे',
    breath: 'धाप लागणे किंवा श्वास घेण्यास त्रास होणे',
    dizziness: 'चक्कर येणे किंवा अंधारी येणे',
    bleeding: 'काळी शौच किंवा असामान्य रक्तस्राव',
    fever: 'तीव्र ताप किंवा अचानक सूज येणे',
  },
};

function localizeMedicalText(text: string, lang: 'hi' | 'mr'): string {
  const isHi = lang === 'hi';
  return text
    .replace(/Acute Anterior Wall STEMI/gi, isHi ? 'हृदय धमनी अवरोध (STEMI)' : 'हृदय धमनी अडथळा (STEMI)')
    .replace(/Post-PTCA to LAD/gi, isHi ? 'एंजियोप्लास्टी (PTCA) के बाद' : 'अँजिओप्लास्टी (PTCA) नंतर')
    .replace(/Essential Hypertension/gi, isHi ? 'उच्च रक्तचाप' : 'उच्च रक्तदाब')
    .replace(/Type 2 Diabetes Mellitus/gi, isHi ? 'टाइप 2 मधुमेह' : 'टाईप २ मधुमेह')
    .replace(/Hypoglycemia/gi, isHi ? 'लो ब्लड शुगर' : 'कमी रक्तातील साखर')
    .replace(/COPD/gi, isHi ? 'दमा / सीओपीडी (COPD)' : 'श्वसनविकार / सीओपीडी (COPD)')
    .replace(/Dr\.\s*Anjali Deshmukh/gi, isHi ? 'डॉ. अंजलि देशमुख' : 'डॉ. अंजली देशमुख')
    .replace(/Dr\.\s*R\.\s*Kulkarni/gi, 'डॉ. आर. कुलकर्णी')
    .replace(/Dr\./gi, 'डॉ.')
    .replace(/Cardiology OPD/gi, isHi ? 'हृदय रोग ओपीडी' : 'हृदयरोग विभाग ओपीडी')
    .replace(/Cardiology/gi, isHi ? 'हृदय रोग विभाग' : 'हृदयरोग विभाग')
    .replace(/Neurology/gi, isHi ? 'न्यूरोलॉजी / मस्तिष्क विभाग' : 'मेंदू व मज्जासंस्था (न्यूरोलॉजी)')
    .replace(/Gynecology & Obstetrics|Gynecology|Gynaecology/gi, isHi ? 'स्त्री रोग व प्रसूति विभाग' : 'स्त्रीरोग व प्रसूती विभाग')
    .replace(/Endocrinology/gi, isHi ? 'मधुमेह व हार्मोन विभाग' : 'मधुमेह व एंडोक्राइन विभाग')
    .replace(/Pulmonology/gi, isHi ? 'श्वसन रोग विभाग' : 'फुफ्फुस व श्वसन विभाग')
    .replace(/Orthopaedics/gi, isHi ? 'हड्डी व जोड़ विभाग' : 'अस्थिरोग विभाग')
    .replace(/Pediatrics/gi, isHi ? 'बाल रोग विभाग' : 'बालरोग विभाग')
    .replace(/Gastroenterology/gi, isHi ? 'पेट व पाचन रोग विभाग' : 'पचनसंस्था व पोटाचे विकार विभाग')
    .replace(/Nephrology/gi, isHi ? 'गुर्दा (किडनी) रोग विभाग' : 'मूत्रपिंड (किडनी) विकार विभाग')
    .replace(/Urology/gi, isHi ? 'मूत्र रोग विभाग (यूरोलॉजी)' : 'मूत्रमार्ग विभाग (यूरोलॉजी)')
    .replace(/Dermatology/gi, isHi ? 'त्वचा रोग विभाग' : 'त्वचारोग विभाग')
    .replace(/Oncology/gi, isHi ? 'कैंसर रोग विभाग (ऑन्कोलॉजी)' : 'कर्करोग विभाग (ऑन्कोलॉजी)')
    .replace(/Psychiatry/gi, isHi ? 'मानसिक स्वास्थ्य विभाग' : 'मानसोपचार विभाग')
    .replace(/ENT \(Ear, Nose & Throat\)|ENT/gi, isHi ? 'कान, नाक व गला (ENT) विभाग' : 'कान, नाक व घसा (ENT) विभाग')
    .replace(/Ophthalmology/gi, isHi ? 'नेत्र रोग विभाग' : 'नेत्ररोग विभाग')
    .replace(/General Surgery/gi, isHi ? 'सामान्य शल्य चिकित्सा' : 'सामान्य शस्त्रक्रिया विभाग')
    .replace(/General Medicine/gi, isHi ? 'सामान्य चिकित्सा' : 'सामान्य वैद्यकशास्त्र')
    .replace(/City Care Hospital/gi, isHi ? 'सिटी केयर अस्पताल' : 'सिटी केअर रुग्णालय');
}

export function localizePlanForDemo(
  englishPlan: LocalizedRecoveryPlan,
  lang: 'hi' | 'mr',
  conditions: string[]
): LocalizedRecoveryPlan {
  const dict = PHRASE_TRANSLATIONS[lang];
  const rawConditions = conditions.length > 0 ? conditions.join(', ') : 'post-hospital recovery';
  const conditionStr = localizeMedicalText(rawConditions, lang);
  const mapNote = (slot: 'morning' | 'afternoon' | 'night') =>
    slot === 'morning'
      ? dict.morningNote
      : slot === 'afternoon'
      ? dict.afternoonNote
      : dict.nightNote;

  const warningSource = englishPlan.warningSigns.join(' ').toLowerCase();
  const warnings: string[] = [];
  if (warningSource.includes('chest')) warnings.push(dict.chestPain);
  if (warningSource.includes('breath') || warningSource.includes('cough')) warnings.push(dict.breath);
  if (warningSource.includes('dizz')) warnings.push(dict.dizziness);
  if (warningSource.includes('stool') || warningSource.includes('bleed')) warnings.push(dict.bleeding);
  if (warnings.length === 0) warnings.push(dict.chestPain, dict.breath, dict.fever);

  return {
    language: lang,
    diagnosisSummary: `${dict.diagPrefix} ${conditionStr}. ${dict.diagSuffix}`,
    medications: englishPlan.medications.map((m) => ({
      ...m,
      timingNote: mapNote(m.slot),
    })),
    dietInstructions: [dict.dietFallback],
    activityInstructions: [dict.activityFallback],
    warningSigns: warnings,
    followUpDate: englishPlan.followUpDate,
    followUpInstructions: englishPlan.followUpInstructions
      ? localizeMedicalText(englishPlan.followUpInstructions, lang)
      : undefined,
  };
}

export async function handler(event: {
  summaryId: string;
  patientId: string;
  englishPlan: LocalizedRecoveryPlan;
  ocrConfidenceAvg: number;
  lowConfidenceFlags: unknown[];
  needsHumanReview: boolean;
  doseIntegrityPassed: boolean;
}) {
  const [hiPlan, mrPlan] = await Promise.all([
    translatePlanWithAws(event.englishPlan, 'hi'),
    translatePlanWithAws(event.englishPlan, 'mr'),
  ]);

  const [enAudio, hiAudio, mrAudio] = await Promise.all([
    synthesizeVoiceWithPolly(event.englishPlan, event.summaryId, event.patientId),
    synthesizeVoiceWithPolly(hiPlan, event.summaryId, event.patientId),
    synthesizeVoiceWithPolly(mrPlan, event.summaryId, event.patientId),
  ]);

  safeLog('INFO', 'translate_and_polly_completed', {
    summaryId: event.summaryId,
    languages: ['en', 'hi', 'mr'],
  });

  return {
    ...event,
    plans: {
      en: event.englishPlan,
      hi: hiPlan,
      mr: mrPlan,
    },
    audioKeys: {
      en: enAudio,
      hi: hiAudio,
      mr: mrAudio,
    },
  };
}

