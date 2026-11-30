# AIVARION Product Demo Shot Setup & Recording List

> Technical setup, pre-shot reset instructions, and precise cue points for recording the official under-3-minute video.

---

## Global Recording Parameters

- **Browser**: Google Chrome Desktop exclusively.
- **Window Size**: 1920 × 1080 (16:9 full HD).
- **Browser Zoom**: 100% (reset with `Ctrl + 0`).
- **Operating System Appearance**: Dark mode system theme; hide desktop icons and taskbar auto-hide recommended.
- **Environment**: Production preview build (`http://localhost:4173/` or hosted production domain).
- **Audio**: Single clear microphone track with the approved voiceover script verbatim.
- **Strict Prohibition**: Never open `.env.local`, API keys, Firebase settings, or DevTools network tab on camera.

---

## Pre-Recording Master Reset

Before commencing Shot 1:
1. Open Chrome in a new window or clean profile.
2. Navigate to `http://localhost:4173/app` → click **Settings** tab.
3. Scroll to **Local Data Sovereignty** → click **Clear All Local Data** → confirm dialog.
4. Verify all past chats, notes, and quiz records are cleared.
5. Close the app tab and navigate to `http://localhost:4173/` (Landing Page).
6. Ensure Wi-Fi / Ethernet is initially connected.

---

## Detailed Shot-by-Shot Setup

### Shot 1: Title & Hook
- **Timestamp**: `0:00 – 0:12`
- **Screen**: Fullscreen dark frame (`#0B0B0B`) showing the central AIVARION logo.
- **Pre-Shot Reset**: Ensure no cursor movement, notifications, or browser chrome bars.
- **Action**: Hold static on the logo card.
- **Voiceover**: *"What do you do when your AI stops working because the internet went out?"*
- **Visual Check**: High-contrast, clean typography and logo.

---

### Shot 2: The Real-World Problem
- **Timestamp**: `0:12 – 0:25`
- **Screen**: Landing page hero (`http://localhost:4173/`).
- **Pre-Shot Reset**: Scroll positioned at the top of the landing page.
- **Action**: Smoothly show the headline *"Intelligence Stays On Your Machine"*; briefly reveal the OS Wi-Fi icon switching to disconnected.
- **Voiceover**: *"For many people, this isn't rare. I live where the internet often goes down. When it does, my study tools and my AI assistant stop. I wanted something that keeps working."*
- **Visual Check**: 3D orbit sphere is visible; landing page renders smoothly offline.

---

### Shot 3: Introducing AIVARION
- **Timestamp**: `0:25 – 0:35`
- **Screen**: Landing page navigation header.
- **Pre-Shot Reset**: Cursor positioned above the right header.
- **Action**: Click the **Try AIVARION** CTA button in the header.
- **Voiceover**: *"This is AIVARION. It's a private AI workspace that works offline, and it asks before anything leaves your device. Let me show you."*
- **Visual Check**: Workspace loads immediately at `/app` without full page refresh or loading hitch.

---

### Shot 4A: Offline On-Device Answer (Version A — Gemini Nano Available)
- **Timestamp**: `0:35 – 1:00`
- **Screen**: Chat Assistant (`/app`).
- **Pre-Shot Reset**:
  - Mode toggle set to **On device** (`private_local`).
  - Confirm status indicator verifies model availability (`READY`).
  - Network Wi-Fi toggled completely **OFF**.
- **Action**:
  - Type in the input box: `"Explain photosynthesis in simple words."`
  - Press Enter or click Send.
  - Watch the animated three-dot indicator, followed by the response generation.
  - Highlight the bottom metadata label: `SOURCE: ON-DEVICE (LOCAL)`.
- **Voiceover**: *"The internet is now off. I ask a question. The answer comes from the model on this device, and the label says so. Nothing was sent."*
- **Visual Check**: Zero network activity; badge reads `SOURCE: ON-DEVICE (LOCAL)`.

---

### Shot 4B: Authentic Unavailable Handling (Version B — Laptop Without Gemini Nano)
- **Timestamp**: `0:35 – 1:00`
- **Screen**: Chat Assistant (`/app`).
- **Pre-Shot Reset**: Mode toggle set to **On device** (`private_local`).
- **Action**:
  - Point to the on-device status panel showing `UNAVAILABLE` and the diagnostic explanation.
  - Type a question into the prompt input and click Send.
  - Show that the app honestly reports the engine status, refuses to generate a fake response, and offers an explicit switch to Guarded Cloud.
