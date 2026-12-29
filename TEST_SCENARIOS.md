# AlertMitra AI — End-to-End Test Scenarios (Phase 8)

Run both servers first:
- **Backend (`backend/`):** `uvicorn app.main:app --reload` → `http://localhost:8000`
- **Frontend (`frontend/`):** `npm run dev` → `http://localhost:5173`

Also run `npm run build` inside `frontend/` to confirm zero production build errors.

---

## Scenario 1: Suspicious Bank Call (No Money Lost Yet)
- **Channel:** Phone Call (`call`)
- **Input (Telugu/English):** `"Someone called claiming to be SBI bank officer saying my account will be blocked and asked for OTP."`
- **Expected:**
  - Voice Status Bar speaks opening question automatically (`Auto-Speak: ON`).
  - Adaptive Interview skips channel question and asks relevant follow-ups (never asking for the actual OTP!).
  - Scam Details hides Email field automatically and shows Phone field.
  - Incident Assessment → **`Banking Impersonation`** / **`OTP Fraud`**, **`HIGH`** urgency.
  - Action Checklist → *"Do NOT click / hang up"*, *"Verify via official bank app"*, and **Chakshu (`sancharsaathi.gov.in`)**.
  - AP Reporting Assistant highlights **Option A: Chakshu**.

## Scenario 2: Unauthorized UPI Money Debit (Urgent Financial Loss)
- **Channel:** SMS / Phone Call
- **Loss Amount:** `12000`
- **UTR:** `435612345678` *(or leave blank to test Missing Information alert!)*
- **Expected:**
  - Immediate spoken urgent alert: **Call 1930 / Bank / `cybercrime.gov.in`**.
  - Incident Assessment → **`UPI Fraud`**, **`HIGH`** urgency, lists `Missing Information` if UTR is blank.
  - Action Checklist prioritizes **Call 1930**, **Freeze card/account**, **`cybercrime.gov.in`**, and **NPCI dispute**.
  - AP Reporting Assistant recommends **Option B: Financial Cyber Fraud (`1930` & `cybercrime.gov.in`)**.
  - Editable Telugu & English complaints include `INR 12000` and NEVER invent missing details or include OTP/PIN/passwords.

## Scenario 3: Fake KYC / Electricity Disconnection SMS + Shortened Link
- **Channel:** SMS
- **URL:** `http://bit.ly/update-kyc.apk`
- **Message:** `"Your electricity will be disconnected tonight. Click the link to update KYC."`
- **Expected:**
  - Indicator Analyzer flags **`http://`**, **URL shortener (`bit.ly`)**, **unofficial KYC keyword**, and **`.apk` download risk** — **NEVER opens or fetches the URL!**
  - Displays URL strictly as plain monospace text (not clickable).
  - Honestly labels verification source as **Preliminary assessment** (unless `GOOGLE_SAFE_BROWSING_API_KEY` or `VIRUSTOTAL_API_KEY` is configured in `backend/.env`).
  - Incident Assessment → **`Electricity Bill Scam`** / **`Fake KYC`** / **`Phishing`**.

## Scenario 4: Suspicious Email Impersonating a Bank
- **Channel:** Email (`email`)
- **Email:** `sbi-kyc-alert@gmail.com`
- **Expected:**
  - Scam Details hides Phone field and shows Email field automatically.
  - Indicator Analyzer flags **free-email domain (`gmail.com`) impersonating SBI** → **`Known warning signals found`**.

## Scenario 5: Telegram Part-Time Job / Investment Scam
- **Input:** `"A Telegram group offered daily money for rating videos and asked me to pay a registration fee deposit."`
- **Expected:**
  - Incident Assessment → **`Job Scam`** (or **`Investment Scam`** secondary).
  - Action Checklist includes *"Stop sending any further deposits, taxes, or unlock fees"*.

## Scenario 6: Government / Police "Digital Arrest" Video Call
- **Input:** `"Police called on video call saying a customs parcel with illegal items is in my name and demanded digital arrest verification money."`
- **Expected:**
  - Incident Assessment → **`Government Impersonation`**, **`HIGH`** urgency.
  - Action Checklist includes *"Disconnect the video call & speak to a trusted family member"*.

## Privacy & Security Verification
1. On **Scam Details**, verify **Save Incident** stays disabled until **Privacy Consent** is checked.
2. Enter `"OTP is 123456"` in message text → confirm red warning appears AND complaint generator replaces secret with `[REMOVED_FOR_SAFETY]`.
3. Click **Delete** on a saved incident → confirm it disappears after page refresh.
4. Click **`PROCEED TO OFFICIAL COMPLAINT`** → verify official portal opens in a **new tab**, side-by-side field mapping appears, and AlertMitra explicitly states **"Status: Complaint NOT submitted yet!"**.
