from typing import Any


def generate_personalized_actions(
    category_id: str,
    has_loss: bool,
    shared_creds: bool,
    installed_app: bool,
    channel: str = "",
    has_url_or_msg: bool = False,
) -> dict[str, Any]:
    """Generate incident-specific, prioritized actions (never a one-size-fits-all list)."""
    actions: list[dict[str, Any]] = []

    def add(aid: str, priority: str, title_te: str, title_en: str, desc_te: str, desc_en: str):
        if any(a["id"] == aid for a in actions):
            return
        actions.append({
            "id": aid,
            "priority": priority,  # urgent | next | preventive
            "title": {"te": title_te, "en": title_en},
            "desc": {"te": desc_te, "en": desc_en},
        })

    # Branch 1: Money was lost / debited (HIGHEST PRIORITY)
    if has_loss:
        add(
            "act-1930",
            "urgent",
            "వెంటనే 1930 కు కాల్ చేయండి (24x7 సైబర్ హెల్ప్‌లైన్)",
            "Call 1930 immediately (24x7 Cyber Helpline)",
            "ఆర్థిక సైబర్ మోసం జరిగిన వెంటనే 1930 కు తెలియజేయడం సహాయపడుతుంది (రికవరీకి ఎవరూ హామీ ఇవ్వలేరు).",
            "Prompt reporting to 1930 helps freeze trails where possible (recovery can never be guaranteed).",
        )
        add(
            "act-bank-freeze",
            "urgent",
            "మీ బ్యాంక్ / UPI ప్రొవైడర్‌కు అధికారికంగా తెలియజేసి కార్డ్/ఖాతా బ్లాక్ చేయండి",
            "Alert your bank / payment provider officially & freeze affected card",
            "కార్డ్ వెనుక ఉన్న అధికారిక నంబర్ లేదా మీ అధికారిక బ్యాంక్/UPI యాప్ లోని 'Report Issue' మాత్రమే వాడండి. టికెట్ నంబర్ సేవ్ చేయండి.",
            "Use only your card's printed official number or in-app 'Report Issue'. Save the complaint reference number.",
        )
        add(
            "act-cyber-portal",
            "urgent",
            "cybercrime.gov.in లో అధికారిక ఫిర్యాదు నమోదు చేయండి",
            "File an official complaint on cybercrime.gov.in",
            "లావాదేవీ తేదీ, సమయం, మొత్తం మరియు UTR నంబర్ సిద్ధంగా ఉంచుకుని https://cybercrime.gov.in/ లో మీరే ఫిర్యాదు చేయండి.",
            "Prepare the date, time, amount, and UTR number and submit your report yourself at https://cybercrime.gov.in/.",
        )

    # Branch 2: Remote-access app / APK installed
    if installed_app:
        add(
            "act-offline-uninstall",
            "urgent",
            "వెంటనే ఇంటర్నెట్ ఆఫ్ చేసి ఆ యాప్/APK ను అన్‌ఇన్‌స్టాల్ చేయండి",
            "Turn off internet immediately & uninstall the remote-access app/APK",
            "AnyDesk, TeamViewer లేదా అనుమానాస్పద APK ను వెంటనే తొలగించండి. సురక్షిత ఫోన్ నుండి పాస్‌వర్డ్ మార్చండి.",
            "Disconnect mobile data/Wi-Fi, uninstall AnyDesk/TeamViewer/APK, then change passwords from a clean device.",
        )

    # Branch 3: Credentials shared (OTP / PIN / password)
    if shared_creds:
        add(
            "act-reset-creds",
            "urgent",
            "మీ PIN, పాస్‌వర్డ్ మార్చి కార్డ్/నెట్‌బ్యాంకింగ్ తాత్కాలికంగా ఆపండి",
            "Reset PINs/passwords & temporarily freeze affected cards/banking",
            "అధికారిక బ్యాంక్ యాప్ ఓపెన్ చేసి పాస్‌వర్డ్‌లు మార్చండి. గత 24 గంటల లావాదేవీలను తనిఖీ చేయండి.",
            "Open your official banking app to change credentials, enable 2FA, and review recent statements.",
        )

    # Branch 4: Suspicious message/call/link ONLY (no money loss, no creds shared)
    if not has_loss and not shared_creds and not installed_app:
        add(
            "act-no-click",
            "urgent",
            "లింక్ క్లిక్ చేయకండి & రహస్య వివరాలు చెప్పకండి",
            "Do NOT click the link or share any confidential details",
            "ఆ మెసేజ్‌కు రిప్లై ఇవ్వకండి, కాల్‌లో ఉంటే కట్ చేయండి మరియు OTP/PIN ఎవరికీ చెప్పకండి.",
            "Ignore/disconnect immediately. Do not reply, tap links, or disclose OTP, PIN, or passwords.",
        )
        add(
            "act-verify-official",
            "next",
            "సంస్థ అధికారిక యాప్ లేదా వెబ్‌సైట్‌లో నేరుగా తనిఖీ చేయండి",
            "Verify directly through the organization's official app or website",
            "SMS/WhatsApp లింక్ కాకుండా, మీ ఫోన్‌లోని అధికారిక యాప్ లేదా బ్రాంచ్ ద్వారా అసలు స్థితి చూడండి.",
            "Manually open the official bank/utility app or printed helpline instead of trusting the incoming message.",
        )
        if channel in ("call", "sms", "whatsapp") or has_url_or_msg:
            add(
                "act-chakshu",
                "next",
                "Sanchar Saathi (Chakshu) లో నకిలీ కాల్/SMS రిపోర్ట్ చేయండి",
                "Report suspected fraud communication on Sanchar Saathi (Chakshu)",
                "డబ్బు నష్టపోకపోయినా అనుమానాస్పద కాల్/SMS/WhatsApp ను https://www.sancharsaathi.gov.in/ లో నివేదించవచ్చు.",
                "Even without money loss, you can report suspected scam calls/SMS/WhatsApp at https://www.sancharsaathi.gov.in/.",
            )

    # Category-specific guidance
    if category_id == "electricity_bill_scam":
        add(
            "act-eb-check",
            "next",
            "మీ రాష్ట్ర విద్యుత్ బోర్డు అధికారిక యాప్‌లో బిల్లు స్థితి చూడండి",
            "Check your actual bill status in the official electricity board app",
            "వ్యక్తిగత నంబర్ నుండి వచ్చే కరెంట్ కట్ SMSలను నమ్మకండి.",
            "Do not call personal mobile numbers claiming to be electricity engineers.",
        )
    elif category_id == "government_impersonation":
        add(
            "act-family",
            "urgent",
            "వీడియో కాల్ కట్ చేసి కుటుంబ సభ్యులతో లేదా స్థానిక పోలీసులతో మాట్లాడండి",
            "Disconnect the video call & speak to a trusted family member",
            "చట్టబద్ధమైన పోలీస్/CBI అధికారులు వీడియో కాల్ ద్వారా 'డిజిటల్ అరెస్ట్' చేయరు లేదా డబ్బు డిమాండ్ చేయరు.",
            "Genuine Police/CBI/Customs agencies never conduct 'digital arrests' or demand transfers on video call.",
        )
    elif category_id in ("investment_scam", "job_scam"):
        add(
            "act-stop-fees",
            "urgent",
            "మరింత డబ్బు/డిపాజిట్ పంపడం వెంటనే ఆపండి",
            "Stop sending any further deposits, taxes, or 'unlock' fees",
            "పాత డబ్బు తిరిగి వస్తుందని చెప్పి అడిగే అదనపు ఫీజులు కూడా మోసమే కావచ్చు. చాట్ స్క్రీన్‌షాట్లు సేవ్ చేయండి.",
            "Extra fees promised to 'unlock' withdrawals are a common repeat-scam tactic. Keep chat screenshots.",
        )
    elif category_id == "social_media_fraud":
        add(
            "act-social-2fa",
            "urgent",
            "ఇమెయిల్/సోషల్ మీడియా పాస్‌వర్డ్ మార్చి Two-Step Verification ఆన్ చేయండి",
            "Secure email/social accounts with 2-step verification & warn contacts",
            "మీ పేరుతో డబ్బు అడుగుతూ మెసేజ్‌లు వెళ్లకుండా మీ స్నేహితులను అప్రమత్తం చేయండి.",
            "Alert friends/family via another channel to ignore money requests sent from the compromised account.",
        )
    elif category_id == "upi_fraud":
        add(
            "act-npci",
            "next",
            "UPI యాప్‌లో 'Report Issue' చేసి NPCI మార్గదర్శకాలను చూడండి",
            "Raise a dispute in your UPI app & consult npci.org.in",
            "లావాదేవీపై నేరుగా నొక్కి వివాదాస్పదంగా నమోదు చేయండి. సహాయం కోసం https://www.npci.org.in చూడండి.",
            "Open the exact transaction in PhonePe/GPay/Paytm/BHIM to dispute it and check https://www.npci.org.in.",
        )

    # Always keep evidence-saving & anti-recovery-scam reminders
    add(
        "act-save-evidence",
        "preventive",
        "స్క్రీన్‌షాట్లు, కాల్ నంబర్ మరియు SMS ఆధారాలను డిలీట్ చేయకుండా దాచుకోండి",
        "Preserve screenshots, caller numbers & SMS evidence",
        "అధికారిక ఫిర్యాదులో ఇవి చాలా ఉపయోగపడతాయి.",
        "Keep unedited screenshots and transaction alerts handy when filing an official complaint.",
    )
    if has_loss:
        add(
            "act-no-recovery-scam",
            "preventive",
            "డబ్బు వాపసు ఇప్పిస్తామనే నకిలీ 'రికవరీ ఏజెంట్లను' నమ్మకండి",
            "Beware of fake 'money recovery' agents demanding fees",
            "ఏ అధికారిక సంస్థ కూడా రికవరీ కోసం ముందుగా ఫీజు అడగదు.",
            "No legitimate service guarantees recovery or charges upfront recovery fees.",
        )

    # Decide recommended official reporting destination (consumed by Phase 7!)
    if has_loss:
        recommended_portal = "financial_fraud_1930"
    elif not has_loss and (channel in ("call", "sms", "whatsapp") or has_url_or_msg) and category_id in (
        "banking_impersonation", "otp_fraud", "phishing", "fake_kyc",
        "fake_customer_support", "electricity_bill_scam", "government_impersonation",
    ):
        recommended_portal = "chakshu"
    else:
        recommended_portal = "other_cybercrime"

    return {
        "actions": actions,
        "recommended_portal": recommended_portal,
    }
