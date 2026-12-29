/* ======================================================================
   AlertMitra AI — LOCAL DEMO / MOCK ANALYZER (Phase 2 Preview ONLY)
   ----------------------------------------------------------------------
   IMPORTANT: This file simulates analysis locally in the browser so we
   can test all 7 UI pages during Phase 2.
   In Phases 3–6, this will be replaced by the real FastAPI backend,
   modular AI Agent, reviewed knowledge base, and Sarvam AI voice APIs.
   ====================================================================== */

export const SCENARIO_META = {
  bank_call: {
    id: 'bank_call',
    urgency: 'high',
    category: {
      te: 'అనుమానాస్పద బ్యాంక్ కాల్ (Impersonation / OTP మోసం ప్రమాదం)',
      en: 'Suspicious Bank Call (Possible Impersonation / OTP Scam)',
    },
    explanation: {
      te: 'మీ వివరణ ప్రకారం, ఎవరైనా బ్యాంక్ ఉద్యోగి అని చెప్పుకుని భయపెడుతూ OTP లేదా రహస్య వివరాలు అడుగుతున్నట్లుగా అనిపిస్తోంది. నిజమైన బ్యాంక్ అధికారులు ఫోన్ ద్వారా OTP, UPI PIN, పాస్‌వర్డ్ లేదా CVV ఎప్పుడూ అడగరు. సరైన ధృవీకరణ లేకుండా ఈ కాల్ నిజమైనదో లేదో చెప్పలేము, కానీ రహస్య వివరాలు అడగడం పెద్ద ప్రమాద సంకేతం.',
      en: 'Based on your description, someone claiming to be from a bank may be creating urgency and asking for an OTP or confidential details. Genuine banks do not ask for OTPs, UPI PINs, passwords, or CVV over phone calls. Without verification we cannot definitively label the caller, but requesting secret credentials is a major warning sign.',
    },
    verifiedInfo: {
      te: 'అధికారిక భద్రతా సూచన: బ్యాంకులు, RBI లేదా పోలీసు అధికారులు ఫోన్ కాల్ ద్వారా OTP, PIN, పాస్‌వర్డ్ లేదా రిమోట్-యాక్సెస్ కోడ్‌లను ఎప్పుడూ అడగరు. ఏదైనా అనుమానం ఉంటే వెంటనే మీ బ్యాంక్ అధికారిక నంబర్‌కు మీరే కాల్ చేయండి.',
      en: 'Verified safety rule: Banks, RBI, and official agencies never ask for OTPs, PINs, passwords, or remote-access codes over a phone call. If in doubt, hang up and call your bank using the official number on the back of your card.',
    },
    warningSigns: {
      te: [
        '"ఖాతా ఇప్పుడే బ్లాక్ అవుతుంది" అంటూ తొందరపాటు / భయం కలిగించడం',
        'OTP, UPI PIN, పాస్‌వర్డ్, CVV లేదా కార్డ్ వివరాలు అడగడం',
        'తెలియని యాప్ (AnyDesk/TeamViewer వంటివి) ఇన్‌స్టాల్ చేయమని చెప్పడం',
        'వ్యక్తిగత మొబైల్ నంబర్ నుండి "బ్యాంక్ ఆఫీసర్" అని కాల్ రావడం',
      ],
      en: [
        'Creating panic or urgency ("your account will be blocked immediately")',
        'Asking for OTP, UPI PIN, password, CVV, or full card details',
        'Asking you to install a screen-sharing / remote-access app',
        'Calling from an unfamiliar personal mobile number claiming to be bank staff',
      ],
    },
    clarificationQuestions: {
      te: [
        'మీరు పొరపాటున ఏదైనా OTP, PIN లేదా పాస్‌వర్డ్ షేర్ చేశారా? (విలువలు ఇక్కడ చెప్పకండి, అవును/కాదు అని మాత్రమే గుర్తుంచుకోండి)',
        'ఆ కాలర్ ఏదైనా యాప్ ఇన్‌స్టాల్ చేయమని లేదా లింక్ ఓపెన్ చేయమని చెప్పారా?',
        'మీ బ్యాంక్ ఖాతా నుండి ఏదైనా అనుమతి లేని డబ్బు కటింగ్ SMS వచ్చిందా?',
      ],
      en: [
        'Did you accidentally share any OTP, PIN, or password? (Think yes/no only — never enter the actual code.)',
        'Did the caller ask you to install any app or open a link?',
        'Have you received any SMS about an unauthorized debit?',
      ],
    },
    actions: [
      {
        id: 'bc-1',
        title: { te: 'వెంటనే కాల్ కట్ చేయండి', en: 'End the call immediately' },
        desc: {
          te: 'కాలర్ ఎంత భయపెట్టినా సరే, కాల్‌లో ఉండి OTP లేదా PIN చెప్పవద్దు.',
          en: 'Do not stay on the line or share any OTP, PIN, or password regardless of urgency.',
        },
      },
      {
        id: 'bc-2',
        title: {
          te: 'మీ బ్యాంక్ అధికారిక నంబర్‌కు మీరే కాల్ చేయండి',
          en: 'Verify directly through official bank channels',
        },
        desc: {
          te: 'మీ ATM కార్డ్ వెనుక ఉన్న లేదా బ్యాంక్ అధికారిక యాప్/వెబ్‌సైట్‌లోని నంబర్‌ను మాత్రమే ఉపయోగించండి.',
          en: 'Use only the official customer care number on your card or official bank website/app.',
        },
      },
      {
        id: 'bc-3',
        title: {
          te: 'పొరపాటున OTP/PIN షేర్ చేసి ఉంటే తక్షణం అప్రమత్తం అవ్వండి',
          en: 'If you already shared anything, act urgently',
        },
        desc: {
          te: 'మీ అధికారిక బ్యాంక్ యాప్ ద్వారా కార్డ్/నెట్‌బ్యాంకింగ్ తాత్కాలికంగా బ్లాక్ చేయండి మరియు పాస్‌వర్డ్/PIN మార్చుకోండి.',
          en: 'Temporarily freeze your card/banking inside your official app and change your PIN/password.',
        },
      },
      {
        id: 'bc-4',
        title: {
          te: 'డబ్బు కట్ అయి ఉంటే 1930 కు కాల్ చేయండి',
          en: 'If money was debited, call 1930',
        },
        desc: {
          te: 'అనుమతి లేని లావాదేవీ జరిగితే భారతదేశ సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930 లేదా https://www.cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
          en: 'Report suspected financial cyber fraud immediately via helpline 1930 or https://www.cybercrime.gov.in.',
        },
      },
      {
        id: 'bc-5',
        title: {
          te: 'అనుమానాస్పద నంబర్‌ను బ్లాక్ చేసి వివరాలు దాచుకోండి',
          en: 'Block the number and keep evidence',
        },
        desc: {
          te: 'కాలర్ నంబర్ మరియు కాల్ టైమ్ స్క్రీన్‌షాట్ తీసుకుని, ఆ నంబర్‌ను మీ ఫోన్‌లో బ్లాక్ చేయండి.',
          en: 'Save a screenshot of the call log/number for reporting and block the caller.',
        },
      },
    ],
  },

  money_debited: {
    id: 'money_debited',
    urgency: 'high',
    category: {
      te: 'అనుమతి లేని డబ్బు కటింగ్ (అత్యవసర ఆర్థిక సైబర్ భద్రతా పరిస్థితి)',
      en: 'Unauthorized Money Debit (Potentially Urgent Financial Fraud)',
    },
    explanation: {
      te: 'మీ అనుమతి లేకుండా బ్యాంక్ ఖాతా లేదా UPI నుండి డబ్బు కట్ అవ్వడం చాలా అత్యవసరంగా స్పందించాల్సిన పరిస్థితి. తక్షణమే మీ బ్యాంక్/UPI ప్రొవైడర్ యొక్క అధికారిక ఛానెళ్ల ద్వారా తెలియజేయడం మరియు సైబర్ క్రైమ్ ఫిర్యాదు చేయడం ముఖ్యం. గమనిక: కోల్పోయిన డబ్బు తిరిగి వస్తుందని ఎవరూ హామీ ఇవ్వలేరు.',
      en: 'An unexpected bank or UPI debit without your permission is a potentially urgent situation. Notifying your bank or payment provider through official channels and reporting suspected cyber fraud promptly is important. Note: recovery of lost money can never be guaranteed.',
    },
    verifiedInfo: {
      te: 'అధికారిక ఫిర్యాదు మార్గాలు: ఆర్థిక సైబర్ మోసం అనుమానం ఉన్నప్పుడు భారతదేశ జాతీయ సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930 కు కాల్ చేయండి లేదా https://www.cybercrime.gov.in పోర్టల్‌లో ఫిర్యాదు నమోదు చేయండి.',
      en: 'Verified reporting channels: For suspected financial cyber fraud in India, call the National Cyber Crime Helpline 1930 or file a complaint at https://www.cybercrime.gov.in.',
    },
    warningSigns: {
      te: [
        'మీరు చేయని UPI / కార్డ్ / నెట్‌బ్యాంకింగ్ లావాదేవీ SMS రావడం',
        'ఎలాంటి OTP ఎంటర్ చేయకుండానే లేదా మోసపూరిత లింక్ క్లిక్ చేశాక డబ్బు కట్ అవ్వడం',
        'వరుసగా చిన్న మొత్తాలలో లేదా పెద్ద మొత్తంలో కటింగ్స్ రావడం',
      ],
      en: [
        'SMS alert for a UPI, card, or net-banking transfer you did not initiate',
        'Unexpected debit shortly after a suspicious call, link click, or screen-share',
        'Multiple small or large debits happening back-to-back',
      ],
    },
    clarificationQuestions: {
      te: [
        'ఇది UPI యాప్ ద్వారా జరిగిందా, డెబిట్/క్రెడిట్ కార్డ్ ద్వారానా, లేదా నెట్‌బ్యాంకింగ్ ద్వారానా?',
        'ఆ SMS మీ బ్యాంక్ అధికారిక హెడర్ నుండి వచ్చిందా? (ముందుగా మీ అధికారిక బ్యాంక్ యాప్/బ్యాలెన్స్‌లో నిర్ధారించుకోండి)',
        'డబ్బు కట్ కావడానికి ముందు ఏదైనా తెలియని కాల్, SMS లింక్ లేదా QR కోడ్ స్కాన్ చేశారా?',
      ],
      en: [
        'Did the transaction happen via UPI, debit/credit card, or net banking?',
        'Have you checked your official bank/UPI app balance to verify the SMS alert is genuine?',
        'Did you recently receive a suspicious call, click a link, or scan an unfamiliar QR code?',
      ],
    },
    actions: [
      {
        id: 'md-1',
        title: {
          te: 'మీ అధికారిక బ్యాంక్ / UPI యాప్‌లో నిర్ధారించుకోండి',
          en: 'Verify inside your official bank or UPI app',
        },
        desc: {
          te: 'SMSలోని లింక్ నొక్కకుండా, నేరుగా మీ బ్యాంక్ యాప్ ఓపెన్ చేసి స్టేట్‌మెంట్/బ్యాలెన్స్ చెక్ చేయండి.',
          en: 'Never tap links in an SMS. Open your official bank or UPI app directly to confirm the debit.',
        },
      },
      {
        id: 'md-2',
        title: {
          te: 'మరింత నష్టం జరగకుండా కార్డ్ / ఖాతాను భద్రపరచండి',
          en: 'Secure your account to prevent further loss',
        },
        desc: {
          te: 'మీ అధికారిక యాప్ ద్వారా డెబిట్ కార్డ్/UPI తాత్కాలికంగా బ్లాక్ చేయండి మరియు PIN/పాస్‌వర్డ్ మార్చండి.',
          en: 'Temporarily freeze affected cards or channels in your official app and update your PIN/password.',
        },
      },
      {
        id: 'md-3',
        title: {
          te: 'మీ బ్యాంక్ / పేమెంట్ ప్రొవైడర్‌కు అధికారికంగా ఫిర్యాదు చేయండి',
          en: 'Report to your bank / payment provider officially',
        },
        desc: {
          te: 'కార్డ్ వెనుక ఉన్న అధికారిక నంబర్ లేదా యాప్‌లోని "Report Issue" ద్వారా లావాదేవీని వివాదాస్పదంగా నమోదు చేసి టికెట్ నంబర్ తీసుకోండి.',
          en: 'Contact the official customer care number on your card or use in-app transaction dispute support. Save the complaint reference number.',
        },
      },
      {
        id: 'md-4',
        title: {
          te: 'సైబర్ క్రైమ్ హెల్ప్‌లైన్ 1930 కు కాల్ చేయండి',
          en: 'Call India’s Cyber Crime Helpline: 1930',
        },
        desc: {
          te: 'ఆర్థిక సైబర్ మోసం అనుమానం ఉన్నప్పుడు తక్షణమే 1930 కు కాల్ చేసి ఫిర్యాదు నమోదు చేయండి.',
          en: 'Promptly call 1930 to report suspected unauthorized financial cyber fraud.',
        },
      },
      {
        id: 'md-5',
        title: {
          te: 'cybercrime.gov.in లో అధికారిక ఫిర్యాదు నమోదు చేయండి',
          en: 'File a report on cybercrime.gov.in',
        },
        desc: {
          te: 'లావాదేవీ తేదీ, సమయం, మొత్తం మరియు UTR నంబర్ సిద్ధంగా ఉంచుకుని https://www.cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
          en: 'Keep the date, time, amount, and UTR/reference number ready and submit via https://www.cybercrime.gov.in.',
        },
      },
      {
        id: 'md-6',
        title: {
          te: 'నకిలీ "రికవరీ ఏజెంట్ల" పట్ల జాగ్రత్త వహించండి',
          en: 'Watch out for fake "recovery" scammers',
        },
        desc: {
          te: 'డబ్బులు తిరిగి ఇప్పిస్తామని ఫోన్ చేసి ఫీజు అడిగేవారిని నమ్మకండి. ఎవరూ రికవరీ హామీ ఇవ్వలేరు.',
          en: 'Never pay anyone claiming they can recover your money for a fee. No legitimate service guarantees recovery.',
        },
      },
    ],
  },

  suspicious_message: {
    id: 'suspicious_message',
    urgency: 'medium',
    category: {
      te: 'అనుమానాస్పద మెసేజ్ లేదా లింక్ (ఫిషింగ్ ప్రమాదం)',
      en: 'Suspicious Message or Link (Possible Phishing)',
    },
    explanation: {
      te: 'నకిలీ KYC అప్‌డేట్, కరెంట్ కట్ హెచ్చరిక లేదా బహుమతి గెలుచుకున్నారనే మెసేజ్‌లు చాలాసార్లు మోసపూరిత లింక్‌లను కలిగి ఉంటాయి. సరైన ధృవీకరణ లేకుండా ఏ మెసేజ్‌ను పూర్తిగా నిజం లేదా నకిలీ అని చెప్పలేము, కానీ షార్ట్ లింక్‌లు మరియు తక్షణ హెచ్చరికలు బలమైన ప్రమాద సంకేతాలు.',
      en: 'Messages about expired KYC, electricity disconnection, or surprise prizes commonly contain phishing links. Without verification we cannot confirm whether a specific message is genuine or fraudulent, so never click its link or share personal/banking details.',
    },
    verifiedInfo: {
      te: 'అధికారిక భద్రతా సూచన: KYC అప్‌డేట్, విద్యుత్ బిల్లు లేదా ప్రభుత్వ పథకాల కోసం ఎప్పుడూ మీ అధికారిక యాప్, బ్యాంక్ బ్రాంచ్ లేదా అధికారిక వెబ్‌సైట్‌ను నేరుగా తెరిచి తనిఖీ చేయండి — SMS/WhatsApp లింక్‌ల ద్వారా కాదు.',
      en: 'Verified safety rule: Always verify KYC requests, utility bills, or alerts by opening your official provider app/website directly or visiting your bank branch — never through links sent in SMS or WhatsApp.',
    },
    warningSigns: {
      te: [
        '"ఈరోజే కరెంట్ కట్ అవుతుంది" లేదా "ఖాతా బ్లాక్ అవుతుంది" అనే భయపెట్టే భాష',
        'తెలియని షార్ట్ లింక్‌లు లేదా వింతగా ఉండే వెబ్‌సైట్ చిరునామాలు',
        'అక్షర దోషాలు మరియు వ్యక్తిగత మొబైల్ నంబర్ల నుండి వచ్చే "అధికారిక" మెసేజ్‌లు',
        'ఎలాంటి పోటీలో పాల్గొనకుండానే బహుమతి లేదా క్యాష్‌బ్యాక్ వచ్చిందని చెప్పడం',
      ],
      en: [
        'Threats like "electricity will be cut tonight" or "account blocked today"',
        'Shortened or unfamiliar website links that do not match the official brand',
        'Spelling mistakes or messages sent from personal mobile numbers',
        'Unexpected prize, lottery, or cashback claims requiring a link click or fee',
      ],
    },
    clarificationQuestions: {
      te: [
        'మీరు ఆ మెసేజ్‌లోని లింక్‌ను ఇప్పటికే క్లిక్ చేశారా?',
        'లింక్ ఓపెన్ చేసిన తర్వాత ఏదైనా యాప్ డౌన్‌లోడ్ అయిందా లేదా వివరాలు ఎంటర్ చేశారా?',
        'మీ అధికారిక విద్యుత్/బ్యాంక్ యాప్‌లో అలాంటి హెచ్చరిక ఏమైనా కనిపిస్తోందా?',
      ],
      en: [
        'Have you already clicked the link inside the message?',
        'Did any file/app download or did you enter any information on that page?',
        'When you open the official utility/bank app directly, do you see the same alert?',
      ],
    },
    actions: [
      {
        id: 'sm-1',
        title: { te: 'లింక్‌పై క్లిక్ చేయకండి & రిప్లై ఇవ్వకండి', en: 'Do not click the link or reply' },
        desc: {
          te: 'ఆ మెసేజ్‌లోని లింక్ ఓపెన్ చేయడం, APK డౌన్‌లోడ్ చేయడం లేదా పంపిన నంబర్‌కు కాల్ చేయడం మానుకోండి.',
          en: 'Avoid clicking links, downloading attachments/APKs, or calling numbers inside the message.',
        },
      },
      {
        id: 'sm-2',
        title: {
          te: 'అధికారిక యాప్ లేదా వెబ్‌సైట్‌లో నేరుగా తనిఖీ చేయండి',
          en: 'Check directly in the official app or website',
        },
        desc: {
          te: 'కరెంట్ బిల్లు లేదా KYC స్టేటస్‌ను మీ ఫోన్‌లో ఉన్న అధికారిక యాప్ ద్వారా మాత్రమే చూడండి.',
          en: 'Open the official electricity board or bank app manually to verify your real status.',
        },
      },
      {
        id: 'sm-3',
        title: {
          te: 'లింక్ క్లిక్ చేసి వివరాలు ఇచ్చి ఉంటే వెంటనే భద్రపరచండి',
          en: 'If you already clicked and entered details, secure accounts',
        },
        desc: {
          te: 'ఇంటర్నెట్ ఆఫ్ చేసి అనుమానాస్పద APK ఉంటే తొలగించండి, పాస్‌వర్డ్ మార్చండి మరియు బ్యాంక్‌కు అధికారికంగా తెలియజేయండి.',
          en: 'Remove any unfamiliar downloaded app, change passwords, and notify your bank officially.',
        },
      },
      {
        id: 'sm-4',
        title: {
          te: 'డబ్బు నష్టపోయి ఉంటే 1930 / cybercrime.gov.in ఉపయోగించండి',
          en: 'Report financial loss via 1930 or cybercrime.gov.in',
        },
        desc: {
          te: 'అనుమతి లేని లావాదేవీ జరిగితే వెంటనే 1930 కు కాల్ చేయండి లేదా https://www.cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
          en: 'If money was debited, call 1930 or file a report at https://www.cybercrime.gov.in.',
        },
      },
      {
        id: 'sm-5',
        title: {
          te: 'మెసేజ్‌ను స్పామ్‌గా రిపోర్ట్ చేసి బ్లాక్ చేయండి',
          en: 'Report as spam and block the sender',
        },
        desc: {
          te: 'అవసరమైతే స్క్రీన్‌షాట్ తీసుకుని, మీ ఫోన్ మెసేజ్ యాప్‌లో బ్లాక్ / స్పామ్‌గా మార్క్ చేయండి.',
          en: 'Keep a screenshot if needed, then block and report the sender as spam.',
        },
      },
    ],
  },

  general: {
    id: 'general',
    urgency: 'low',
    category: {
      te: 'సాధారణ డిజిటల్ భద్రతా పరిశీలన (మరిన్ని వివరాలు అవసరం)',
      en: 'General Digital Safety Check (Needs More Detail)',
    },
    explanation: {
      te: 'మీరు ఇచ్చిన వివరాల ఆధారంగా ఇది కచ్చితంగా ఏ వర్గానికి చెందుతుందో నిర్ధారించడానికి మరికొన్ని సురక్షిత వివరాలు అవసరం. ఇది కాల్ ద్వారా జరిగిందా, డబ్బు కట్ అయిందా, లేదా SMS/లింక్ వచ్చిందా అని తెలియజేస్తే మరింత స్పష్టమైన మార్గదర్శకత్వం అందించగలను.',
      en: 'We need a little more context to match your situation to a specific fraud category. Let us know whether it involved a phone call, an unexpected money debit, or a suspicious message/link (without sharing any sensitive details).',
    },
    verifiedInfo: {
      te: 'సాధారణ అధికారిక భద్రతా సూచన: OTP, UPI PIN, పాస్‌వర్డ్ లేదా CVV ఎప్పుడూ షేర్ చేయకండి. ఆర్థిక సైబర్ మోసం అనుమానం ఉంటే 1930 లేదా https://www.cybercrime.gov.in ద్వారా ఫిర్యాదు చేయండి.',
      en: 'General verified safety rule: Never share OTP, UPI PIN, passwords, or CVV. For suspected financial cyber fraud in India, contact 1930 or https://www.cybercrime.gov.in.',
    },
    warningSigns: {
      te: [
        'ఏదైనా విషయంలో "ఇప్పుడే చేయకపోతే నష్టం" అంటూ తొందరపాటు కలగించడం',
        'రహస్య వివరాలు (OTP, PIN, పాస్‌వర్డ్) అడగడం',
        'అధికారిక యాప్ కాకుండా SMS/WhatsApp లింక్ ఉపయోగించమని చెప్పడం',
      ],
      en: [
        'Artificial urgency or threats demanding immediate action',
        'Requests for secret credentials (OTP, PIN, password, CVV)',
        'Directing you away from official apps to unfamiliar links or phone numbers',
      ],
    },
    clarificationQuestions: {
      te: [
        'ఇది అనుమానాస్పద ఫోన్ కాల్‌నా, డబ్బు కట్ అయిన ఘటనా, లేదా SMS/WhatsApp లింక్‌నా?',
        'వారు ఏదైనా రహస్య సమాచారం అడిగారా లేదా యాప్ ఇన్‌స్టాల్ చేయమని చెప్పారా?',
        'ఇప్పటికే ఏదైనా డబ్బు లావాదేవీ జరిగిందా?',
      ],
      en: [
        'Was this a suspicious phone call, an unexpected debit, or an SMS/WhatsApp message?',
        'Did anyone ask for confidential details or ask you to install an app?',
        'Has any unauthorized money transaction happened?',
      ],
    },
    actions: [
      {
        id: 'gn-1',
        title: { te: 'కాస్త ఆగి ఆలోచించండి (తొందరపడకండి)', en: 'Pause before taking any action' },
        desc: {
          te: 'మోసగాళ్ళు భయం మరియు తొందరపాటుతో తప్పుడు నిర్ణయాలు తీసుకునేలా చేస్తారు.',
          en: 'Scammers often rely on urgency and panic. Take a moment to verify independently.',
        },
      },
      {
        id: 'gn-2',
        title: {
          te: 'రహస్య వివరాలను సురక్షితంగా ఉంచండి',
          en: 'Keep all credentials private',
        },
        desc: {
          te: 'OTP, UPI PIN, పాస్‌వర్డ్ లేదా CVV ఎవరికీ చెప్పకండి.',
          en: 'Never disclose OTPs, UPI PINs, passwords, or CVV numbers.',
        },
      },
      {
        id: 'gn-3',
        title: {
          te: 'అధికారిక ఛానెళ్ల ద్వారానే నిర్ధారించుకోండి',
          en: 'Verify through official channels only',
        },
        desc: {
          te: 'సంబంధిత బ్యాంక్ లేదా సంస్థ యొక్క అధికారిక యాప్/వెబ్‌సైట్ ఉపయోగించి తనిఖీ చేయండి.',
          en: 'Use the official app or printed customer care number to check the claim.',
        },
      },
    ],
  },
};

