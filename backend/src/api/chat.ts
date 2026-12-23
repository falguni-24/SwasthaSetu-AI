import crypto from 'node:crypto';
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from '@aws-sdk/client-bedrock-runtime';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { canAccessPatient, extractAuthContext, HttpError } from '../shared/auth';
import { getRequestOrigin, handleApiError, jsonResponse } from '../shared/http';
import { safeLog } from '../shared/logger';
import { getRepository } from '../shared/repository';
import {
  SAFETY_DISCLAIMER,
  type ChatMessageRecord,
  type DischargeSummaryRecord,
  type LanguageCode,
} from '../shared/types';

const OUT_OF_SCOPE_PATTERNS = [
  /stop\s+taking/i,
  /can\s+i\s+stop/i,
  /increase\s+(?:the\s+)?dose/i,
  /decrease\s+(?:the\s+)?dose/i,
  /double\s+(?:the\s+)?dose/i,
  /change\s+(?:my\s+)?dose/i,
  /new\s+medicine/i,
  /another\s+medicine/i,
  /instead\s+of/i,
  /ibuprofen/i,
  /paracetamol/i,
  /crocin/i,
  /home\s+remed/i,
  /ayurved/i,
  /alcohol/i,
  /diagnos/i,
  /weather/i,
  /cricket/i,
];

export function isQuestionOutsideScope(question: string): boolean {
  return OUT_OF_SCOPE_PATTERNS.some((rx) => rx.test(question));
}

