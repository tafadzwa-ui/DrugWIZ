# DrugWIZ Product Roadmap

## Vision
To become the standard digital companion for every doctor, nurse, and pharmacist in Zimbabwe, bridging the gap between static guidelines (EDLIZ) and real-time clinical decision-making.

---

## Phase 1: The Core (Current Status)
- [x] **EDLIZ Prescriber**: AI-driven drug recommendations based on patient demographics.
- [x] **Interaction Checker**: Real-time analysis of drug-drug interactions.
- [x] **PharmaTutor**: Educational module for interns.
- [x] **Prescription Builder**: Digital generation of printable/shareable Rx PDFs.
- [x] **Multimodal Input**: Voice notes and handwritten text recognition.

## Phase 2: Offline & Resilience (Q3 2024)
- [ ] **PWA Implementation**: Full Service Worker support to cache the App Shell and core EDLIZ data for use in rural clinics with no internet.
- [ ] **Local LLM Fallback**: Integration of `Gemini Nano` (Chrome Built-in AI) for basic text tasks when offline.
- [ ] **Data Compression**: Optimization of audio uploads for 2G/EDGE networks common in remote districts.

## Phase 3: Identity & Cloud (Q4 2024)
- [ ] **User Accounts**: Firebase Auth integration for Doctors to save settings across devices.
- [ ] **Patient History**: Secure, encrypted storage of past consultations (HIPAA/Local Regulation compliant).
- [ ] **Custom Formulary**: Allow hospitals to toggle "Out of Stock" items so the AI suggests available alternatives automatically.

## Phase 4: Integration & Scale (2025)
- [ ] **NatPharm API**: Real-time stock level checks from the National Pharmaceutical Company.
- [ ] **EHR Connectors**: HL7/FHIR support to push prescriptions directly to hospital systems (e.g., Impilo EHR).
- [ ] **Telemedicine**: "WIZConnect" to link rural nurses with central specialists via the app.
- [ ] **Local Language Voice**: Fine-tuned Shona and Ndebele voice interaction models.

---

## Architecture Evolution
1. **Current**: Client-Side React -> Gemini API.
2. **Next Step**: React -> Next.js Middleware (Security) -> Gemini API.
3. **Future**: React (Offline First) -> Sync Engine -> PostgreSQL (Cloud).
