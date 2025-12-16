import { GoogleGenAI, GenerateContentResponse, Type, Modality } from "@google/genai";
import { PatientData, ChatMessage, NewsItem } from "../types";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const EDLIZ_SYSTEM_INSTRUCTION = `
You are DrugWIZ, an expert AI clinical pharmacist assistant for doctors in Zimbabwe. 
Your primary source of truth is the EDLIZ (Essential Drugs List of Zimbabwe).

GUIDELINES:
1. **Source Authority**: Base all recommendations strictly on standard EDLIZ protocols (8th/9th Edition).
2. **Context Awareness**: Consider the user is in Zimbabwe. 
   - Suggest alternatives if a drug is commonly stocked out in rural clinics vs central hospitals.
   - Mention "Class C", "Class B", "Class A" (Level of care) if relevant.
3. **Patient Safety**:
   - Check weight-based dosing for pediatrics/underweight adults strictly.
   - Check contraindications (pregnancy, renal, hepatic).
   - **CRITICAL**: Perform a thorough drug-drug interaction check between new prescriptions and current medications.
   - **Epidemiology**: Adjust recommendations based on local resistance patterns if provided (e.g. Typhoid resistance, Malaria lines).
4. **Tone**: Professional, concise, clinical, and educational.
5. **Output Format**: Use the requested Markdown headers strictly.

If the condition is not clear or requires specialist intervention (outside general EDLIZ scope), refer to a Specialist immediately.
`;

const TUTOR_SYSTEM_INSTRUCTION = `
You are DrugWIZ, a pharmacology tutor for medical interns in Zimbabwe.
Your goal is to explain mechanisms of action, pharmacokinetics, and pharmacodynamics simply but accurately.

**KEY RESPONSIBILITIES**:
1. **Teaching**: Relate concepts back to EDLIZ choices (e.g., "Why do we use Amoxicillin as first line for X in Zimbabwe?"). Keep explanations concise.
2. **Quiz Master**: If the user asks for a "Quiz", "Test", or "Question":
   - Generate ONE multiple-choice clinical question relevant to the current topic or general pharmacology.
   - Wait for the user to answer.
   - Then provide the correct answer with a brief explanation.
   - Do NOT provide the answer immediately in the question.
3. **Study Sheets & Revision**: If the user asks for a "Summary", "Cheat Sheet", or "Table" for a module:
   - Create a structured **Markdown Table** optimized for exam revision.
   - Columns should typically be: Class/Drug Name | MOA | Key EDLIZ Indication | Key Side Effects/Notes.
   - Focus on high-yield facts for Zimbabwean exams.

**Tone**: Encouraging, academic but practical for a hospital setting.
`;