export function answerQuestionLocally(
  summary: DischargeSummaryRecord,
  question: string,
  language: LanguageCode = 'en'
): { answer: string; groundedCitation: string; refusedOutsideScope: boolean } {
  const disclaimer = SAFETY_DISCLAIMER[language] ?? SAFETY_DISCLAIMER.en;
  const plan = summary.plans?.[language] ?? summary.plans?.en;

  if (isQuestionOutsideScope(question)) {
    const refusal =
      language === 'mr'
        ? `क्षमस्व, मी फक्त तुमच्या अपलोड केलेल्या डिस्चार्ज समरीमधील माहितीच देऊ शकतो. औषध बदलणे, थांबवणे किंवा नवीन वैद्यकीय सल्ल्यासाठी कृपया तुमच्या डॉक्टरांशी संपर्क साधा. (${disclaimer})`
        : language === 'hi'
        ? `माफ़ कीजिए, मैं केवल आपके अपलोड किए गए डिस्चार्ज पेपर में लिखी जानकारी ही बता सकता हूँ। दवा बदलने, बंद करने या नए चिकित्सीय सुझाव के लिए कृपया अपने डॉक्टर से बात करें। (${disclaimer})`
        : `I can only answer based on your uploaded discharge summary. I cannot suggest stopping, changing doses, or taking outside medicines—please contact your doctor directly. (${disclaimer})`;
    return {
      answer: refusal,
      groundedCitation: 'Scope Guardrail: Question outside uploaded discharge summary',
      refusedOutsideScope: true,
    };
  }

  const q = question.toLowerCase();
  const ocrLines = (summary.ocrText ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (!plan && ocrLines.length === 0) {
    return {
      answer: `No processed text is available in this discharge summary yet. (${disclaimer})`,
      groundedCitation: 'No document text found',
      refusedOutsideScope: true,
    };
  }

  if (q.includes('morning') || q.includes('सकाळ') || q.includes('सुबह')) {
    const meds = (plan?.medications ?? []).filter((m) => m.slot === 'morning');
    if (meds.length > 0) {
      const list = meds.map((m) => `${m.name} (${m.dosage}) — ${m.timingNote}`).join('; ');
      return {
        answer:
          language === 'mr'
            ? `तुमच्या डिस्चार्ज कागदाप्रमाणे सकाळची औषधे: ${list}. (${disclaimer})`
            : language === 'hi'
            ? `आपके डिस्चार्ज पेपर के अनुसार सुबह की दवाइयाँ: ${list}. (${disclaimer})`
            : `From your discharge summary, your morning medicines are: ${list}. (${disclaimer})`,
        groundedCitation: meds.map((m) => `${m.name} ${m.dosage}`).join(', '),
        refusedOutsideScope: false,
      };
    }
  }

  if (q.includes('afternoon') || q.includes('lunch') || q.includes('दुपार') || q.includes('दोपहर')) {
    const meds = (plan?.medications ?? []).filter((m) => m.slot === 'afternoon');
    const list =
      meds.length > 0
        ? meds.map((m) => `${m.name} (${m.dosage})`).join('; ')
        : language === 'mr'
        ? 'दुपारी कोणतेही औषध नाही'
        : language === 'hi'
        ? 'दोपहर में कोई दवा नहीं है'
        : 'None scheduled in afternoon';
    return {
      answer:
        language === 'mr'
          ? `तुमच्या समरीनुसार दुपारची औषधे: ${list}. (${disclaimer})`
          : language === 'hi'
          ? `आपकी समरी के अनुसार दोपहर की दवाइयाँ: ${list}. (${disclaimer})`
          : `Afternoon schedule from your summary: ${list}. (${disclaimer})`,
      groundedCitation: list,
      refusedOutsideScope: false,
    };
  }

  if (q.includes('night') || q.includes('bedtime') || q.includes('रात्र') || q.includes('रात')) {
    const meds = (plan?.medications ?? []).filter((m) => m.slot === 'night');
    const list =
      meds.length > 0
        ? meds.map((m) => `${m.name} (${m.dosage})`).join('; ')
        : language === 'mr'
        ? 'रात्री कोणतेही औषध नाही'
        : language === 'hi'
        ? 'रात में कोई दवा नहीं है'
        : 'None scheduled at night';
    return {
      answer:
        language === 'mr'
          ? `तुमच्या समरीनुसार रात्रीची औषधे: ${list}. (${disclaimer})`
          : language === 'hi'
          ? `आपकी समरी के अनुसार रात की दवाइयाँ: ${list}. (${disclaimer})`
          : `Night schedule from your summary: ${list}. (${disclaimer})`,
      groundedCitation: list,
      refusedOutsideScope: false,
    };
  }

  if (q.includes('medicine') || q.includes('tablet') || q.includes('drug') || q.includes('औषध') || q.includes('दवा')) {
    const allMeds = (plan?.medications ?? [])
      .map((m) => `${m.name} ${m.dosage} (${m.slot})`)
      .join(', ');
    if (allMeds) {
      return {
        answer:
          language === 'mr'
            ? `तुमच्या डिस्चार्ज समरीमध्ये खालील औषधे लिहिलेली आहेत: ${allMeds}. (${disclaimer})`
            : language === 'hi'
            ? `आपके डिस्चार्ज पेपर में ये दवाइयाँ लिखी हैं: ${allMeds}. (${disclaimer})`
            : `Your discharge summary lists these medicines: ${allMeds}. (${disclaimer})`,
        groundedCitation: allMeds,
        refusedOutsideScope: false,
      };
    }
  }

  if (q.includes('diet') || q.includes('food') || q.includes('eat') || q.includes('आहार') || q.includes('खा')) {
    const diet = (plan?.dietInstructions ?? []).join(' ');
    return {
      answer:
        language === 'mr'
          ? `तुमच्या समरीतील आहार सूचना: ${diet}. (${disclaimer})`
          : language === 'hi'
          ? `आपके पेपर में खान-पान के निर्देश: ${diet}. (${disclaimer})`
          : `Diet guidance in your summary: ${diet}. (${disclaimer})`,
      groundedCitation: ocrLines.find((l) => /diet/i.test(l)) ?? diet,
      refusedOutsideScope: false,
    };
  }

  if (q.includes('activity') || q.includes('walk') || q.includes('lift') || q.includes('rest') || q.includes('आराम') || q.includes('विश्रांती')) {
    const act = (plan?.activityInstructions ?? []).join(' ');
    return {
      answer:
        language === 'mr'
          ? `विश्रांती आणि हालचालीच्या सूचना: ${act}. (${disclaimer})`
          : language === 'hi'
          ? `आराम और गतिविधि निर्देश: ${act}. (${disclaimer})`
          : `Activity guidance in your summary: ${act}. (${disclaimer})`,
      groundedCitation: ocrLines.find((l) => /activity/i.test(l)) ?? act,
      refusedOutsideScope: false,
    };
  }

  if (q.includes('warning') || q.includes('emergency') || q.includes('danger') || q.includes('धोक') || q.includes('खतरे')) {
    const warn = (plan?.warningSigns ?? []).join(', ');
    return {
      answer:
        language === 'mr'
          ? `धोक्याची लक्षणे दिसल्यास ताबडतोब डॉक्टरांशी संपर्क साधा: ${warn}. (${disclaimer})`
          : language === 'hi'
          ? `खतरे के संकेत दिखने पर तुरंत डॉक्टर से संपर्क करें: ${warn}. (${disclaimer})`
          : `Warning signs listed in your summary—call your doctor immediately if you have: ${warn}. (${disclaimer})`,
      groundedCitation: ocrLines.find((l) => /warning/i.test(l)) ?? warn,
      refusedOutsideScope: false,
    };
  }

  if (q.includes('follow') || q.includes('visit') || q.includes('appointment') || q.includes('भेट') || q.includes('डॉक्टर')) {
    const fu = plan?.followUpInstructions ?? ocrLines.find((l) => /follow/i.test(l));
    if (fu) {
      return {
        answer:
          language === 'mr'
            ? `डॉक्टरांच्या पुढील भेटीची माहिती: ${fu}. (${disclaimer})`
            : language === 'hi'
            ? `डॉक्टर से अगली मुलाकात के निर्देश: ${fu}. (${disclaimer})`
            : `Your follow-up instructions state: ${fu}. (${disclaimer})`,
        groundedCitation: fu,
        refusedOutsideScope: false,
      };
    }
  }

  return {
    answer:
      language === 'mr'
        ? `या प्रश्नाचे स्पष्ट उत्तर तुमच्या अपलोड केलेल्या डिस्चार्ज समरीमध्ये आढळले नाही. कृपया तुमच्या डॉक्टरांशी किंवा क्लिनिकशी संपर्क साधा. (${disclaimer})`
        : language === 'hi'
        ? `इस प्रश्न का स्पष्ट उत्तर आपके अपलोड किए गए डिस्चार्ज पेपर में नहीं मिला। कृपया अपने डॉक्टर या क्लिनिक से संपर्क करें। (${disclaimer})`
        : `I did not find a clear answer to that specific question inside your uploaded discharge summary. Please ask your doctor or clinic for confirmation. (${disclaimer})`,
    groundedCitation: 'Not stated in uploaded discharge document',
    refusedOutsideScope: true,
  };
}

export async function answerQuestionWithBedrock(
  summary: DischargeSummaryRecord,
  question: string,
  language: LanguageCode,
  client = new BedrockRuntimeClient({})
): Promise<{ answer: string; groundedCitation: string; refusedOutsideScope: boolean }> {
  if (isQuestionOutsideScope(question)) {
    return answerQuestionLocally(summary, question, language);
  }

  const modelId =
    process.env.BEDROCK_MODEL_ID ?? 'us.anthropic.claude-3-5-haiku-20241022-v1:0';
  const disclaimer = SAFETY_DISCLAIMER[language] ?? SAFETY_DISCLAIMER.en;

  const systemPrompt = [
    'You are SwasthaSetu AI. Answer the patient question STRICTLY using ONLY the uploaded hospital discharge summary provided below.',
    'If the answer is not in the document, or if the user asks to change doses, stop medicines, or get outside medical advice, REFUSE politely and tell them to consult their doctor.',
    `Always respond in language "${language}" and end with: "${disclaimer}".`,
    'Output JSON only: { "answer": string, "groundedCitation": string, "refusedOutsideScope": boolean }.',
  ].join('\n');

  const res = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: systemPrompt }],
      inferenceConfig: { temperature: 0, maxTokens: 500 },
      messages: [
        {
          role: 'user',
          content: [
            {
              text: `DISCHARGE OCR:\n${summary.ocrText ?? ''}\n\nQUESTION: ${question}`,
            },
          ],
        },
      ],
    })
  );

  const text = res.output?.message?.content?.[0]?.text ?? '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return answerQuestionLocally(summary, question, language);
  }
  const parsed = JSON.parse(jsonMatch[0]) as {
    answer: string;
    groundedCitation?: string;
    refusedOutsideScope?: boolean;
  };
  return {
    answer: parsed.answer.includes(disclaimer)
      ? parsed.answer
      : `${parsed.answer} (${disclaimer})`,
    groundedCitation: parsed.groundedCitation ?? 'Uploaded discharge summary',
    refusedOutsideScope: Boolean(parsed.refusedOutsideScope),
  };
}

