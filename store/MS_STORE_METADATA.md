# ExamLoop — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **ExamLoop**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | ExamLoop — Question bank, timed papers, Leitner review |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($24 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/examloop-lx/ |
| Web manifest URL | https://lm203688.github.io/examloop-lx/manifest.webmanifest |
| Package name | com.lxstudio.examloop |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/examloop-lx/ |

## Short description (43 chars, limit 100)

> Question bank, timed papers, Leitner review

## Long description

Build your own question bank, generate timed mock papers, get feedback, and review misses with Leitner spaced repetition. Works offline, bring your own Gemini key. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- Up to 20 hand-written questions/month + AI generation
- up to 20 AI generations/month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($24 once).

**FAQ**

- **Does it grade open-ended answers?** No. v1 uses multiple choice, so grading is instant and honest. Open-ended grading is out of scope.
- **Is the review system real spaced repetition?** It uses a simple Leitner box system: misses return sooner, correct answers return less often. It is not a laboratory-grade scheduler, and it runs entirely in your browser.
- **Where is my bank stored?** On your device in IndexedDB. Nothing is uploaded to us; question generation sends only the pasted material from your browser to your provider.
- **What does Pro cost?** $24 one-time, no subscription.

## Keywords (8)

exam, study, questions, practice, quiz, spaced repetition, review, local

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Local question bank with topic, difficulty and explanation |
| `screenshots/02-shot2.png` | Generate questions from your own notes (your own Gemini key) |
| `screenshots/03-shot3.png` | Build and take a timed paper with a progress bar |
| `screenshots/04-shot4.png` | Feedback shows what you missed, with the right answer |
| `screenshots/05-shot5.png` | Leitner spaced repetition brings misses back at the right time |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/examloop-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/examloop-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/examloop-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