- **Voiceover**: *"On this laptop, the on-device model isn't available, so Private Local won't answer. It shows the real status and never pretends. That's the rule the app is built on."*
- **Visual Check**: No made-up text; honest status reporting.

---

### Shot 5: Interactive Quiz with Deterministic Evaluation
- **Timestamp**: `1:00 – 1:25`
- **Screen**: Quiz view (`/app` sidebar → **Quiz**).
- **Pre-Shot Reset**: Reset previous attempts via Settings if any exist. Network remains **OFF**.
- **Action**:
  - Type topic `"photosynthesis"` into the subject input.
  - Click **Start Quiz** to generate the question.
  - Select one option and click **Submit Answer**.
  - Review the instant explanation and point to the stats bar (Score, Streak, Accuracy).
- **Voiceover**: *"I type any topic, and the quiz follows it. The model writes the question, but the app grades my answer with plain code, not with the model."*
- **Visual Check**: Topic follows "photosynthesis"; evaluation is instantaneous without model latency.

---

### Shot 6: Private Offline Notes Persistence
- **Timestamp**: `1:25 – 1:40`
- **Screen**: Personal Notes view (`/app` sidebar → **Personal Notes**).
- **Pre-Shot Reset**: Network remains **OFF**.
- **Action**:
  - Click **New Note**.
  - Type title: `"Biology Revision Notes"`.
  - Type body: `"Key concept: light energy converted into chemical energy."`.
  - Click **Save Note**.
  - Hard refresh the browser (`Ctrl + R` or `F5`) while still completely offline.
  - Show the note immediately reappears intact from IndexedDB.
- **Voiceover**: *"My notes are saved only on this device, and they're still here after a reload, with no connection."*
- **Visual Check**: Note loads cleanly from local IndexedDB; no network errors.

---

### Shot 7: Guarded Cloud Mode with User Approval Gate
- **Timestamp**: `1:40 – 2:20`
- **Screen**: Chat Assistant (`/app` sidebar → **Chat Assistant**).
- **Pre-Shot Reset**: Reconnect Wi-Fi / network.
- **Action**:
  - Switch mode to **Cloud** (or Hybrid).
  - Type prompt: `"Analyze the ethical implications of local-first AI."`
  - Click Send.
  - **Pause deliberately** when the **Review Payload Before Cloud Transmission** modal opens.
  - Show the exact text, sanitized token summary, and destination endpoint.
  - Click the **Approve & Transmit** button.
  - Show the response stream and point out the `SOURCE: CLOUD` badge.
- **Voiceover**: *"In Cloud mode, the app shows me exactly what it will send. Nothing goes out until I approve. I approve, and the answer comes back with the source shown."*
- **Visual Check**: Modal halts execution; transmission occurs only after the click; badge reads `SOURCE: CLOUD`.

---

### Shot 8: 7-Day Study Planner Dual Approval & Firestore Document
- **Timestamp**: `2:20 – 2:45`
- **Screen**: 7-Day Plan view (`/app` sidebar → **7-Day Cloud Plan**).
- **Pre-Shot Reset**: Ensure network is connected.
- **Action**:
  - Enter goal topic: `"Advanced Machine Learning in 7 Days"`.
  - Click **Generate Study Plan**.
  - **Approval 1**: Modal appears. Inspect payload. Click **Approve**.
  - The structured 7-day milestone table renders.
  - Click **Save Plan to Cloud Tasks**.
  - **Approval 2**: Confirmation modal opens. Click **Confirm & Save**.
  - Show the saved task confirmation card displaying the anonymous User ID and ISO timestamp.
- **Voiceover**: *"The plan needs two approvals: one before sending, and one before saving. The task appears in my account, and only my account can read it."*
- **Visual Check**: Two separate approvals are shown; task card displays anonymous UID; no API keys or Firestore console secrets are revealed.

---

### Shot 9: Closing & Open-Source Summary
- **Timestamp**: `2:45 – 2:58`
- **Screen**: Landing page footer / GitHub repository page.
- **Pre-Shot Reset**: Prepare browser tab with the GitHub repository.
- **Action**: Switch smoothly to the GitHub repository README.
- **Voiceover (Version A)**: *"AIVARION runs the private part on the device, sends only what I approve, and is open source. If a device can't run the on-device model, the app says so instead of faking an answer. Thank you."*
- **Voiceover (Version B)**: *"AIVARION runs the private part on the device, sends only what I approve, and is open source. If a device can't run the on-device model, the app says so instead of faking an answer. Judges on devices with Gemini Nano can test the offline path directly. The README explains how. Thank you."*
- **Visual Check**: Repository link, MIT license, and live application URL visible on screen.
