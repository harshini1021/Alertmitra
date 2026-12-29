// Bilingual UI copy for AlertMitra AI (Telugu-first, English supported)

export const translations = {
  te: {
    brandName: 'AlertMitra AI',
    tagline: 'మీ గొంతు. మీ భద్రత. మీ డిజిటల్ కవచం.',
    demoBannerPrefix: 'AlertMitra AI:',
    demoBannerText:
      'మాడ్యులర్ AI ఏజెంట్ & జ్ఞాన నిధి సిద్ధంగా ఉన్నాయి. రియల్ LLM / Sarvam వాయిస్ కోసం backend/.env లో మీ API కీస్ జోడించవచ్చు (లేకపోతే స్పష్టమైన డెమో/బ్రౌజర్ ప్రివ్యూ మోడ్ పనిచేస్తుంది).',
    nav: {
      home: 'హోమ్',
      assistant: 'వాయిస్ సహాయకుడు',
      results: 'విశ్లేషణ',
      checklist: 'చర్యల జాబితా',
      report: 'నివేదిక సారాంశం',
      emergency: 'అత్యవసర సహాయం',
      about: 'గురించి',
    },
    home: {
      heroBadge: 'తెలుగు & ఇంగ్లీష్ డిజిటల్ భద్రతా సహాయకుడు',
      heroTitle: 'అనుమానాస్పద కాల్, మెసేజ్ లేదా డబ్బు కట్ అయిందా?',
      heroDesc:
        'మీ సమస్యను తెలుగులో లేదా ఇంగ్లీష్‌లో మాట్లాడి లేదా టైప్ చేసి చెప్పండి. AlertMitra AI పరిస్థితిని అర్థం చేసుకుని, సురక్షితమైన తదుపరి చర్యలను దశలవారీగా చూపుతుంది.',
      startVoice: 'మాట్లాడి సహాయం పొందండి',
      typeInstead: 'టైప్ చేసి అడగండి',
      emergencyBtn: 'అత్యవసర సహాయం (1930)',
      micLabel: 'మైక్‌పై నొక్కి మాట్లాడండి',
      micSub: 'తెలుగు లేదా ఇంగ్లీష్',
      scenariosTitle: 'AlertMitra ప్రస్తుతం సహాయం చేసే ప్రధాన పరిస్థితులు',
      scenariosSub:
        'మీకు దగ్గరగా ఉన్న పరిస్థితిని ఎంచుకోండి లేదా వాయిస్ సహాయకుడిని తెరవండి.',
      tryScenario: 'ఈ ఉదాహరణను ప్రయత్నించండి',
      howTitle: 'ఇది ఎలా పని చేస్తుంది?',
      steps: [
        {
          title: '1. మీ సమస్య చెప్పండి',
          desc: 'తెలుగు లేదా ఇంగ్లీష్‌లో మైక్ ద్వారా మాట్లాడండి లేదా టెక్స్ట్ టైప్ చేయండి.',
        },
        {
          title: '2. సరిచూసి సవరించండి',
          desc: 'గుర్తించిన టెక్స్ట్‌ను పరిశీలించి, OTP లేదా PIN లేకుండా సవరించండి.',
        },
        {
          title: '3. స్పష్టమైన విశ్లేషణ',
          desc: 'సాధ్యమయ్యే మోస రకం, అత్యవసరత మరియు హెచ్చరిక సంకేతాలను చూడండి.',
        },
        {
          title: '4. సురక్షిత చర్యల జాబితా',
          desc: 'దశలవారీగా ఏం చేయాలో చెక్‌లిస్ట్ మరియు నివేదిక సారాంశాన్ని పొందండి.',
        },
      ],
      safetyNoteTitle: 'మీ భద్రత మా మొదటి ప్రాధాన్యత',
      safetyNoteBody:
        'OTP, UPI PIN, పాస్‌వర్డ్, పూర్తి కార్డ్ నంబర్ లేదా స్క్రీన్-షేరింగ్ కోడ్‌లను ఎప్పుడూ షేర్ చేయవద్దు. AlertMitra వీటిని ఎప్పుడూ అడగదు.',
    },
    scenarios: {
      bank_call: {
        title: 'అనుమానాస్పద బ్యాంక్ కాల్',
        short:
          'బ్యాంక్ ఉద్యోగి అని చెప్పుకుంటూ OTP, UPI PIN, పాస్‌వర్డ్ లేదా రహస్య వివరాలు అడుగుతున్నారా?',
        samplePrompt:
          'బ్యాంక్ నుండి మాట్లాడుతున్నామని ఒకరు ఫోన్ చేసి నా అకౌంట్ బ్లాక్ అవుతుందని, OTP చెప్పమని అడుగుతున్నారు.',
      },
      money_debited: {
        title: 'అనుమతి లేకుండా డబ్బు కట్ అయింది',
        short:
          'మీ అనుమతి లేకుండా బ్యాంక్ ఖాతా లేదా UPI నుండి డబ్బులు కట్ అయినట్టు మెసేజ్ వచ్చిందా?',
        samplePrompt:
          'నా అనుమతి లేకుండా నా UPI నుండి 12,000 రూపాయలు కట్ అయినట్టు ఇప్పుడే SMS వచ్చింది. నేను ఏమి చేయాలి?',
      },
      suspicious_message: {
        title: 'అనుమానాస్పద మెసేజ్ లేదా లింక్',
        short:
          'నకిలీ KYC అప్‌డేట్, కరెంట్ కట్ హెచ్చరిక, బహుమతి మెసేజ్ లేదా తెలియని లింక్ వచ్చిందా?',
        samplePrompt:
          'మీ KYC అప్‌డేట్ చేయకపోతే కరెంట్ మరియు బ్యాంక్ ఖాతా ఆగిపోతుంది అని లింక్‌తో ఒక SMS వచ్చింది.',
      },
    },
    assistant: {
      title: 'వాయిస్ & టెక్స్ట్ సహాయకుడు',
      subtitle:
        'తెలుగు లేదా ఇంగ్లీష్‌లో మీ పరిస్థితిని వివరించండి. OTP, UPI PIN, పాస్‌వర్డ్ వంటి రహస్య వివరాలను ఎప్పుడూ చెప్పకండి.',
      tapToRecord: 'మాట్లాడటానికి నొక్కండి',
      stopRecording: 'రికార్డింగ్ ఆపండి',
      recordingActive: 'వింటోంది... మీ సమస్యను స్పష్టంగా చెప్పండి',
      voicePreviewNote:
        'బ్రౌజర్ రికార్డింగ్ పనిచేస్తుంది! Phase 6లో Sarvam AI Saaras మీ తెలుగు/ఇంగ్లీష్ ఆడియోను ఖచ్చితమైన టెక్స్ట్‌గా మారుస్తుంది.',
      textLabel: 'మీ సమస్యను ఇక్కడ సరిచూడండి లేదా టైప్ చేయండి',
      textPlaceholder:
        'ఉదాహరణ: "ఒకరు బ్యాంక్ అధికారి అని ఫోన్ చేసి నా OTP అడుగుతున్నారు..."',
      analyzeBtn: 'విశ్లేషణ చూడండి',
      clearBtn: 'క్లియర్ చేయండి',
      sampleTitle: 'త్వరిత ఉదాహరణలు (పరీక్షించడానికి)',
      historyTitle: 'ఇటీవలి సెషన్ చరిత్ర (సురక్షితమైన, నాన్-సెన్సిటివ్)',
      historyEmpty: 'ఈ సెషన్‌లో ఇంకా ఎలాంటి విశ్లేషణలు లేవు.',
      clearHistory: 'చరిత్రను తొలగించండి',
      privacyReminder:
        'గోప్యతా సూచన: చరిత్ర మీ బ్రౌజర్ మెమరీలో మాత్రమే తాత్కాలికంగా ఉంటుంది. వ్యక్తిగత లేదా బ్యాంకింగ్ వివరాలు సేవ్ చేయబడవు.',
      sensitiveWarningTitle: 'భద్రతా హెచ్చరిక: రహస్య సమాచారం కనిపించింది',
      sensitiveWarningBody:
        'మీ టెక్స్ట్‌లో OTP, PIN, పాస్‌వర్డ్ లేదా కార్డ్ నంబర్ లాంటి వివరాలు ఉన్నట్టుగా అనిపిస్తోంది. దయచేసి విశ్లేషించే ముందు వాటిని తొలగించండి.',
      audioPlayback: 'రికార్డ్ చేసిన ఆడియో వినండి',
      emptyError: 'దయచేసి విశ్లేషించే ముందు మీ సమస్యను టైప్ చేయండి లేదా ఉదాహరణను ఎంచుకోండి.',
    },
    results: {
      title: 'AI విశ్లేషణ మరియు ఫలితాలు',
      subtitle: 'మీ పరిస్థితి ఆధారంగా సాధ్యమయ్యే ప్రమాద సంకేతాలు మరియు తదుపరి సూచనలు.',
      noResultTitle: 'ఇంకా విశ్లేషణ ఏదీ లేదు',
      noResultBody: 'మొదట వాయిస్ సహాయకుడి పేజీకి వెళ్లి మీ సమస్యను చెప్పండి లేదా టైప్ చేయండి.',
      goToAssistant: 'వాయిస్ సహాయకుడికి వెళ్లండి',
      categoryLabel: 'సాధ్యమయ్యే మోస రకం',
      urgencyLabel: 'అత్యవసర స్థాయి',
      urgencyHigh: 'చాలా అత్యవసరం (తక్షణం స్పందించండి)',
      urgencyMedium: 'జాగ్రత్త అవసరం (ముందుగా పరిశీలించండి)',
      urgencyLow: 'సాధారణ అవగాహన',
      readAloud: 'వాయిస్‌లో వినండి (డెమో)',
      stopAudio: 'వాయిస్ ఆపండి',
      verifiedBadge: 'ధృవీకరించిన అధికారిక భద్రతా సమాచారం',
      aiBadge: 'AI వివరణ (స్థానిక డెమో ప్రివ్యూ)',
      warningSignsTitle: 'గమనించాల్సిన హెచ్చరిక సంకేతాలు',
      clarifyTitle: 'మీ పరిస్థితిని ఇంకా బాగా అర్థం చేసుకోవడానికి సురక్షిత ప్రశ్నలు',
      clarifyNote: 'ఈ ప్రశ్నలకు ఎప్పుడూ OTP, PIN, పాస్‌వర్డ్ లేదా పూర్తి కార్డ్ నంబర్ అవసరం లేదు.',
      nextStepsBtn: 'చర్యల జాబితా తెరవండి',
      reportBtn: 'నివేదిక సారాంశం చూడండి',
      disclaimerShort:
        'గమనిక: సరైన ధృవీకరణ లేకుండా ఏదైనా కాల్ లేదా మెసేజ్ ఖచ్చితంగా నిజమా లేదా మోసమా అని AlertMitra నిర్ధారించదు. ఇది అధికారిక ప్రభుత్వ సేవ కాదు.',
    },
    checklist: {
      title: 'దశలవారీ చర్యల జాబితా',
      subtitle: 'మీరు పూర్తి చేసిన ప్రతి దశను టిక్ చేసి ట్రాక్ చేయండి.',
      progressLabel: 'పూర్తయిన దశలు',
      resetBtn: 'మళ్ళీ రీసెట్ చేయండి',
      officialTipTitle: 'అధికారిక ఫిర్యాదు మార్గాలు (భారతదేశం)',
      officialTipBody:
        'ఆర్థిక సైబర్ మోసం అనుమానం ఉన్నప్పుడు మీ బ్యాంక్/UPI యాప్ యొక్క అధికారిక కస్టమర్ కేర్‌ను వెంటనే సంప్రదించండి మరియు నేషనల్ సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930 లేదా https://cybercrime.gov.in ద్వారా ఫిర్యాదు చేయండి.',
      neverDoTitle: 'ఎప్పుడూ చేయకూడనివి',
      neverDoItems: [
        'OTP, UPI PIN, ATM PIN, CVV లేదా పాస్‌వర్డ్ ఎవరికీ చెప్పకండి.',
        'తెలియని వ్యక్తులు చెప్పిన యాప్‌లు (AnyDesk, TeamViewer వంటి రిమోట్ యాక్సెస్ యాప్‌లు) ఇన్‌స్టాల్ చేయకండి.',
        'SMS/WhatsAppలో వచ్చిన అనుమానాస్పద లింక్‌లను క్లిక్ చేసి వివరాలు నమోదు చేయకండి.',
        'డబ్బు వాపసు ఇప్పిస్తామని చెప్పే నకిలీ వ్యక్తులకు ఫీజు లేదా మరొక చెల్లింపు చేయకండి.',
      ],
    },
    report: {
      title: 'నివేదిక సారాంశం',
      subtitle:
        'మీ బ్యాంక్ లేదా అధికారిక సైబర్ క్రైమ్ పోర్టల్‌లో ఫిర్యాదు చేసేటప్పుడు ఉపయోగపడే నాన్-సెన్సిటివ్ సారాంశం.',
      copyBtn: 'సారాంశాన్ని కాపీ చేయండి',
      copiedBtn: 'కాపీ అయింది!',
      printBtn: 'ప్రింట్ / PDFగా సేవ్ చేయండి',
      dateLabel: 'సారాంశం తేదీ',
      scenarioLabel: 'సాధ్యమయ్యే వర్గం',
      urgencyLabel: 'అత్యవసరత',
      userDescLabel: 'సమస్య వివరణ (సెన్సిటివ్ వివరాలు లేకుండా)',
      actionsDoneLabel: 'ఇప్పటివరకు పూర్తి చేసిన చర్యలు',
      officialNextLabel: 'అధికారిక ఫిర్యాదు వివరాలు (మీరు స్వయంగా చేయాలి)',
      autoNotice:
        'AlertMitra మీ తరపున బ్యాంక్, పోలీస్ లేదా ప్రభుత్వ విభాగాలను స్వయంగా సంప్రదించదు. దయచేసి అధికారిక ఛానెళ్ల ద్వారా మీరే ఫిర్యాదు చేయండి.',
      manualFieldsTitle: 'ఫిర్యాదు చేసేముందు మీ వద్ద ఉంచుకోవాల్సిన వివరాలు (ఇక్కడ టైప్ చేయకండి)',
      manualFields: [
        'లావాదేవీ తేదీ, సమయం మరియు మొత్తం (SMS / బ్యాంక్ స్టేట్‌మెంట్ నుండి)',
        'UTR / ట్రాన్సాక్షన్ రిఫరెన్స్ నంబర్',
        'అనుమానాస్పద ఫోన్ నంబర్ లేదా SMS / లింక్ స్క్రీన్‌షాట్',
        'మీ బ్యాంక్ లేదా UPI ప్రొవైడర్ యొక్క అధికారిక ఫిర్యాదు నంబర్ / టికెట్ ఐడి',
      ],
    },
    emergency: {
      title: 'అత్యవసర సహాయం',
      subtitle:
        'ఆర్థిక సైబర్ మోసం జరిగిందని అనుమానిస్తే, వీలైనంత త్వరగా అధికారిక ఛానెళ్ల ద్వారా స్పందించండి.',
      helplineTitle: 'నేషనల్ సైబర్ క్రైమ్ హెల్ప్‌లైన్ (భారతదేశం)',
      helplineNum: '1930',
      helplineDesc:
        'డబ్బులు కట్ అయిన వెంటనే 1930 కు కాల్ చేయండి. సమయానికి ఫిర్యాదు చేయడం సహాయపడుతుంది (అయితే డబ్బు తిరిగి వస్తుందని ఎవరూ హామీ ఇవ్వలేరు).',
      callNowBtn: '1930 కు కాల్ చేయండి',
      portalTitle: 'నేషనల్ సైబర్ క్రైమ్ రిపోర్టింగ్ పోర్టల్',
      portalUrl: 'https://cybercrime.gov.in',
      portalDesc:
        'ఆన్‌లైన్ సైబర్ మోసాలను అధికారిక భారత ప్రభుత్వ పోర్టల్‌లో నమోదు చేయవచ్చు.',
      openPortalBtn: 'cybercrime.gov.in తెరవండి',
      bankCardTitle: 'మీ బ్యాంక్ లేదా UPI యాప్‌ను ఎలా సంప్రదించాలి?',
      bankSteps: [
        'మీ ATM/డెబిట్ కార్డ్ వెనుక ఉన్న లేదా మీ బ్యాంక్ అధికారిక వెబ్‌సైట్‌లోని కస్టమర్ కేర్ నంబర్‌నే ఉపయోగించండి.',
        'Google సెర్చ్ లేదా SMSలలో కనిపించే అపరిచిత "కస్టమర్ కేర్" నంబర్లను నమ్మకండి.',
        'UPI యాప్‌లో (PhonePe, GPay, Paytm, BHIM) నేరుగా ఆ లావాదేవీపై నొక్కి అధికారికంగా "Report Issue" చేయండి.',
        'అవసరమైతే కార్డ్/నెట్‌బ్యాంకింగ్‌ను మీ అధికారిక బ్యాంక్ యాప్ ద్వారా తాత్కాలికంగా బ్లాక్ చేయండి.',
      ],
      noAutoNote:
        'AlertMitra AI స్వయంగా ఎవరికీ కాల్ చేయదు లేదా ఫిర్యాదు పంపదు. పై అధికారిక మార్గాల ద్వారా మీరే సంప్రదించాలి.',
    },
    about: {
      title: 'AlertMitra AI గురించి',
      subtitle: 'మీ గొంతు. మీ భద్రత. మీ డిజిటల్ కవచం.',
      missionTitle: 'మా లక్ష్యం',
      missionBody:
        'AlertMitra AI అనేది తెలుగు మరియు ఇంగ్లీష్‌లో అందుబాటులో ఉన్న డిజిటల్ మోస అవగాహన సహాయకుడు. పౌరులు అనుమానాస్పద కాల్స్, అనధికార డబ్బు కటింగ్ లేదా నకిలీ మెసేజ్‌లను సులభంగా అర్థం చేసుకుని, సురక్షితమైన నిర్ణయాలు తీసుకోవడానికి సహాయపడటమే మా ఉద్దేశ్యం.',
      archTitle: 'సాంకేతిక నిర్మాణం (రోడ్‌మ్యాప్)',
      archItems: [
        'Frontend: React.js + Vite (మొబైల్ & కంప్యూటర్ ఫ్రెండ్లీ)',
        'Backend: Python + FastAPI (Phase 3)',
        'AI Agent: మాడ్యులర్ విశ్లేషణ, వర్గీకరణ మరియు జ్ఞాన నిధి (Phase 4 & 5)',
        'Voice AI: Sarvam AI Saaras (STT) & Bulbul (TTS) (Phase 6)',
        'Database: నాన్-సెన్సిటివ్ యాప్ డేటా కోసం మాత్రమే SQLite',
      ],
      disclaimerTitle: 'ముఖ్యమైన ప్రకటన (Disclaimer)',
      disclaimerBody:
        'AlertMitra AI అనేది అవగాహన మరియు మార్గదర్శక సహాయకుడు మాత్రమే. ఇది అధికారిక ప్రభుత్వ సేవ, పోలీస్ విభాగం లేదా బ్యాంక్ సేవ కాదు. సరైన ధృవీకరణ లేకుండా ఏ కాల్ లేదా మెసేజ్‌ను ఖచ్చితంగా నిజం లేదా మోసం అని నిర్ధారించదు, అలాగే కోల్పోయిన డబ్బు తిరిగి వస్తుందని హామీ ఇవ్వదు.',
    },
    footer: {
      disclaimer:
        'అస్వీకరణ: AlertMitra AI ఒక మార్గదర్శక సహాయకుడు మాత్రమే — అధికారిక ప్రభుత్వ, బ్యాంక్ లేదా పోలీస్ సేవ కాదు. అత్యవసర ఆర్థిక సైబర్ మోసం కోసం 1930 లేదా cybercrime.gov.in ఉపయోగించండి.',
      quickEmergency: 'అత్యవసర సైబర్ హెల్ప్‌లైన్',
      neverShare: 'OTP • UPI PIN • పాస్‌వర్డ్ • CVV ఎప్పుడూ షేర్ చేయవద్దు',
    },
  },

  en: {
    brandName: 'AlertMitra AI',
    tagline: 'Your Voice. Your Safety. Your Digital Shield.',
    demoBannerPrefix: 'AlertMitra AI:',
    demoBannerText:
      'Modular AI Agent & Knowledge Base are live. Add your API keys in backend/.env to enable real LLM & Sarvam voice (otherwise clearly labeled fallback/browser preview runs).',
    nav: {
      home: 'Home',
      assistant: 'Voice Assistant',
      results: 'Analysis',
      checklist: 'Checklist',
      report: 'Report Summary',
      emergency: 'Emergency Help',
      about: 'About',
    },
    home: {
      heroBadge: 'Telugu & English Digital Safety Assistant',
      heroTitle: 'Received a suspicious call, link, or unexpected debit?',
      heroDesc:
        'Explain your situation in Telugu or English using your voice or text. AlertMitra AI helps you understand warning signs and shows clear, safe next steps.',
      startVoice: 'Start Voice Assistant',
      typeInstead: 'Type Instead',
      emergencyBtn: 'Emergency Help (1930)',
      micLabel: 'Tap Mic to Speak',
      micSub: 'Telugu or English',
      scenariosTitle: 'Scenarios AlertMitra Supports Today',
      scenariosSub:
        'Choose the situation closest to yours, or open the Voice Assistant to describe it in your own words.',
      tryScenario: 'Try this example',
      howTitle: 'How AlertMitra Helps You',
      steps: [
        {
          title: '1. Share the situation',
          desc: 'Speak in Telugu or English using your microphone, or type it out.',
        },
        {
          title: '2. Review & edit safely',
          desc: 'Double-check your text and remove any sensitive details before analysis.',
        },
        {
          title: '3. Understand the risk',
          desc: 'See the possible fraud category, urgency level, and warning signs.',
        },
        {
          title: '4. Follow safe next steps',
          desc: 'Use an interactive action checklist and generate a clean report summary.',
        },
      ],
      safetyNoteTitle: 'Your Safety Comes First',
      safetyNoteBody:
        'Never share OTPs, UPI PINs, passwords, full card numbers, or remote-access codes. AlertMitra will never ask for them.',
    },
    scenarios: {
      bank_call: {
        title: 'Suspicious Bank Call',
        short:
          'Someone claims to be a bank employee and asks for OTP, UPI PIN, password, or confidential details.',
        samplePrompt:
          'Someone called claiming to be from my bank saying my account will be blocked and asked me to share my OTP immediately.',
      },
      money_debited: {
        title: 'Money Debited Without Permission',
        short:
          'You noticed an unexpected bank account or UPI transaction that you did not approve.',
        samplePrompt:
          'I just got an SMS that Rs 12,000 was debited from my UPI account without my permission. What should I do right now?',
      },
      suspicious_message: {
        title: 'Suspicious Message or Link',
        short:
          'Fake KYC update, electricity disconnection warning, prize message, or an unfamiliar link.',
        samplePrompt:
          'I received an SMS with a link saying my KYC is expired and my electricity connection and bank account will be disconnected today.',
      },
    },
    assistant: {
      title: 'Voice & Text Assistant',
      subtitle:
        'Describe what happened in Telugu or English. Never share OTPs, UPI PINs, passwords, or full card numbers.',
      tapToRecord: 'Tap to Record',
      stopRecording: 'Stop Recording',
      recordingActive: 'Listening... describe your situation clearly',
      voicePreviewNote:
        'Browser microphone recording works! In Phase 6, Sarvam AI Saaras will convert your Telugu/English audio into accurate text.',
      textLabel: 'Review or type your situation',
      textPlaceholder:
        'Example: "Someone called saying they are from my bank and asked for my OTP..."',
      analyzeBtn: 'Analyze Situation',
      clearBtn: 'Clear',
      sampleTitle: 'Quick Examples (for testing)',
      historyTitle: 'Recent Session History (non-sensitive)',
      historyEmpty: 'No analyses in this session yet.',
      clearHistory: 'Clear History',
      privacyReminder:
        'Privacy note: History stays only in temporary session memory. No sensitive personal or banking data is stored.',
      sensitiveWarningTitle: 'Safety Warning: Possible Sensitive Detail Detected',
      sensitiveWarningBody:
        'Your text looks like it may contain an OTP, PIN, password, or card number. Please remove it before analyzing.',
      audioPlayback: 'Listen to your recording',
      emptyError: 'Please describe your situation or pick an example before analyzing.',
    },
    results: {
      title: 'AI Analysis & Results',
      subtitle: 'Possible warning signs, urgency level, and safe guidance based on your input.',
      noResultTitle: 'No analysis yet',
      noResultBody: 'Visit the Voice Assistant page first to speak or type your situation.',
      goToAssistant: 'Go to Voice Assistant',
      categoryLabel: 'Possible Fraud Category',
      urgencyLabel: 'Estimated Urgency',
      urgencyHigh: 'High Urgency (Act promptly via official channels)',
      urgencyMedium: 'Moderate Caution (Verify before acting)',
      urgencyLow: 'General Awareness',
      readAloud: 'Read Aloud (Demo)',
      stopAudio: 'Stop Audio',
      verifiedBadge: 'Verified Official Safety Info',
      aiBadge: 'AI Explanation (Local Demo Preview)',
      warningSignsTitle: 'Possible Warning Signs',
      clarifyTitle: 'Safe Clarification Questions',
      clarifyNote: 'None of these questions ever ask for OTPs, PINs, passwords, or card numbers.',
      nextStepsBtn: 'Open Action Checklist',
      reportBtn: 'View Report Summary',
      disclaimerShort:
        'Note: AlertMitra cannot confirm whether a call or message is definitely genuine or fraudulent without verification. It is not an official government service.',
    },
    checklist: {
      title: 'Step-by-Step Action Checklist',
      subtitle: 'Check off each safe action as you complete it.',
      progressLabel: 'Completed steps',
      resetBtn: 'Reset Checklist',
      officialTipTitle: 'Official Reporting Channels (India)',
      officialTipBody:
        'For suspected financial cyber fraud, contact your bank or payment provider through official channels and report via India’s Cyber Crime Helpline 1930 or https://cybercrime.gov.in.',
      neverDoTitle: 'Never Do These',
      neverDoItems: [
        'Never share OTP, UPI PIN, ATM PIN, CVV, or banking passwords with anyone.',
        'Never install remote-access apps (like AnyDesk or TeamViewer) at a caller’s request.',
        'Never click unfamiliar SMS/WhatsApp links to enter KYC or banking details.',
        'Never pay a "refund fee" or send money to anyone promising to recover lost funds.',
      ],
    },
    report: {
      title: 'Report Summary',
      subtitle:
        'A clean, non-sensitive summary you can keep handy when speaking to your bank or reporting officially.',
      copyBtn: 'Copy Summary',
      copiedBtn: 'Copied!',
      printBtn: 'Print / Save PDF',
      dateLabel: 'Summary Date',
      scenarioLabel: 'Possible Category',
      urgencyLabel: 'Urgency Level',
      userDescLabel: 'Situation Description (no sensitive data)',
      actionsDoneLabel: 'Checklist Actions Completed',
      officialNextLabel: 'Official Reporting Details (user-initiated)',
      autoNotice:
        'AlertMitra never automatically contacts banks, police, or government departments. Please submit reports yourself through official channels.',
      manualFieldsTitle: 'Details to keep ready yourself (do NOT type them here)',
      manualFields: [
        'Transaction date, time, and exact amount (from SMS or bank statement)',
        'UTR / Transaction Reference Number',
        'Suspicious caller phone number or screenshot of the SMS / link',
        'Official bank or UPI complaint ticket / reference ID',
      ],
    },
    emergency: {
      title: 'Emergency Help',
      subtitle:
        'If you suspect financial cyber fraud, act quickly through verified official channels.',
      helplineTitle: 'National Cyber Crime Helpline (India)',
      helplineNum: '1930',
      helplineDesc:
        'Call 1930 promptly after suspected unauthorized financial debit. Quick reporting helps authorities respond — though no recovery can be guaranteed.',
      callNowBtn: 'Call 1930',
      portalTitle: 'National Cyber Crime Reporting Portal',
      portalUrl: 'https://cybercrime.gov.in',
      portalDesc:
        'File suspected cybercrime complaints on the official Government of India portal.',
      openPortalBtn: 'Open cybercrime.gov.in',
      bankCardTitle: 'How to Contact Your Bank or UPI App Safely',
      bankSteps: [
        'Use only the official customer care number printed on the back of your debit/credit card or on your bank’s official website.',
        'Avoid calling random "customer care" numbers found in SMS messages, WhatsApp forwards, or unverified web searches.',
        'Inside your official UPI app (PhonePe, Google Pay, Paytm, BHIM), open the transaction directly and tap "Report Issue / Need Help".',
        'Temporarily block your card or freeze UPI/net banking via your official bank app if unauthorized access is suspected.',
      ],
      noAutoNote:
        'AlertMitra AI does not automatically place calls or file complaints on your behalf. Always initiate contact directly through official channels.',
    },
    about: {
      title: 'About AlertMitra AI',
      subtitle: 'Your Voice. Your Safety. Your Digital Shield.',
      missionTitle: 'Our Mission',
      missionBody:
        'AlertMitra AI is a Telugu-first, bilingual digital fraud awareness assistant built to help citizens recognize suspicious calls, unauthorized debits, and phishing messages — and respond calmly with clear, safe next steps.',
      archTitle: 'Technology Architecture (Roadmap)',
      archItems: [
        'Frontend: React.js + Vite (mobile-first responsive UI)',
        'Backend: Python + FastAPI (Phase 3)',
        'AI Agent: Modular reasoning, classification & reviewed knowledge base (Phases 4–5)',
        'Voice AI: Sarvam AI Saaras (STT) & Bulbul (TTS) (Phase 6)',
        'Database: SQLite for non-sensitive application data only',
      ],
      disclaimerTitle: 'Important Disclaimer',
      disclaimerBody:
        'AlertMitra AI is an awareness and guidance assistant — not an official government, police, or banking service. It cannot definitively verify whether a call or message is genuine or fraudulent without proper verification, and it never promises recovery of lost money.',
    },
    footer: {
      disclaimer:
        'Disclaimer: AlertMitra AI is a guidance assistant, not an official government, bank, or police service. For suspected financial cyber fraud in India, use 1930 or cybercrime.gov.in.',
      quickEmergency: 'Official Cyber Helpline',
      neverShare: 'Never share OTP • UPI PIN • Password • CVV',
    },
  },
};
