<div align="center">
<img src="public/favicon.png" width="120" alt="AIVARION logo" />
<h1>AIVARION</h1>

<p>
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3C1361?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Firebase%20AI%20Logic-FFA000?style=for-the-badge&logo=firebase&logoColor=white" alt="Firebase AI Logic" />
  <img src="https://img.shields.io/badge/Chrome%20Prompt%20API-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome Prompt API" />
  <img src="https://img.shields.io/badge/License-MIT-FF2DA8?style=for-the-badge" alt="MIT License" />
</p>

<p><em>Think freely. Your data stays with you.</em></p>

**[Live demo](https://aivarion.vercel.app/)** · **[Demo video](https://youtu.be/IUtwfhcIBQc)**

</div>

## 📖 Overview

**AIVARION** is a private AI workspace that works without an internet connection when your device supports on-device AI. It answers questions, builds quizzes from any topic you type, and keeps your notes on your device. When you want more power, it can use a cloud model, but only after you approve the exact text that will be sent.

Built for the **#BuildHybridAI 2026** hackathon using **Firebase AI Logic** hybrid inference, Chrome's built-in **Prompt API (Gemini Nano)**, **Cloud Firestore**, and **Firebase App Check**.

<br>

## ✨ Features

| | Feature | Description |
|---|---|---|
| 🔒 | **Private Local mode** | Answers run on your device with Gemini Nano. This mode never calls the cloud. |
| ⚖️ | **Hybrid Auto mode** | Prefers the device. If it can't answer, you approve a cloud request first. No silent fallback. |
| ☁️ | **Cloud mode** | A cloud Gemini model answers after you approve the exact text in a preview. |
| 🧠 | **Quiz** | Type any topic. The model writes the question; the app grades your answer with plain code. |
| 📝 | **Notes** | Create, edit, search, and delete notes. Stored only in this browser. |
| 📅 | **7-day plan** | Two approvals: one before sending, one before saving to Firestore. |
| 🛡️ | **Sanitiser** | Removes email addresses and phone numbers before any cloud request. |

<br>

## 🧭 How It Works

1. **Choose a mode:** Private Local, Hybrid Auto, or Cloud.
2. **Ask:** type a question, a topic, or a plan request.
3. **Route:** the app sends the request to the device or, only with your approval, to the cloud.
4. **Review:** check the source label on each reply: on-device or cloud.
5. **Save:** notes and quiz results stay on your device. Approved plans are saved to your account.

<br>

## 🏗️ Architecture

AIVARION is a React and TypeScript single-page app. Local data lives in IndexedDB through Dexie. Cloud features use Firebase AI Logic, Cloud Firestore, and App Check.

```mermaid
flowchart TD
    U["You"] --> UI["React app"]
    UI --> R{"Mode router"}

    R -->|Private Local| L["On-device model<br/>Firebase AI Logic, ONLY_ON_DEVICE"]
    L --> LC["Chrome Gemini Nano"]

    R -->|Hybrid Auto| H["Try on device first"]
    H -->|not available| G1["Approval gate"]

    R -->|Cloud| G1
    G1 --> SAN["Sanitiser<br/>removes emails and phone numbers"]
    SAN --> CL["Cloud Gemini<br/>Firebase AI Logic, ONLY_IN_CLOUD"]

    UI --> DB[("IndexedDB<br/>notes, chats, quizzes")]
    UI -->|plan approved| G2["Approval to save"]
    G2 --> FS[("Cloud Firestore<br/>tasks")]

    AU["Anonymous auth"] -.-> FS
    AC["App Check"] -.-> CL
    AC -.-> FS

    classDef dark fill:#0B0B0B,stroke:#FF2DA8,stroke-width:2px,color:#FFFFFF;
    classDef gate fill:#FF2DA8,stroke:#FF2DA8,color:#0B0B0B,font-weight:bold;
    classDef status fill:#0B0B0B,stroke:#D4FF3F,stroke-width:2px,color:#D4FF3F;

    class U,UI,R,L,H,SAN,CL,DB,FS,AU,AC dark;
    class G1,G2 gate;
    class LC status;

    linkStyle default stroke:#FF2DA8,stroke-width:1.5px;
```

<br>

## 🚀 Getting Started

### Prerequisites

| Tool | Version |
|---|---|
| Node.js | 20 or newer |
| npm | 10 or newer |
| Google Chrome (Desktop) | 139 or newer, for Private Local mode |

### 1. Clone and install

```bash
git clone https://github.com/[your-username]/AIVARION.git
cd AIVARION
npm install
```

### 2. Configure Firebase

```bash
cp .env.example .env.local
```

Open `.env.local` and paste your Firebase web config values. These are public web identifiers, not secrets. Never commit a service account file or a private key.

### 3. Run

```bash
npm run dev        # development server at http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview    # http://localhost:4173
```

<br>

## 🔌 Enabling On-Device AI in Chrome

1. Open `chrome://flags`, set **Prompt API** to **Enabled**, and click **Relaunch**.
2. Open `chrome://settings/ai` and turn on **On-device AI**.
3. Open `chrome://components`, click **Check for update** on **Optimization Guide On Device Model**, and wait for the download to finish. It can take a long time on a slow connection.
4. Reload AIVARION. The status panel shows **READY** when the model is available.

> ⚠️ **If the status stays UNAVAILABLE**, your device may not meet Chrome's requirements for the on-device model. AIVARION shows the real status and does not fake an answer. Use **Cloud mode** instead.

<br>

## 🧪 Testing

**Offline check (Private Local):** select Private Local, confirm READY, turn off your connection, and ask a question. The answer should appear with the on-device label.

**Cloud approval check:** select Cloud, send a message, and confirm the preview appears before anything is sent. Check that emails and phone numbers are removed, then approve.

**Study plan check:** request a plan, approve it, then approve saving. The task should appear in Firestore under your user ID.

**Automated tests:**

```bash
npm run test
npm run build
```

<br>

## 🔒 Security & Privacy

- **Owner-only Firestore rules:** each user reads and writes only their own task documents. All other collections are denied. See `firestore.rules`.
- **App Check:** Firebase requests must come from the app. Debug tokens are for development only.
- **Anonymous accounts:** each browser profile gets its own anonymous user.
- **No secrets in git:** `.env.local`, service account files, and private keys are ignored.
- **Approval before cloud:** nothing leaves the device without your approval.

> **Limit:** notes and chats are stored in the browser's IndexedDB as plain text. They are not encrypted. Use a separate Chrome profile on a shared computer.

<br>

## ⚠️ Known limitations

- Chats, notes, and quiz history are stored unencrypted in the browser's IndexedDB.
- The app has no rate limiting, and usage is limited only by Firebase quotas and budget alerts set by the owner.
- The Firebase JavaScript SDK has transitive dependency advisories reported by `npm audit` (`@grpc/grpc-js` and `websocket-driver`, Node-side), which are tracked for a future upgrade.
- On-device inference needs Chrome Desktop 139 or higher and a device that supports Gemini Nano, while unsupported devices show `UNAVAILABLE` and do not answer in Private Local mode.
- Clearing local data does not sign out the anonymous session or delete remote tasks.
- The sanitiser removes emails and phone numbers only and does not catch every personal detail in free text.
- Security test cases in `docs/security-tests.md` are documented but not yet run automatically.

<br>

## 📄 License

AIVARION is released under the **MIT License**. See [LICENSE](LICENSE).

<br>

<div align="center">

*Think freely. Your data stays with you.*

</div>