from typing import Any

REPORTING_DESTINATIONS: dict[str, dict[str, Any]] = {
    "chakshu": {
        "id": "chakshu",
        "title": {
            "te": "ఎంపిక A: Sanchar Saathi — Chakshu (డబ్బు నష్టం లేని నకిలీ కాల్/SMS/WhatsApp)",
            "en": "Option A: Sanchar Saathi — Chakshu (Suspected Fraud Call/SMS/WhatsApp Without Financial Loss)",
        },
        "portal_name": "Sanchar Saathi (Chakshu) — DoT, Govt. of India",
        "url": "https://www.sancharsaathi.gov.in/",
        "display_url": "sancharsaathi.gov.in",
        "helpline": None,
        "when_to_use": {
            "te": "మీకు అనుమానాస్పద బ్యాంక్ కాల్, KYC SMS, కరెంట్ బిల్లు మెసేజ్ లేదా WhatsApp స్కామ్ మెసేజ్ వచ్చి, డబ్బు నష్టం జరగనప్పుడు దీన్ని ఉపయోగించండి.",
            "en": "Use Chakshu when you received a suspected fraudulent call, SMS, or WhatsApp message and did NOT lose money.",
        },
        "steps": {
            "te": [
                "1. కింద ఉన్న 'PROCEED TO OFFICIAL COMPLAINT' బటన్ నొక్కి sancharsaathi.gov.in తెరవండి.",
                "2. Citizen Centric Services లో 'Report Suspected Fraud Communications (Chakshu)' ఎంచుకోండి.",
                "3. మాధ్యమం (Call / SMS / WhatsApp) మరియు మోస రకం ఎంచుకోండి.",
                "4. కింది ఫీల్డ్ మ్యాపింగ్ ఉపయోగించి అనుమానాస్పద నంబర్, సమయం మరియు మెసేజ్ వివరాలు మీరే నమోదు చేయండి.",
                "5. మీ మొబైల్ OTP మరియు CAPTCHA పూర్తి చేసి, చివరిలో Submit నొక్కండి.",
            ],
            "en": [
                "1. Click 'PROCEED TO OFFICIAL COMPLAINT' below to open sancharsaathi.gov.in.",
                "2. Select 'Report Suspected Fraud Communications (Chakshu)' under Citizen Centric Services.",
                "3. Choose the communication medium (Call / SMS / WhatsApp) and suspected fraud category.",
                "4. Copy the relevant details from your prepared complaint draft using the field guide below.",
                "5. Complete your own mobile OTP, CAPTCHA, and consent, then submit on the official portal.",
            ],
        },
        "field_mapping": [
            {
                "portal_field": {"te": "Medium (Call / SMS / WhatsApp)", "en": "Medium (Call / SMS / WhatsApp)"},
                "source": {"te": "మీ సంప్రదించిన మార్గం (Channel)", "en": "Your incident Contact Channel"},
            },
            {
                "portal_field": {"te": "Suspected Number / Sender", "en": "Suspected Number / Sender"},
                "source": {"te": "అనుమానాస్పద ఫోన్ నంబర్", "en": "Suspected Phone Number from draft"},
            },
            {
                "portal_field": {"te": "Date & Time of Communication", "en": "Date & Time of Communication"},
                "source": {"te": "సంఘటన తేదీ & సమయం", "en": "Incident Date & Time from draft"},
            },
            {
                "portal_field": {"te": "Brief Description & Screenshot", "en": "Brief Description & Screenshot"},
                "source": {"te": "సిద్ధం చేసిన ఫిర్యాదు డ్రాఫ్ట్ + స్క్రీన్‌షాట్ (OTP లేకుండా)", "en": "Copy from prepared complaint draft + screenshot (no OTP/PIN)"},
            },
        ],
    },
    "financial_fraud_1930": {
        "id": "financial_fraud_1930",
        "title": {
            "te": "ఎంపిక B: ఆర్థిక సైబర్ మోసం / డబ్బు నష్టం (1930 & cybercrime.gov.in)",
            "en": "Option B: Financial Cyber Fraud / Money Loss (Call 1930 & cybercrime.gov.in)",
        },
        "portal_name": "National Cyber Crime Reporting Portal (India / Andhra Pradesh)",
        "url": "https://cybercrime.gov.in/",
        "display_url": "cybercrime.gov.in",
        "helpline": "1930",
        "when_to_use": {
            "te": "మీ ఖాతా లేదా UPI నుండి డబ్బులు కట్ అయినా లేదా మోసగాళ్ళకు డబ్బు పంపినా, తక్షణమే 1930 కు కాల్ చేసి cybercrime.gov.in లో ఫిర్యాదు చేయండి.",
            "en": "Use this immediately if money was debited or transferred without authorization. Call 1930 first, notify your bank officially, and file at cybercrime.gov.in.",
        },
        "steps": {
            "te": [
                "1. ముందుగా 1930 కు కాల్ చేసి మీ ఆర్థిక నష్టం గురించి వెంటనే తెలియజేయండి (24x7).",
                "2. మీ బ్యాంక్ / UPI యాప్ యొక్క అధికారిక కస్టమర్ కేర్‌ను సంప్రదించి కార్డ్/ఖాతా భద్రపరచి టికెట్ నంబర్ తీసుకోండి.",
                "3. 'PROCEED TO OFFICIAL COMPLAINT' నొక్కి cybercrime.gov.in తెరవండి (తెరవకపోతే VPN ఆఫ్ చేసి లేదా Incognito ప్రయత్నించండి).",
                "4. 'File a Complaint' → 'Report Cyber Crime Related to Financial Fraud' ఎంచుకుని మీ రాష్ట్రం (Andhra Pradesh) & జిల్లా ఎంచుకోండి.",
                "5. మీ లావాదేవీ మొత్తం, UTR నంబర్, తేదీ మరియు సిద్ధం చేసిన ఫిర్యాదు డ్రాఫ్ట్ పేస్ట్ చేయండి.",
                "6. OTP, CAPTCHA మరియు సమ్మతి పూర్తి చేసి మీరే Submit చేయండి — వచ్చిన Acknowledgement Number ను భద్రంగా ఉంచుకోండి.",
            ],
            "en": [
                "1. Call 1930 immediately (24x7 National Cyber Crime Helpline) to report the financial loss.",
                "2. Contact your bank or UPI provider through official channels to freeze affected cards and get a complaint ID.",
                "3. Click 'PROCEED TO OFFICIAL COMPLAINT' to open cybercrime.gov.in (if blocked, disable VPN or try Incognito).",
                "4. Choose 'File a Complaint' → Financial Fraud, and select State: Andhra Pradesh and your district.",
                "5. Paste the prepared complaint description, loss amount, UTR/reference number, and screenshots.",
                "6. Complete login, OTP, CAPTCHA, and consent yourself, submit, and save the official Acknowledgement Number.",
            ],
        },
        "field_mapping": [
            {
                "portal_field": {"te": "Category / Sub-category", "en": "Category / Sub-category"},
                "source": {"te": "Online Financial Fraud (మీ మోస రకం ప్రకారం)", "en": "Online Financial Fraud (match your incident type)"},
            },
            {
                "portal_field": {"te": "Transaction Amount & UTR", "en": "Transaction Amount & UTR"},
                "source": {"te": "నష్టపోయిన మొత్తం & UTR నంబర్", "en": "Financial Loss Amount & UTR from bank SMS/statement"},
            },
            {
                "portal_field": {"te": "Suspect Details (Phone / Email / URL)", "en": "Suspect Details (Phone / Email / URL)"},
                "source": {"te": "అనుమానాస్పద ఫోన్ / ఇమెయిల్ / URL (మీ డ్రాఫ్ట్ నుండి)", "en": "Copy suspected phone, email, or URL from draft"},
            },
            {
                "portal_field": {"te": "Incident Details / Additional Info", "en": "Incident Details / Additional Info"},
                "source": {"te": "సవరించిన తెలుగు లేదా ఇంగ్లీష్ ఫిర్యాదు డ్రాఫ్ట్", "en": "Paste your edited English/Telugu complaint draft"},
            },
        ],
    },
    "other_cybercrime": {
        "id": "other_cybercrime",
        "title": {
            "te": "ఎంపిక C: ఇతర సైబర్ నేరాలు (cybercrime.gov.in)",
            "en": "Option C: Other Cybercrime (cybercrime.gov.in)",
        },
        "portal_name": "National Cyber Crime Reporting Portal (India / Andhra Pradesh)",
        "url": "https://cybercrime.gov.in/",
        "display_url": "cybercrime.gov.in",
        "helpline": "1930",
        "when_to_use": {
            "te": "సోషల్ మీడియా హ్యాక్, నకిలీ ప్రొఫైల్, బెదిరింపులు లేదా ఇతర ఆన్‌లైన్ నేరాలకు అధికారిక పోర్టల్‌లో తగిన వర్గాన్ని ఎంచుకోండి.",
            "en": "Use this for social media hacks, impersonation profiles, online harassment, or other non-financial cybercrimes.",
        },
        "steps": {
            "te": [
                "1. 'PROCEED TO OFFICIAL COMPLAINT' నొక్కి cybercrime.gov.in తెరవండి.",
                "2. 'Report Other Cyber Crime' ఎంచుకుని మీ రాష్ట్రం (Andhra Pradesh) ఎంచుకోండి.",
                "3. మీ సంఘటనకు సరిపోయే Category ఎంచుకుని, సిద్ధం చేసిన ఫిర్యాదు డ్రాఫ్ట్ మరియు స్క్రీన్‌షాట్లను జతచేయండి.",
                "4. లాగిన్, OTP, CAPTCHA మరియు సమ్మతి పూర్తి చేసి మీరే Submit చేయండి.",
            ],
            "en": [
                "1. Click 'PROCEED TO OFFICIAL COMPLAINT' to open cybercrime.gov.in.",
                "2. Select 'Report Other Cyber Crime' and choose State: Andhra Pradesh.",
                "3. Pick the appropriate complaint category, paste your complaint draft, and attach unedited screenshots.",
                "4. Complete login, OTP, CAPTCHA, and consent yourself to finalize submission.",
            ],
        },
        "field_mapping": [
            {
                "portal_field": {"te": "State / District", "en": "State / District"},
                "source": {"te": "Andhra Pradesh — మీ జిల్లా", "en": "Andhra Pradesh — your district"},
            },
            {
                "portal_field": {"te": "Complaint Category", "en": "Complaint Category"},
                "source": {"te": "అంచనా వేసిన మోస వర్గం", "en": "Your assessed cybercrime category"},
            },
            {
                "portal_field": {"te": "Incident Description", "en": "Incident Description"},
                "source": {"te": "సవరించిన ఫిర్యాదు డ్రాఫ్ట్ కాపీ చేయండి", "en": "Copy & paste your prepared complaint draft"},
            },
        ],
    },
}


def get_reporting_guide(recommended_id: str = "financial_fraud_1930") -> dict[str, Any]:
    """Return all 3 Andhra Pradesh / India reporting paths with the best recommendation."""
    rec = recommended_id if recommended_id in REPORTING_DESTINATIONS else "financial_fraud_1930"
    return {
        "recommended_id": rec,
        "destinations": list(REPORTING_DESTINATIONS.values()),
        "state_focus": "Andhra Pradesh, India",
        "safety_notice": {
            "te": "ముఖ్య గమనిక: AlertMitra AI ఏ ప్రభుత్వ వెబ్‌సైట్‌కు మీ ఫిర్యాదును స్వయంగా పంపదు, అలాగే లాగిన్/OTP/CAPTCHA ను దాటదు. అధికారిక పోర్టల్‌లో మీరే స్వయంగా సమర్పించి Acknowledgement Number పొందిన తర్వాతే ఫిర్యాదు నమోదైనట్లు భావించాలి.",
            "en": "Important: AlertMitra AI never submits complaints automatically and never bypasses portal login, OTP, CAPTCHA, or consent. A complaint is only submitted once the official government portal confirms it.",
        },
    }
