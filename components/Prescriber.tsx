import React, { useState, useRef } from 'react';
import { PatientData, Gender, Region } from '../types';
import { getPrescriptionAdvice, calculateDrugDose, transcribeClinicalMedia } from '../services/geminiService';
import { MarkdownRenderer } from './MarkdownRenderer';
import { PrescriptionBuilder } from './PrescriptionBuilder';
import { 
  AlertCircle, Loader2, Stethoscope, ChevronRight, Tablets, 
  CheckCircle2, User, MapPin, Scale, Calendar, AlertTriangle, 
  Copy, RotateCcw, ArrowRight, Calculator, X, Microscope, Plus,
  Camera, Mic, StopCircle, Share2, Info, Zap, GraduationCap, Printer
} from 'lucide-react';

const COMMON_ZIM_INTERACTIONS = [
  {
    pair: "Dolutegravir (DTG) + Iron/Calcium/Antacids",
    effect: "Reduced absorption of DTG (Virological failure risk).",
    action: "Separate doses: DTG 2hrs before or 6hrs after cations.",
    severity: "MODERATE"
  },
  {
    pair: "Rifampicin + Oral Contraceptives",
    effect: "Reduced contraceptive efficacy (CYP inducer).",
    action: "Use barrier methods or switch to DMPA (Depo).",
    severity: "SEVERE"
  },
  {
    pair: "Rifampicin + Atazanavir/Ritonavir",
    effect: "Sub-therapeutic ARV levels.",
    action: "Consult guidelines (often contraindicated or dose adjust).",
    severity: "SEVERE"
  },
  {
    pair: "ACE Inhibitors (Enalapril) + K+ Spoilers",
    effect: "Severe Hyperkalemia.",
    action: "Monitor U&E. Avoid routine K+ supplements.",
    severity: "SEVERE"
  },
  {
    pair: "Fluconazole + Warfarin",
    effect: "Increased INR (Bleeding risk).",
    action: "Reduce Warfarin dose & monitor INR frequently.",
    severity: "SEVERE"
  },
  {
    pair: "Sildenafil + Nitrates",
    effect: "Severe, fatal hypotension.",
    action: "Contraindicated.",
    severity: "SEVERE"
  },
  {
    pair: "Alcohol + Metronidazole",
    effect: "Disulfiram-like reaction (Vomiting, flushing).",
    action: "Avoid alcohol during and 48h after course.",
    severity: "MODERATE"
  }
];

interface PrescriberProps {
  defaultRegion: Region;
  onNavigateToTutor?: (query: string) => void;
}

