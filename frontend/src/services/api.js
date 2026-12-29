/* ======================================================================
   AlertMitra AI — Frontend API Client
   ----------------------------------------------------------------------
   ONLY talks to our own FastAPI backend.
   NEVER put Sarvam AI or LLM API keys anywhere in frontend code!
   ====================================================================== */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const DEFAULT_TIMEOUT_MS = 20000;
const AI_TIMEOUT_MS = 35000;
const UPLOAD_TIMEOUT_MS = 65000;

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkBackendHealth() {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/health`, {}, 8000);
  if (!response.ok) {
    throw new Error(`Health check failed (${response.status})`);
  }
  return response.json();
}

export async function analyzeSituationApi({ text, language, inputMode }) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/analyze`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        language,
        input_mode: inputMode,
      }),
    },
    AI_TIMEOUT_MS
  );

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(errorBody || `API error (${response.status})`);
  }

  return response.json();
}

export async function clarifySituationApi({
  scenarioId,
  caseId = null,
  answers,
  extraNote = '',
  language = 'te',
}) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/clarify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scenario_id: scenarioId,
        case_id: caseId,
        answers,
        extra_note: extraNote,
        language,
      }),
    },
    AI_TIMEOUT_MS
  );

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(errorBody || `Clarify error (${response.status})`);
  }

  return response.json();
}

export async function transcribeAudioApi({ audioBlob, language }) {
  const formData = new FormData();
  formData.append('file', audioBlob, 'recording.webm');
  formData.append('language', language);

  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/voice/transcribe`,
    {
      method: 'POST',
      body: formData,
    },
    UPLOAD_TIMEOUT_MS
  );

  if (!response.ok) {
    throw new Error(`Transcription error (${response.status})`);
  }

  return response.json();
}

export async function speakTextApi({
  text,
  language,
  speaker = 'kavitha',
  pace = 0.94,
}) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/voice/speak`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language, speaker, pace }),
    },
    UPLOAD_TIMEOUT_MS
  );

  if (!response.ok) {
    throw new Error(`Speech synthesis error (${response.status})`);
  }

  return response.json();
}

export async function getVoiceOptionsApi() {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/voice/options`);
  if (!response.ok) {
    throw new Error(`Voice options failed (${response.status})`);
  }
  return response.json();
}

export async function getSavedCasesApi(limit = 12) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/cases?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`Saved cases fetch failed (${response.status})`);
  }
  return response.json();
}

export async function voteCaseHelpfulApi(caseId) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/cases/${caseId}/helpful`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error(`Vote failed (${response.status})`);
  }
  return response.json();
}

export async function startInterviewApi({ initialText = '', language = 'te' }) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/interview/start`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initial_text: initialText,
        language,
      }),
    },
    AI_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Interview start failed (${response.status})`);
  }
  return response.json();
}

export async function advanceInterviewApi({
  state,
  answer = '',
  language = 'te',
  skip = false,
}) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/interview/answer`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, answer, language, skip }),
    },
    AI_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Interview answer failed (${response.status})`);
  }
  return response.json();
}

export async function saveIncidentApi(payload) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/incidents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(errorBody || `Save incident failed (${response.status})`);
  }
  return response.json();
}

export async function getIncidentsApi(limit = 20) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/incidents?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`Load incidents failed (${response.status})`);
  }
  return response.json();
}

export async function deleteIncidentApi(incidentId) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/incidents/${incidentId}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`Delete incident failed (${response.status})`);
  }
  return response.json();
}

export async function deleteAllIncidentsApi() {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/incidents`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`Delete all incidents failed (${response.status})`);
  }
  return response.json();
}

export async function analyzeIndicatorsApi(payload) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/indicators/analyze`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Indicator analysis failed (${response.status})`);
  }
  return response.json();
}

export async function assessIncidentApi(payload) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/incident/assess`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    AI_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Incident assessment failed (${response.status})`);
  }
  return response.json();
}

export async function generateComplaintApi(payload) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/complaint/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Complaint generation failed (${response.status})`);
  }
  return response.json();
}

export async function getReportingGuideApi(recommendedId = 'financial_fraud_1930') {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/reporting/guide`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recommended_id: recommendedId }),
  });
  if (!response.ok) {
    throw new Error(`Reporting guide failed (${response.status})`);
  }
  return response.json();
}

export async function getDatasetOverviewApi(limit = 40) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/dataset/overview?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`Dataset overview failed (${response.status})`);
  }
  return response.json();
}

export async function importDatasetCsvApi({ csvText, sourceName }) {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/dataset/import`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv_text: csvText, source_name: sourceName }),
    },
    AI_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Dataset import failed (${response.status})`);
  }
  return response.json();
}

export async function syncPublicFeedsApi() {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/dataset/sync-public-feeds`,
    {
      method: 'POST',
    },
    UPLOAD_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Feed sync failed (${response.status})`);
  }
  return response.json();
}

export async function getMlStatusApi() {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/ml/status`);
  if (!response.ok) {
    throw new Error(`ML status failed (${response.status})`);
  }
  return response.json();
}

export async function extractImageTextApi(file) {
  const formData = new FormData();
  formData.append('file', file);
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/indicators/extract-image`,
    {
      method: 'POST',
      body: formData,
    },
    UPLOAD_TIMEOUT_MS
  );
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(errText || `Screenshot OCR failed (${response.status})`);
  }
  return response.json();
}

export async function getHistoryApi(limit = 10) {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/history?limit=${limit}`);
  if (!response.ok) {
    throw new Error(`History fetch failed (${response.status})`);
  }
  return response.json();
}

export async function clearHistoryApi() {
  const response = await fetchWithTimeout(`${API_BASE_URL}/api/history`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(`History clear failed (${response.status})`);
  }
  return response.json();
}