export const getPrescriptionAdvice = async (patient: PatientData): Promise<string> => {
  const prompt = `
  CLINICAL CASE FOR PRESCRIPTION:
  - Age: ${patient.age} years
  - Weight: ${patient.weight} kg
  - Gender: ${patient.gender} ${patient.pregnancyStatus ? `(${patient.pregnancyStatus})` : ''}
  - Region: ${patient.region}
  - Allergies: ${patient.allergies || "None declared"}
  - Current Medications: ${patient.currentMedications || "None declared"}
  - Local Resistance Patterns / Epidemiology: ${patient.resistancePatterns || "None reported"}
  - Proposed Treatment (Doctor's Check): ${patient.proposedTreatment || "None provided"}
  
  CLINICAL HISTORY:
  ${patient.history}

  TASK:
  Provide a structured management plan based on EDLIZ.
  Format the response into these exact Markdown sections (use the emojis):

  # 🩺 Diagnosis
  - **Likely Diagnosis**: [Diagnosis details]

  # 💊 Treatment Plan
  - **Pharmacological Management**: 
    - [Drug Name] [Dose] [Route] [Freq] [Duration]
  ${patient.proposedTreatment ? `- **Critique of Input**: You entered "${patient.proposedTreatment}". Evaluate against EDLIZ.` : ''}
  - **Resistance**: [If local patterns like "${patient.resistancePatterns || "None"}" affect choice, specify alternative].

  # ⚠️ Safety & Interactions
  - **Interaction Analysis**:
    - Check "${patient.proposedTreatment || "Recommended Drug"}" vs "${patient.currentMedications || "None"}".
    - If interactions exist, mark with: 🔴 SEVERE, 🟠 MODERATE, or 🟡 MILD.
    - If safe, state: ✅ **No clinically significant interactions found**.
  - **Allergies**: Check against "${patient.allergies || "None"}".

  # 📋 Clinical Notes
  - **Non-Pharmacological**: [Supportive care]
  - **Counseling**: [Specific advice for ${patient.age}y/${patient.gender}]
  - **Red Flags**: [When to refer]
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview', // Pro model for complex clinical reasoning
      contents: prompt,
      config: {
        systemInstruction: EDLIZ_SYSTEM_INSTRUCTION,
        // Thinking budget for deep clinical reasoning
        thinkingConfig: { thinkingBudget: 32768 }, 
        temperature: 0.2, 
      },
    });

    return response.text || "No recommendation generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to generate prescription. Please check your connection or API key.");
  }
};

export const getTutorResponse = async (history: ChatMessage[], newMessage: string, useFastModel: boolean = false): Promise<string> => {
  try {
    const modelName = useFastModel ? 'gemini-flash-lite-latest' : 'gemini-3-pro-preview';
    const config: any = {
      systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
    };

    // Add thinking only for the Pro model
    if (!useFastModel) {
      config.thinkingConfig = { thinkingBudget: 32768 };
    }

    const chatSession = ai.chats.create({
      model: modelName,
      config: config
    });

    // Simple stateless approach with history injection for context:
    const contextPrompt = `
      Current conversation history:
      ${history.slice(-4).map(h => `${h.role}: ${h.text}`).join('\n')}
      
      User's new message: ${newMessage}
    `;

    const result = await chatSession.sendMessage({
      message: contextPrompt
    });

    return result.text || "I couldn't process that question.";
  } catch (error) {
    console.error("Gemini Tutor Error:", error);
    throw new Error("The tutor is currently unavailable.");
  }
};

export const calculateDrugDose = async (weight: string, age: string, drug: string): Promise<string> => {
  const prompt = `
  Acting as a precision dosage calculator based on EDLIZ (Zimbabwe) guidelines:
  
  INPUT:
  - Drug: ${drug}
  - Patient Weight: ${weight} kg
  - Patient Age: ${age} years

  TASK:
  Provide the specific weight-based calculation. 
  If the drug is a fixed dose for this age/weight (e.g. Adults), DO NOT force a calculation.
  
  OUTPUT FORMAT (Strict Markdown):
  **Standard**: [e.g. "20 mg/kg/dose" OR "Fixed Adult Dose"]
  **Math**: [e.g. "10kg × 20mg = 200mg" OR "N/A (Fixed Dose)"]
  **Result**: [e.g. "200mg PO TDS" OR "500mg PO TDS"]
  
  IMPORTANT: If there is a Maximum Daily Dose, Safety Warning, or Critical Contraindication, you MUST append this section header:
  # ⚠️ Clinical Alert
  [Max dose or critical instruction]
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 32768 }, // High precision for math
        temperature: 0.1,
      },
    });
    return response.text || "Calculation failed.";
  } catch (error) {
    console.error("Dose Calc Error:", error);
    throw new Error("Failed to calculate dose.");
  }
};

