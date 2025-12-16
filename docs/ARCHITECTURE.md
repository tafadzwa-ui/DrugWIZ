# DrugWIZ Technical Architecture

## 1. System Overview
DrugWIZ is a React-based Single Page Application (SPA) designed as a clinical decision support tool for Zimbabwean healthcare professionals. It leverages the Google Gemini API (Multimodal) to process clinical text, audio, and images, providing output based on the EDLIZ (Essential Drugs List of Zimbabwe) guidelines.

## 2. Technology Stack

### Frontend Core
- **Framework**: React 19
- **Build Tool**: (Implied Vite/Webpack)
- **Language**: TypeScript
- **Styling**: Tailwind CSS (Utility-first, Dark Mode support)
- **Icons**: Lucide React

### AI & Integration
- **SDK**: `@google/genai` (Google Gemini SDK)
- **Models Used**:
  - `gemini-2.5-flash`: High-speed text generation, clinical reasoning, and math.
  - `gemini-2.5-flash-preview-tts`: Text-to-Speech for drug pronunciation.
  - `gemini-2.5-flash-native-audio-preview`: (Future/Roadmap) Real-time audio processing.

### Data & State
- **Local Persistence**: `localStorage` (User preferences, Doctor profile settings).
- **State Management**: React Hooks (`useState`, `useEffect`, `useContext` implied).
- **API Communication**: Client-side direct calls to Google AI Studio.

## 3. Application Structure

```text
/
├── components/
│   ├── Prescriber.tsx       # Core clinical logic & UI
│   ├── PrescriptionBuilder.tsx # Canvas & DOM based PDF generation
│   ├── Tutor.tsx            # Educational chat interface
│   ├── WIZFeed.tsx          # Simulated news/alerts feed
│   ├── Settings.tsx         # User preferences (Theme, Region)
│   ├── FeedbackModal.tsx    # User feedback collection
│   └── MarkdownRenderer.tsx # Specialized renderer for clinical text
├── services/
│   └── geminiService.ts     # API abstraction layer (Prompts & Calls)
├── types.ts                 # TS Interfaces (PatientData, NewsItem, etc.)
├── App.tsx                  # Root layout & Navigation
└── docs/                    # Architecture & Roadmap
```

## 4. Key Design Patterns

### Prompt Engineering Layer (`geminiService.ts`)
The application relies heavily on "System Instructions" to ground the AI.
- **EDLIZ Grounding**: The system prompt explicitly restricts the AI to Zimbabwe's Essential Drugs List.
- **Safety Rails**: Instructions include mandatory checks for weight-based dosing and drug interactions.
- **Structured Output**: While JSON mode is used for data (News), Markdown is preferred for clinical text to ensure readability and formatting flexibility.

### Multimodal Input Pipeline
1. **Audio/Image Capture**: Uses browser `MediaRecorder` API and `<input type="file">`.
2. **Preprocessing**: Converts Blobs to Base64.
3. **AI Processing**: Sends MIME-typed data to Gemini (`transcribeClinicalMedia`).
4. **Integration**: The result is appended to the `history` state in the form.

### Offline Resilience (Partial)
- **Caching**: The `WIZFeed` component implements a module-level cache (`feedCache`) to prevent unnecessary API calls and support ephemeral offline navigation.
- **Local Storage**: Critical user details (Doctor Name, Hospital) are saved locally to speed up the workflow.

## 5. Security Considerations
- **API Key**: Currently exposed client-side (Prototype/Demo phase). Production deployment requires a Proxy Server or Edge Function to hide `process.env.API_KEY`.
- **PHI (Personal Health Information)**: The app processes patient age/gender but does not currently store PII (Personally Identifiable Information) in a persistent cloud database. Data is ephemeral to the session.
