import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { translations } from '../data/translations';
import { analyzeMockInput } from '../data/mockAnalysis';
import {
  checkBackendHealth,
  analyzeSituationApi,
  clarifySituationApi,
  clearHistoryApi,
  getSavedCasesApi,
  getVoiceOptionsApi,
  assessIncidentApi,
} from '../services/api';

const AlertMitraContext = createContext(null);

const DEFAULT_OFFICIAL_LINKS = [
  {
    id: 'helpline_1930',
    label: {
      te: '1930 — నేషనల్ సైబర్ క్రైమ్ హెల్ప్‌లైన్',
      en: '1930 — National Cyber Crime Helpline',
    },
    desc: {
      te: 'ఆర్థిక సైబర్ మోసం అనుమానం ఉన్నప్పుడు తక్షణమే కాల్ చేయండి.',
      en: 'Call promptly for suspected financial cyber fraud in India.',
    },
    url: 'tel:1930',
    display: '1930',
    type: 'phone',
  },
  {
    id: 'cybercrime_portal',
    label: {
      te: 'నేషనల్ సైబర్ క్రైమ్ రిపోర్టింగ్ పోర్టల్',
      en: 'National Cyber Crime Reporting Portal',
    },
    desc: {
      te: 'ఆన్‌లైన్ సైబర్ మోసాలను అధికారికంగా నమోదు చేయండి.',
      en: 'Official portal to report cybercrimes and financial fraud.',
    },
    url: 'https://cybercrime.gov.in/',
    display: 'cybercrime.gov.in',
    type: 'external',
  },
  {
    id: 'sanchar_saathi',
    label: {
      te: 'Sanchar Saathi (Chakshu) — నకిలీ కాల్స్/SMS రిపోర్ట్',
      en: 'Sanchar Saathi (Chakshu) — Report Fraud Calls/SMS',
    },
    desc: {
      te: 'అనుమానాస్పద కాల్స్, SMS లేదా WhatsApp మెసేజ్‌లను నివేదించండి.',
      en: 'Report suspected fraud calls, SMS, or WhatsApp messages.',
    },
    url: 'https://www.sancharsaathi.gov.in',
    display: 'sancharsaathi.gov.in',
    type: 'external',
  },
];

const DEFAULT_VOICES = [
  { id: 'kavitha', label: { te: 'కవిత (సహజమైన మహిళా గొంతు)', en: 'Kavitha (Warm Female)' } },
  { id: 'roopa', label: { te: 'రూప (మృదువైన మహిళా గొంతు)', en: 'Roopa (Gentle Female)' } },
  { id: 'shruti', label: { te: 'శ్రుతి (స్పష్టమైన మహిళా గొంతు)', en: 'Shruti (Clear Female)' } },
  { id: 'mani', label: { te: 'మణి (సహజమైన పురుష గొంతు)', en: 'Mani (Warm Male)' } },
  { id: 'vijay', label: { te: 'విజయ్ (గంభీరమైన పురుష గొంతు)', en: 'Vijay (Calm Male)' } },
  { id: 'gokul', label: { te: 'గోకుల్ (స్నేహపూర్వక పురుష గొంతు)', en: 'Gokul (Friendly Male)' } },
];

function normalizeBackendResponse(data, inputText) {
  return {
    id: data.id,
    caseId: data.case_id ?? null,
    timestamp: data.timestamp,
    isMock: Boolean(data.is_mock),
    provider: data.provider || 'fastapi-backend',
    confidence: data.confidence ?? null,
    inputText: inputText.trim(),
    inputMode: data.input_mode || 'text',
    detectedLanguage: data.detected_language || 'te',
    sensitiveWarning: Boolean(data.sensitive_warning),
    scenarioId: data.scenario_id,
    urgency: data.urgency,
    category: data.category,
    explanation: data.explanation,
    verifiedInfo: data.verified_info,
    warningSigns: data.warning_signs,
    clarificationQuestions: Array.isArray(data.clarification_questions)
      ? data.clarification_questions
      : [],
    actions: Array.isArray(data.actions) ? data.actions : [],
    officialLinks: Array.isArray(data.official_links)
      ? data.official_links
      : DEFAULT_OFFICIAL_LINKS,
    similarCases: Array.isArray(data.similar_cases) ? data.similar_cases : [],
    disclaimer: data.disclaimer,
  };
}

function normalizeOfflineMock(mock, mode) {
  const teQs = mock.clarificationQuestions?.te || [];
  const enQs = mock.clarificationQuestions?.en || [];
  const interactiveQs = teQs.map((qText, idx) => ({
    id: `offline-q-${idx}`,
    question: { te: qText, en: enQs[idx] || qText },
    risk_if_yes: 'high',
    followup_action: null,
  }));

  return {
    ...mock,
    caseId: null,
    inputMode: mode,
    provider: 'browser-offline-fallback',
    clarificationQuestions: interactiveQs,
    officialLinks: DEFAULT_OFFICIAL_LINKS,
    similarCases: [],
  };
}