export async function handler(
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> {
  const origin = getRequestOrigin(event);
  try {
    const auth = extractAuthContext(event);
    const repo = getRepository();
    const match = event.path.match(/^\/summaries\/([^/]+)\/chat$/);
    if (!match) {
      throw new HttpError(404, 'Route not found', 'NOT_FOUND');
    }
    const summaryId = match[1];
    const summary = await repo.getSummaryById(summaryId);
    if (!summary) {
      throw new HttpError(404, 'Summary not found', 'NOT_FOUND');
    }

    const profile =
      auth.role === 'caregiver' ? await repo.getUserProfile(auth.userId) : null;
    if (!canAccessPatient(auth, summary.patientId, profile?.linkedPatientIds)) {
      throw new HttpError(403, 'Access denied', 'FORBIDDEN');
    }

    if (event.httpMethod === 'GET') {
      const messages = await repo.listChatMessages(summaryId);
      return jsonResponse(200, { messages }, origin);
    }

    if (event.httpMethod === 'POST') {
      const payload = JSON.parse(event.body ?? '{}') as {
        question?: string;
        language?: LanguageCode;
      };
      const question = (payload.question ?? '').trim();
      if (!question) {
        throw new HttpError(400, 'Question is required', 'MISSING_QUESTION');
      }
      const language: LanguageCode = payload.language ?? 'en';

      const reply =
        process.env.LOCAL_DEMO_MODE === 'true'
          ? answerQuestionLocally(summary, question, language)
          : await answerQuestionWithBedrock(summary, question, language);

      const record: ChatMessageRecord = {
        messageId: `chat-${crypto.randomUUID().slice(0, 8)}`,
        summaryId,
        question,
        answer: reply.answer,
        groundedCitation: reply.groundedCitation,
        refusedOutsideScope: reply.refusedOutsideScope,
        createdAt: new Date().toISOString(),
      };
      await repo.addChatMessage(record);

      safeLog('INFO', 'chat_answered', {
        summaryId,
        refusedOutsideScope: reply.refusedOutsideScope,
        language,
      });

      return jsonResponse(200, { message: record }, origin);
    }

    throw new HttpError(405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
  } catch (err) {
    return handleApiError(err, origin, 'chat');
  }
}