// Lightweight client-side warning to remind users NOT to submit secrets
export function detectSensitiveInput(text = '') {
  const lowered = text.toLowerCase();
  const hasLongDigits = /(?<!\d)(?:\d[\s-]?){12,16}(?!\d)/.test(text);
  const hasExplicitSecretValue =
    /\b((?:upi\s*|atm\s*)?otp|(?:upi\s*|atm\s*)?pin|cvv|password|passcode)\s*(?:is|:|=|-)\s*\S+/i.test(text) ||
    /\b(otp|code|verification|(?:upi\s*|atm\s*)?pin)\s+\d{4,8}\b/i.test(text);
  const mentionsRemoteCode = /\b(anydesk|teamviewer|quicksupport)\s*[:=-]?\s*[\d\s-]{6,15}/i.test(lowered);
  return hasLongDigits || hasExplicitSecretValue || mentionsRemoteCode;
}

// Simple keyword classifier (MOCK — replaced by backend AI Agent in Phase 4)
export function analyzeMockInput(rawText = '') {
  const text = rawText.toLowerCase();

  const isDebit =
    /debited|deducted|cut|withdrawn|unauthorized|transaction|money gone|డబ్బు|కట్|అనుమతి|రూపాయలు/.test(
      text
    );
  const isLink =
    /kyc|link|sms|message|whatsapp|electricity|current|prize|lottery|gift|offer|మెసేజ్|లింక్|కరెంట్|బహుమతి/.test(
      text
    );
  const isBankCall =
    /call|caller|bank|employee|officer|blocked|otp|pin|password|cvv|ఫోన్|కాల్|బ్యాంక్|అధికారి|బ్లాక్/.test(
      text
    );

  let scenarioId = 'general';
  if (isDebit) {
    scenarioId = 'money_debited';
  } else if (isLink && !isBankCall) {
    scenarioId = 'suspicious_message';
  } else if (isBankCall) {
    scenarioId = 'bank_call';
  } else if (isLink) {
    scenarioId = 'suspicious_message';
  }

  const meta = SCENARIO_META[scenarioId];
  return {
    id: `demo-${Date.now()}`,
    timestamp: new Date().toISOString(),
    isMock: true,
    inputText: rawText.trim(),
    detectedLanguage: /[\u0C00-\u0C7F]/.test(rawText) ? 'te' : 'en',
    scenarioId: meta.id,
    urgency: meta.urgency,
    category: meta.category,
    explanation: meta.explanation,
    verifiedInfo: meta.verifiedInfo,
    warningSigns: meta.warningSigns,
    clarificationQuestions: meta.clarificationQuestions,
    actions: meta.actions,
  };
}
