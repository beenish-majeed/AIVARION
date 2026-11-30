# AIVARION Product Demo Checklist

> Pre-recording guidelines and verification checklist for the under-3-minute official demo video.

---

## Do Not Show List (Strict Compliance)

Before and during recording, ensure none of the following appear on screen at any time:
- [ ] `.env.local` or any environment configuration file.
- [ ] Any API keys (Firebase, Google AI Studio, Gemini, App Check debug tokens).
- [ ] Firebase Console or Firebase project settings pages.
- [ ] Chrome DevTools Network tab or sensitive console output.
- [ ] Real personal names, email addresses, phone numbers, or credentials.

---

## Pre-Recording Setup

1. **Browser**: Chrome Desktop in a clean window or Incognito mode (1920×1080 resolution, 100% zoom).
2. **Environment**: Production preview build (`http://localhost:4173/` or hosted production URL).
3. **Data Reset**: Navigate to **Settings** → click **Clear All Local Data** so the workspace starts fresh.
4. **Theme**: Open in default Dark Mode.
5. **Hardware Route**:
   - If on-device Gemini Nano is installed and availability is `'available'`, use **Version A**.
   - If on-device model is unavailable on the recording machine, use **Version B**.

---

## Version A: On-Device Model Available

| Time | Screen | Action | Expected Result | Feature Status | Result |
|---|---|---|---|---|:---:|
| **0:00–0:12** | Dark frame with AIVARION logo | Hold still on title card / opening screen | Clean brand logo visible on dark background | **WORKING** | [ ] |
| **0:12–0:25** | Landing page hero | Show hero section; show OS Wi-Fi / network disconnected | Hero renders smoothly offline without missing assets | **WORKING** | [ ] |
| **0:25–0:35** | Landing page CTA to App | Click **Try AIVARION** | Instant transition to `/app` (AppShell) workspace | **WORKING** | [ ] |
| **0:35–1:00** | Chat Assistant (Private Local) | Confirm status panel shows `READY`. Disconnect Wi-Fi. Ask *"Explain photosynthesis in simple words."* | Streaming response finishes locally; displays badge `SOURCE: ON-DEVICE (LOCAL)`. Zero network calls made | **WORKING** | [ ] |
| **1:00–1:25** | Quiz View | Open Quiz, type topic *"photosynthesis"*, answer 1 question, click Submit | Question reflects photosynthesis; code-based grading evaluates answer without AI model call; stats row updates | **WORKING** | [ ] |
| **1:25–1:40** | Notes View | Create a new note with title and body; reload browser while Wi-Fi is still off | Note persists immediately from local IndexedDB after reload without internet | **WORKING** | [ ] |
| **1:40–2:20** | Guarded Cloud Chat | Reconnect Wi-Fi. Switch mode to **Cloud**. Type prompt and send. Pause on preview modal. Inspect payload. Click **Approve**. | Payload preview modal halts transmission; inspects payload; clicking Approve sends request; reply displays `SOURCE: CLOUD` badge | **WORKING** | [ ] |
| **2:20–2:45** | 7-Day Study Plan | Open Plan view. Request 7-day study plan. Approve request in modal. Review plan. Approve saving to Firestore. Inspect task record. | Step 1 approval requests cloud plan; Step 2 approval writes task to user's Firestore document. User ID and timestamp shown without any secrets | **WORKING** | [ ] |
| **2:45–2:58** | Closing Screen | Return to Landing Page; show GitHub repository and live project link | Clean closing presentation; repository and open-source links visible | **WORKING** | [ ] |

---

## Version B: On-Device Model Unavailable on Recording Machine

*Use this path if the recording laptop does not have Chrome Gemini Nano installed.*

| Time | Screen | Action | Expected Result | Feature Status | Result |
|---|---|---|---|---|:---:|
| **0:00–0:12** | Dark frame with AIVARION logo | Hold still on title card / opening screen | Clean brand logo visible on dark background | **WORKING** | [ ] |
| **0:12–0:25** | Landing page hero | Show hero section; show OS Wi-Fi / network disconnected | Hero renders smoothly offline without missing assets | **WORKING** | [ ] |
| **0:25–0:35** | Landing page CTA to App | Click **Try AIVARION** | Instant transition to `/app` (AppShell) workspace | **WORKING** | [ ] |
| **0:35–1:00** | Chat Assistant (Status Handling) | Select **Private Local**. Status shows `UNAVAILABLE` with real device explanation. Ask a question. | App displays real status, refuses to generate a fake response, provides honest non-dead-end switch to Cloud | **WORKING** | [ ] |
| **1:00–1:25** | Quiz View | Open Quiz, type topic *"photosynthesis"*, answer 1 question, click Submit | Question reflects photosynthesis; deterministic code-based grading evaluates answer; stats row updates | **WORKING** | [ ] |
| **1:25–1:40** | Notes View | Create a new note with title and body; reload browser while Wi-Fi is still off | Note persists immediately from local IndexedDB after reload without internet | **WORKING** | [ ] |
| **1:40–2:20** | Guarded Cloud Chat | Switch mode to **Cloud**. Type prompt and send. Pause on preview modal. Inspect payload. Click **Approve**. | Payload preview modal halts transmission; inspects payload; clicking Approve sends request; reply displays `SOURCE: CLOUD` badge | **WORKING** | [ ] |
| **2:20–2:45** | 7-Day Study Plan | Open Plan view. Request 7-day study plan. Approve request in modal. Review plan. Approve saving to Firestore. Inspect task record. | Step 1 approval requests cloud plan; Step 2 approval writes task to user's Firestore document. User ID and timestamp shown without any secrets | **WORKING** | [ ] |
| **2:45–2:58** | Closing Screen | Return to Landing Page; show GitHub repo, live link, and README note for judges with Gemini Nano | Clean closing presentation; README guidance for judges to test offline Gemini Nano directly | **WORKING** | [ ] |