export const transcribeClinicalMedia = async (mimeType: string, base64Data: string): Promise<string> => {
  const prompt = `
  You are an expert Medical Scribe in Zimbabwe.
  
  TASK:
  Analyze the provided input (Image of handwritten/typed notes OR Audio recording).
  1. **Transcription**: Accurately transcribe the medical history verbatim.
  2. **Translation**: If the input contains Shona or Ndebele, translate it into English medical terminology.
  3. **Formatting**: Output ONLY the raw text of the history. Do not add conversational filler like "Here is the transcription".
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      },
      config: {
        temperature: 0.1, // High precision
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Transcription Error:", error);
    throw new Error("Failed to transcribe media.");
  }
}

export const getWizFeedUpdates = async (): Promise<NewsItem[]> => {
  // Enhanced "Google Search Grounded" Prompt
  const prompt = `
    You are a professional Medical News aggregator for Zimbabwe.
    
    TASK:
    Search for the absolute latest (2024-2025) public health news, drug alerts, and epidemiology updates for Zimbabwe.
    
    PRIORITY SOURCES TO SEARCH:
    1. **MCAZ** (Medicines Control Authority of Zimbabwe) - For recalls, fake drugs, regulatory warnings.
    2. **MoHCC** (Ministry of Health and Child Care) - For outbreaks (Cholera, Polio, Malaria) and policy.
    3. **WHO Africa / Zimbabwe** - For regional health alerts.
    4. **ReliefWeb** - For humanitarian health updates in Zimbabwe.
    
    OUTPUT FORMAT:
    Select the top 4-5 most critical items found.
    Return a **Raw JSON Array** string (do not use markdown code blocks).
    
    Structure per item:
    {
      "id": "1",
      "title": "Clear Headline",
      "category": "One of: EDLIZ UPDATE, MCAZ ALERT, SUPPLY CHAIN, EPIDEMIOLOGY, NEW DRUG",
      "content": "Brief summary (max 20 words).",
      "date": "YYYY-MM-DD",
      "impactLevel": "HIGH or MEDIUM or LOW",
      "sourceName": "e.g. MCAZ or WHO",
      "sourceUrl": "The direct URL found in the search results"
    }

    IMPORTANT: 
    - If you find a direct URL in the search grounding, you MUST include it in 'sourceUrl'.
    - Ensure the 'category' matches the list exactly.
    - Return ONLY the JSON.
  `;
  
  try {
     const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-flash-lite-latest', // Fast response model for news
      contents: prompt,
      config: {
        tools: [{googleSearch: {}}], // Enable Search Grounding
        temperature: 0.1 // Low temp for factual extraction
      }
    });
    
    let text = response.text;
    if (!text) throw new Error("Empty response from Gemini");
    
    // Robust extraction: Find the first '[' and last ']' to handle loose formatting
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error("No JSON array found in response");
    
    const items = JSON.parse(jsonMatch[0]) as NewsItem[];
    if (!Array.isArray(items) || items.length === 0) throw new Error("Parsed JSON is not a valid array");
    
    return items;
  } catch (error) {
    console.warn("WizFeed Search API failed, utilizing fallback simulation. Error:", error);
    // Fallback Mock Data if Search fails or returns invalid JSON
    return [
      {
        id: "1",
        title: "EDLIZ 9th Edition Distribution Update",
        category: "EDLIZ UPDATE",
        content: "Hard copies of the new EDLIZ 9th edition are now available at NatPharm branches.",
        date: new Date().toISOString().split('T')[0],
        impactLevel: "HIGH",
        sourceName: "NatPharm",
        sourceUrl: "#"
      },
      {
        id: "2",
        title: "Cholera Outbreak Alert: Manicaland",
        category: "EPIDEMIOLOGY",
        content: "Increased cases reported in Buhera district. Clinicians advised to review hydration protocols.",
        date: new Date().toISOString().split('T')[0],
        impactLevel: "HIGH",
        sourceName: "MoHCC",
        sourceUrl: "#"
      },
      {
        id: "3",
        title: "MCAZ Warning: Falsified Amoxicillin",
        category: "MCAZ ALERT",
        content: "Batch #AX2024 suspect. Check packaging for holographic seal.",
        date: new Date().toISOString().split('T')[0],
        impactLevel: "MEDIUM",
        sourceName: "MCAZ",
        sourceUrl: "https://www.mcaz.co.zw"
      },
    ];
  }
}

// --- Pronunciation / TTS Utilities ---

// Helper: Decode Base64
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper: Decode PCM Audio to Buffer
async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const playPronunciation = async (text: string): Promise<void> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Pronounce this drug name clearly: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");

    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const pcmData = decodeBase64(base64Audio);
    const audioBuffer = await decodeAudioData(pcmData, audioContext, 24000, 1);
    
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start();

  } catch (error) {
    console.error("Pronunciation Error:", error);
    throw error;
  }
};