export function AlertMitraProvider({ children }) {
  const [language, setLanguage] = useState('te');
  const [selectedVoice, setSelectedVoice] = useState('kavitha');
  const [voiceOptions, setVoiceOptions] = useState(DEFAULT_VOICES);
  const [draftText, setDraftText] = useState('');
  const [interviewFacts, setInterviewFacts] = useState({});
  const [scamDetails, setScamDetails] = useState({
    channel: '',
    incident_when: '',
    suspected_phone: '',
    suspected_email: '',
    suspicious_url: '',
    message_text: '',
    scammer_questions: '',
    financial_loss_amount: '',
    transaction_ref: '',
    actions_taken: '',
    notes: '',
  });
  const [inputMode, setInputMode] = useState('text');
  const [currentAnalysis, setCurrentAnalysis] = useState(null);
  const [indicatorAnalysis, setIndicatorAnalysis] = useState(null);
  const [incidentAssessment, setIncidentAssessment] = useState(null);
  const [complaintData, setComplaintData] = useState(null);
  const [clarificationAnswers, setClarificationAnswers] = useState({});
  const [extraNote, setExtraNote] = useState('');
  const [clarificationSummary, setClarificationSummary] = useState(null);
  const [clarificationTips, setClarificationTips] = useState(null);
  const [clarificationSensitive, setClarificationSensitive] = useState(false);
  const [isClarifying, setIsClarifying] = useState(false);
  const [checkedIds, setCheckedIds] = useState({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [backendStatus, setBackendStatus] = useState('checking');
  const [backendInfo, setBackendInfo] = useState(null);
  const [history, setHistory] = useState([]);
  const [savedCases, setSavedCases] = useState([]);

  const refreshSavedCases = useCallback(async () => {
    try {
      const res = await getSavedCasesApi(12);
      setSavedCases(Array.isArray(res.items) ? res.items : []);
    } catch {
      // Keep current list if backend offline
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    let active = true;
    checkBackendHealth()
      .then((info) => {
        if (!active) return;
        setBackendStatus('connected');
        setBackendInfo(info);
        refreshSavedCases();
        getVoiceOptionsApi()
          .then((v) => {
            if (active && Array.isArray(v.voices) && v.voices.length > 0) {
              setVoiceOptions(v.voices);
            }
          })
          .catch(() => {});
      })
      .catch(() => {
        if (!active) return;
        setBackendStatus('offline');
        setBackendInfo(null);
      });
    return () => {
      active = false;
    };
  }, [refreshSavedCases]);

  const t = translations[language];

  const runAnalysis = useCallback(async (text, mode = 'text') => {
    const cleaned = text.trim();
    if (!cleaned) return null;

    setIsAnalyzing(true);
    let result;

    try {
      const apiData = await analyzeSituationApi({
        text: cleaned,
        language,
        inputMode: mode,
      });
      result = normalizeBackendResponse(apiData, cleaned);
      setBackendStatus('connected');
      refreshSavedCases();
    } catch {
      const mock = analyzeMockInput(cleaned);
      result = normalizeOfflineMock(mock, mode);
      setBackendStatus('offline');
    } finally {
      setIsAnalyzing(false);
    }

    setCurrentAnalysis(result);
    setDraftText(cleaned);
    setInputMode(mode);
    setClarificationAnswers({});
    setExtraNote('');
    setClarificationSummary(null);
    setClarificationTips(null);
    setClarificationSensitive(false);
    setCheckedIds({});

    setHistory((prev) =>
      [
        {
          id: result.id,
          timestamp: result.timestamp,
          scenarioId: result.scenarioId,
          urgency: result.urgency,
          category: result.category,
          inputPreview:
            cleaned.length > 90 ? `${cleaned.slice(0, 90)}...` : cleaned,
          fullResult: result,
        },
        ...prev,
      ].slice(0, 10)
    );

    return result;
  }, [language, refreshSavedCases]);

  const setQuestionAnswer = useCallback((questionId, value) => {
    setClarificationAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  const submitClarification = useCallback(async () => {
    if (!currentAnalysis) return null;
    setIsClarifying(true);
    try {
      const updated = await clarifySituationApi({
        scenarioId: currentAnalysis.scenarioId,
        caseId: currentAnalysis.caseId,
        answers: clarificationAnswers,
        extraNote,
        language,
      });
      setCurrentAnalysis((prev) =>
        prev
          ? {
              ...prev,
              urgency: updated.urgency,
              actions: updated.actions,
              officialLinks: updated.official_links,
              isMock: updated.is_mock ?? prev.isMock,
              provider: updated.provider || prev.provider,
            }
          : prev
      );
      setClarificationSummary(updated.summary);
      setClarificationTips(updated.followup_tips || null);
      setClarificationSensitive(Boolean(updated.sensitive_warning));
      setCheckedIds({});
      refreshSavedCases();
      return updated;
    } catch {
      const combined = [
        ...Object.values(clarificationAnswers),
        extraNote,
      ]
        .join(' ')
        .toLowerCase();
      const hasRisk =
        /yes|avunu|shared|clicked|installed|paid|sent|cut|debited|అవును|చేశాను|కట్|పంపాను|పోయింది|నొక్కాను/.test(
          combined
        );
      setClarificationSummary({
        te: hasRisk
          ? 'భయపడకండి — మీ జవాబుల ప్రకారం ఇది చాలా జాగ్రత్తగా ఉండాల్సిన పరిస్థితి. దయచేసి వెంటనే మీ బ్యాంక్ అధికారిక నంబర్‌కు కాల్ చేసి, అవసరమైతే 1930 లేదా cybercrime.gov.in లో ఫిర్యాదు చేయండి.'
          : 'మీ జవాబులకు ధన్యవాదాలు! ప్రస్తుతానికి అప్రమత్తంగా ఉండి కింది సులభమైన భద్రతా చర్యలను అనుసరించండి.',
        en: hasRisk
          ? 'Stay calm — based on your answers, urgent caution is recommended. Please contact your bank officially and use 1930 or cybercrime.gov.in if needed.'
          : 'Thank you for sharing! Stay cautious and follow the simple safety steps below.',
      });
      setClarificationTips(null);
      if (hasRisk) {
        setCurrentAnalysis((prev) => (prev ? { ...prev, urgency: 'high' } : prev));
      }
      return null;
    } finally {
      setIsClarifying(false);
    }
  }, [currentAnalysis, clarificationAnswers, extraNote, language, refreshSavedCases]);

  const runIncidentAssessment = useCallback(async (overrideDesc = '') => {
    try {
      const res = await assessIncidentApi({
        description: overrideDesc || draftText || scamDetails.message_text || '',
        interview_facts: interviewFacts || {},
        scam_details: scamDetails || {},
        language,
      });
      setIncidentAssessment(res);
      if (res.indicator_analysis) {
        setIndicatorAnalysis(res.indicator_analysis);
      }
      return res;
    } catch {
      return null;
    }
  }, [draftText, scamDetails, interviewFacts, language]);

  const toggleChecklistItem = useCallback((itemId) => {
    setCheckedIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }, []);

  const resetChecklist = useCallback(() => setCheckedIds({}), []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    setSavedCases([]);
    try {
      await clearHistoryApi();
    } catch {
      // Ignore if backend is offline
    }
  }, []);

  const selectHistoryItem = useCallback((entry) => {
    setCurrentAnalysis(entry.fullResult);
    setDraftText(entry.fullResult.inputText);
    setClarificationAnswers({});
    setExtraNote('');
    setClarificationSummary(null);
    setClarificationTips(null);
    setCheckedIds({});
  }, []);

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      selectedVoice,
      setSelectedVoice,
      voiceOptions,
      t,
      isDemoMode: currentAnalysis ? currentAnalysis.isMock : true,
      backendStatus,
      backendInfo,
      isAnalyzing,
      isClarifying,
      draftText,
      setDraftText,
      interviewFacts,
      setInterviewFacts,
      scamDetails,
      setScamDetails,
      inputMode,
      setInputMode,
      currentAnalysis,
      setCurrentAnalysis,
      indicatorAnalysis,
      setIndicatorAnalysis,
      incidentAssessment,
      setIncidentAssessment,
      complaintData,
      setComplaintData,
      runIncidentAssessment,
      runAnalysis,
      clarificationAnswers,
      setQuestionAnswer,
      extraNote,
      setExtraNote,
      clarificationSummary,
      clarificationTips,
      clarificationSensitive,
      submitClarification,
      checkedIds,
      toggleChecklistItem,
      resetChecklist,
      history,
      savedCases,
      refreshSavedCases,
      clearHistory,
      selectHistoryItem,
    }),
    [
      language,
      selectedVoice,
      voiceOptions,
      t,
      currentAnalysis,
      backendStatus,
      backendInfo,
      isAnalyzing,
      isClarifying,
      draftText,
      interviewFacts,
      scamDetails,
      inputMode,
      indicatorAnalysis,
      incidentAssessment,
      complaintData,
      runIncidentAssessment,
      runAnalysis,
      clarificationAnswers,
      setQuestionAnswer,
      extraNote,
      clarificationSummary,
      clarificationTips,
      clarificationSensitive,
      submitClarification,
      checkedIds,
      toggleChecklistItem,
      resetChecklist,
      history,
      savedCases,
      refreshSavedCases,
      clearHistory,
      selectHistoryItem,
    ]
  );

  return (
    <AlertMitraContext.Provider value={value}>
      {children}
    </AlertMitraContext.Provider>
  );
}

export function useAlertMitra() {
  const ctx = useContext(AlertMitraContext);
  if (!ctx) {
    throw new Error('useAlertMitra must be used inside AlertMitraProvider');
  }
  return ctx;
}
