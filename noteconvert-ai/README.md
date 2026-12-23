# NoteConvert AI — Handwritten Text to Digital Notes Converter

NoteConvert AI converts handwritten notebook images and PDFs (`JPG`, `JPEG`, `PNG`, `PDF`) into clean, editable, searchable, and downloadable digital documents (`PDF`, `DOCX`, `TXT`) using real server-side OCR and AI study tools.

## Folder Structure

```text
├── server.ts                    # Express server + Vite dev middleware + Gemini API routes
├── firestore.rules              # Hardened Firestore security rules
├── firebase-blueprint.json      # Firestore schema blueprint
├── firebase-applet-config.json  # Provisioned Firebase web config
├── index.html                   # App HTML entry point
├── src/
│   ├── main.tsx                 # React entry point
│   ├── index.css                # Tailwind v4 theme, fonts, and editor styles
│   ├── types.ts                 # Shared TypeScript interfaces & validation constants
│   ├── firebase.ts              # Firebase Auth/Firestore init & guest local storage fallback
│   ├── App.tsx                  # Page routing, auth state, and note library state
│   ├── components/
│   │   ├── Header.tsx           # Responsive 3-zone navigation bar
│   │   ├── Footer.tsx           # Site footer
│   │   ├── HomePage.tsx         # Landing page with hero and workflow sections
│   │   ├── ConvertDashboard.tsx # Upload, preview, OCR, editor, export & save dashboard
│   │   ├── RichEditorToolbar.tsx# Formatting, grammar check, copy, and clear toolbar
│   │   ├── AiStudyPanel.tsx     # Summary, key points, Q&A, and title/category tools
│   │   ├── MyNotesPage.tsx      # Search, filter, rename, delete, export & reopen notes
│   │   ├── AboutPage.tsx        # Project purpose and workflow overview
│   │   ├── ContactPage.tsx      # Validated contact form saved to Firestore
│   │   └── ErrorBoundary.tsx    # Graceful runtime error boundary
│   └── utils/
│       ├── noteUtils.ts         # Pure text parsing, validation, search/filter utilities
│       ├── noteUtils.test.ts    # Unit tests (node:test)
│       ├── exportUtils.ts       # Real PDF, DOCX, and TXT file generators
│       └── sanitize.ts          # DOMPurify HTML sanitizer
└── package.json
```

## Running Locally in VS Code

1. Open the project folder in **VS Code**.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and set your server-side Gemini API key:
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   APP_URL="http://localhost:3000"
   ```
4. Start the development server (runs both Express API routes and Vite):
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` in your browser.

### Optional Commands
- Run unit tests: `npx --yes tsx --test src/utils/noteUtils.test.ts`
- Type-check: `npm run lint`
- Build production bundle: `npm run build`

## Optional Authentication Notes
- **Google Sign-In** is pre-configured through Firebase Auth to sync notes across devices in Firestore.
- Without signing in, notes are saved locally in your browser so you can use the app immediately.
- To enable **Email/Password Sign-In**, open your Firebase Console → Authentication → Sign-in method → enable **Email/Password**.