export const Prescriber: React.FC<PrescriberProps> = ({ defaultRegion, onNavigateToTutor }) => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [doseCalcResult, setDoseCalcResult] = useState<string | null>(null);
  const [calculatingDose, setCalculatingDose] = useState(false);
  const [showInteractions, setShowInteractions] = useState(false);
  const [showRxBuilder, setShowRxBuilder] = useState(false);
  
  // Media Input State
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState<PatientData>({
    age: '',
    weight: '',
    gender: Gender.MALE,
    region: defaultRegion,
    allergies: '',
    currentMedications: '',
    resistancePatterns: '',
    history: '',
    pregnancyStatus: '',
    proposedTreatment: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleGenderSelect = (gender: Gender) => {
    setFormData(prev => ({ ...prev, gender }));
  };

  const addResistancePattern = (pattern: string) => {
    setFormData(prev => {
      const current = prev.resistancePatterns || '';
      if (current.includes(pattern)) return prev;
      return {
        ...prev,
        resistancePatterns: current ? `${current}, ${pattern}` : pattern
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.history || !formData.age || !formData.weight) {
      alert("Please fill in the required fields (Age, Weight, History)");
      return;
    }

    setLoading(true);
    setResult(null);
    try {
      const response = await getPrescriptionAdvice(formData);
      setResult(response);
    } catch (error) {
      setResult("Error: Unable to fetch prescription advice. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  const handleCalculateDose = async () => {
    if (!formData.proposedTreatment) {
      alert("Please enter a drug name in the field first.");
      return;
    }
    
    // Optional: Warn if weight/age are missing as calculation depends on them
    if (!formData.weight || !formData.age) {
        if(!confirm("Age and Weight are missing. The calculation will be generic. Continue?")) {
            return;
        }
    }

    setCalculatingDose(true);
    try {
      const res = await calculateDrugDose(formData.weight || "Unknown", formData.age || "Unknown", formData.proposedTreatment);
      setDoseCalcResult(res);
    } catch (e) {
      setDoseCalcResult("Error calculating dose.");
    } finally {
      setCalculatingDose(false);
    }
  };

  const handleShareToWhatsApp = () => {
    if (!result) return;
    
    // Format for WhatsApp
    let waText = result
      .replace(/\*\*(.*?)\*\*/g, '*$1*') // Bold **text** -> *text*
      .replace(/^#+\s*(.*$)/gm, '*$1*')   // Headers # Text -> *Text*
      .replace(/\[(.*?)\]/g, '')          // Remove link brackets
      .replace(/^\s*-\s/gm, '• ');        // Dashes to bullets

    const signature = "\n\nGenerated by DrugWIZ - Zim EDLIZ Assistant";
    waText += signature;

    navigator.clipboard.writeText(waText).then(() => {
      alert("Copied to clipboard! Ready to paste into WhatsApp.");
    });
  };

  // --- Media Helpers ---
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingMedia(true);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            // strip prefix
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const text = await transcribeClinicalMedia(file.type, base64Data);
      setFormData(prev => ({ ...prev, history: prev.history + (prev.history ? '\n' : '') + text }));
    } catch (err) {
      alert("Failed to process image/audio.");
    } finally {
      setIsProcessingMedia(false);
      // Reset input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        const audioChunks: Blob[] = [];

        mediaRecorder.ondataavailable = (event) => {
          audioChunks.push(event.data);
        };

        mediaRecorder.onstop = async () => {
          setIsProcessingMedia(true);
          const audioBlob = new Blob(audioChunks, { type: 'audio/webm' }); // Chrome default
          // Convert blob to base64
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          reader.onloadend = async () => {
            const base64String = (reader.result as string).split(',')[1];
             try {
                // Determine mime type (gemini supports specific types, webm usually works or needs transcode)
                // For simplicity assuming the model handles the container or we send generic audio
                const text = await transcribeClinicalMedia('audio/webm', base64String);
                setFormData(prev => ({ ...prev, history: prev.history + (prev.history ? '\n' : '') + text }));
             } catch (e) {
                alert("Audio transcription failed.");
             } finally {
                setIsProcessingMedia(false);
                stream.getTracks().forEach(track => track.stop());
             }
          };
        };

        mediaRecorder.start();
        setIsRecording(true);
      } catch (err) {
        alert("Microphone access denied or not supported.");
      }
    }
  };

  const getInteractionStyle = (severity: string) => {
    switch (severity) {
      case 'SEVERE': 
        return {
           container: "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-900/40",
           title: "text-red-900 dark:text-red-200",
           icon: "text-red-600 dark:text-red-400",
           badge: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-red-200 dark:border-red-800"
        };
      case 'MODERATE':
        return {
           container: "bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-900/40",
           title: "text-orange-900 dark:text-orange-200",
           icon: "text-orange-600 dark:text-orange-400",
           badge: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 border-orange-200 dark:border-orange-800"
        };
      default:
         return {
           container: "bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700",
           title: "text-slate-800 dark:text-slate-200",
           icon: "text-slate-500",
           badge: "bg-slate-100 text-slate-600"
         };
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 animate-fade-in">
      <PrescriptionBuilder 
        isOpen={showRxBuilder}
        onClose={() => setShowRxBuilder(false)}
        patientData={formData}
        adviceContent={result}
      />

      {/* Input Section */}
      <div className="md:col-span-5 space-y-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 transition-colors">
          <h2 className="text-lg font-bold text-brand-navy dark:text-blue-400 mb-4 flex items-center gap-2">
            <User size={20} /> Patient Profile
          </h2>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">Age (Years)</label>
                <input 
                  type="number" 
                  name="age"
                  required
                  value={formData.age}
                  onChange={handleInputChange}
                  className="w-full p-2.5 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  placeholder="e.g. 25"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">Weight (kg)</label>
                <input 
                  type="number" 
                  name="weight"
                  required
                  value={formData.weight}
                  onChange={handleInputChange}
                  className="w-full p-2.5 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  placeholder="e.g. 60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">Gender</label>
              <div className="flex gap-2">
                {[Gender.MALE, Gender.FEMALE].map(g => (
                  <button
                    type="button"
                    key={g}
                    onClick={() => handleGenderSelect(g)}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      formData.gender === g 
                        ? 'bg-brand-navy dark:bg-blue-600 text-white shadow-md' 
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            
            {formData.gender === Gender.FEMALE && (
               <div>
                  <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">Pregnancy / Lactation Status</label>
                  <select 
                    name="pregnancyStatus"
                    value={formData.pregnancyStatus}
                    onChange={handleInputChange}
                    className="w-full p-2.5 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 dark:[color-scheme:dark]"
                  >
                    <option value="">Not Pregnant / Unknown</option>
                    <option value="First Trimester">First Trimester</option>
                    <option value="Second Trimester">Second Trimester</option>
                    <option value="Third Trimester">Third Trimester</option>
                    <option value="Breastfeeding">Breastfeeding</option>
                  </select>
               </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-1">Region (Epidemiology)</label>
              <select 
                name="region"
                value={formData.region}
                onChange={handleInputChange}
                className="w-full p-2.5 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 dark:[color-scheme:dark]"
              >
                {Object.values(Region).map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </form>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 transition-colors">
           <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Clinical History & Symptoms</label>
              <div className="flex gap-2">
                <input 
                  type="file" 
                  accept="image/*,audio/*" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                />
                <button 
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors" 
                  title="Upload Image/Audio Notes"
                >
                  <Camera size={16} />
                </button>
                <button 
                  type="button"
                  onClick={toggleRecording}
                  className={`${isRecording ? 'text-red-500 animate-pulse' : 'text-slate-400 hover:text-brand-navy dark:hover:text-blue-400'} transition-colors`} 
                  title="Record Voice Note"
                >
                  {isRecording ? <StopCircle size={16} /> : <Mic size={16} />}
                </button>
              </div>
           </div>
           
           {isProcessingMedia ? (
             <div className="h-32 bg-blue-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="animate-spin" />
                <span className="text-xs">Processing Input...</span>
             </div>
           ) : (
             <textarea 
                name="history"
                value={formData.history}
                onChange={handleInputChange}
                className="w-full p-3 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 focus:border-transparent outline-none transition-all h-32 resize-none"
                placeholder="Enter patient history, symptoms, or vitals..."
              />
           )}
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 transition-colors">
          <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase mb-2">Current Meds & Allergies</label>
          <input 
            type="text" 
            name="currentMedications"
            value={formData.currentMedications}
            onChange={handleInputChange}
            className="w-full p-2.5 mb-2 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 transition-all"
            placeholder="Current Medications..."
          />
           <input 
            type="text" 
            name="allergies"
            value={formData.allergies}
            onChange={handleInputChange}
            className="w-full p-2.5 bg-blue-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 transition-all"
            placeholder="Allergies (e.g. Penicillin)..."
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white py-4 rounded-xl shadow-lg shadow-brand-navy/20 dark:shadow-none font-bold flex items-center justify-center gap-2 transition-all transform active:scale-[0.98]"
        >
          {loading ? (
            <>
              <Loader2 className="animate-spin" />
              <span>Analyzing EDLIZ Protocols...</span>
            </>
          ) : (
            <>
              <Stethoscope />
              <span>Generate Prescription Plan</span>
            </>
          )}
        </button>
      </div>

      {/* Output Section */}
      <div className="md:col-span-7 space-y-4">
        {/* Quick Dose Calculator */}
        <div className="bg-blue-50 dark:bg-slate-800 border border-blue-100 dark:border-slate-700 p-4 rounded-xl flex flex-col sm:flex-row items-center gap-3 transition-colors">
           <div className="bg-white dark:bg-slate-700 p-2 rounded-full text-blue-600 dark:text-blue-400 shadow-sm hidden sm:block">
             <Calculator size={20} />
           </div>
           <div className="flex-1 w-full">
              <input 
                type="text" 
                name="proposedTreatment"
                value={formData.proposedTreatment}
                onChange={handleInputChange}
                className="w-full bg-transparent border-none text-sm font-medium placeholder-blue-300 dark:placeholder-slate-500 focus:ring-0 text-blue-900 dark:text-blue-100"
                placeholder="Type Drug Name to Check Dose / Interactions..."
              />
           </div>
           <button 
            onClick={handleCalculateDose}
            disabled={calculatingDose}
            className="text-xs font-bold bg-blue-600 hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 text-white px-3 py-2 rounded-lg transition-colors shrink-0 flex items-center gap-1.5 shadow-sm"
           >
             {calculatingDose ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} className="fill-current" />}
             {calculatingDose ? 'Checking...' : 'Quick Check'}
           </button>
        </div>

        {/* High-Yield Interaction Reference */}
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-3 rounded-xl transition-all shadow-sm">
          <button 
            onClick={() => setShowInteractions(!showInteractions)}
            className="flex items-center justify-between w-full text-left"
          >
             <div className="flex items-center gap-2 text-brand-navy dark:text-blue-400 font-bold text-xs sm:text-sm uppercase tracking-wide">
               <Zap size={16} className="fill-brand-navy dark:fill-blue-400" />
               <span>High-Yield Zim Interactions Checklist</span>
             </div>
             <ChevronRight size={16} className={`text-slate-400 transition-transform duration-200 ${showInteractions ? 'rotate-90' : ''}`} />
          </button>
          
          {showInteractions && (
            <div className="mt-3 grid gap-2 animate-fade-in">
              {COMMON_ZIM_INTERACTIONS.map((item, idx) => {
                const styles = getInteractionStyle(item.severity);
                return (
                  <div key={idx} className={`p-3 rounded-lg border shadow-sm text-xs ${styles.container}`}>
                     <div className={`font-bold mb-1 flex justify-between items-center ${styles.title}`}>
                        <span>{item.pair}</span>
                        <span className={`text-[10px] uppercase border px-1.5 py-0.5 rounded font-extrabold ${styles.badge}`}>{item.severity}</span>
                     </div>
                     <div className={`${styles.icon} font-medium mb-1 flex items-start gap-1`}>
                       <AlertTriangle size={12} className="mt-0.5 shrink-0" /> 
                       {item.effect}
                     </div>
                     <div className="text-slate-600 dark:text-slate-400 italic">Rx: {item.action}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {doseCalcResult && (
           <div className="bg-white dark:bg-slate-800 border-l-4 border-blue-500 p-4 rounded-r-xl shadow-sm relative animate-fade-in transition-colors">
             <button onClick={() => setDoseCalcResult(null)} className="absolute top-2 right-2 text-slate-300 hover:text-slate-500"><X size={14}/></button>
             <h4 className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-2">Pediatric/Weight Check</h4>
             <MarkdownRenderer content={doseCalcResult} />
             {/* Navigation to Tutor */}
             {onNavigateToTutor && (
                 <div className="mt-3 flex justify-end border-t border-slate-100 dark:border-slate-700 pt-2">
                    <button 
                        onClick={() => onNavigateToTutor(`Teach me about the pharmacology of ${formData.proposedTreatment}`)}
                        className="text-xs font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5 hover:bg-purple-50 dark:hover:bg-purple-900/30 px-2 py-1 rounded transition-colors"
                    >
                        <GraduationCap size={16} />
                        Learn about {formData.proposedTreatment} in Tutor
                    </button>
                 </div>
             )}
           </div>
        )}

        {/* Main Result */}
        <div className={`bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 min-h-[500px] flex flex-col relative transition-colors ${loading ? 'opacity-50' : ''}`}>
           <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 rounded-t-xl flex justify-between items-center">
             <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
               <Tablets size={18} className="text-brand-navy dark:text-blue-400"/>
               Treatment Recommendation
             </h3>
             {result && (
               <div className="flex gap-2">
                 <button 
                  onClick={() => setShowRxBuilder(true)}
                  className="text-xs flex items-center gap-1 bg-brand-navy text-white px-3 py-1.5 rounded-lg hover:bg-brand-hover transition-colors font-semibold shadow-sm"
                  title="Build & Print Prescription"
                 >
                   <Printer size={14} /> Build Rx
                 </button>
                 <button 
                  onClick={() => {
                    if (result) navigator.clipboard.writeText(result);
                    alert("Copied to clipboard!");
                  }}
                  className="text-slate-400 hover:text-brand-navy dark:hover:text-blue-400 transition-colors" 
                  title="Copy Text"
                 >
                   <Copy size={16} />
                 </button>
               </div>
             )}
           </div>
           
           <div className="p-6 flex-1 overflow-y-auto">
             {result ? (
               <div className="animate-fade-in text-slate-800 dark:text-slate-200">
                 <MarkdownRenderer content={result} />
                 
                 <div className="mt-8 pt-4 border-t border-slate-100 dark:border-slate-700 text-[10px] text-slate-400 leading-relaxed">
                    <p className="font-bold mb-1 flex items-center gap-1"><AlertCircle size={10}/> DISCLAIMER</p>
                    DrugWIZ is an AI assistant based on EDLIZ. It does not replace professional clinical judgment. 
                    Always verify doses and interactions with official hard-copy guidelines.
                 </div>
               </div>
             ) : (
               <div className="h-full flex flex-col items-center justify-center text-slate-300 dark:text-slate-600 gap-4">
                 <div className="w-16 h-16 bg-slate-50 dark:bg-slate-700/50 rounded-full flex items-center justify-center">
                    <Microscope size={32} />
                 </div>
                 <p className="text-sm">Enter patient details to generate an EDLIZ-compliant plan.</p>
               </div>
             )}
           </div>
        </div>
      </div>
    </div>
  );
};