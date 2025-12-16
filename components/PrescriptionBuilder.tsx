import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Printer, Building2, User, FileSignature, 
  FileText, PenTool, Eraser, ArrowDownToLine, 
  Calendar, LayoutTemplate, RotateCcw, Upload, Zap
} from 'lucide-react';
import { PatientData, Gender } from '../types';

interface PrescriptionBuilderProps {
  isOpen?: boolean;
  onClose?: () => void;
  patientData?: PatientData;
  adviceContent?: string | null;
  isStandalone?: boolean;
}

const SIG_CODES = [
  { label: 'PO', value: 'PO' },
  { label: 'OD', value: 'OD' },
  { label: 'BD', value: 'BD' },
  { label: 'TDS', value: 'TDS' },
  { label: 'QID', value: 'QID' },
  { label: 'Stat', value: 'Stat' },
  { label: 'PRN', value: 'PRN' },
  { label: 'NOCTE', value: 'NOCTE' },
  { label: 'Mane', value: 'Mane' },
  { label: 'IV', value: 'IV' },
  { label: 'IM', value: 'IM' },
  { label: 'x3/7', value: 'x 3/7' },
  { label: 'x5/7', value: 'x 5/7' },
  { label: 'x7/7', value: 'x 7/7' },
  { label: 'x1/52', value: 'x 1/52' },
];

export const PrescriptionBuilder: React.FC<PrescriptionBuilderProps> = ({
  isOpen = false,
  onClose,
  patientData,
  adviceContent,
  isStandalone = false
}) => {
  // --- State ---
  const [docName, setDocName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientAddress, setPatientAddress] = useState('');
  const [rxDate, setRxDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState<Gender>(Gender.MALE);

  const [prescriptionBody, setPrescriptionBody] = useState('');
  const [template, setTemplate] = useState<'modern' | 'classic' | 'minimal'>('modern');
  const [sigMode, setSigMode] = useState<'draw' | 'upload'>('draw');
  
  // Signature
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rxInputRef = useRef<HTMLTextAreaElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureImg, setSignatureImg] = useState<string>('');

  // --- Initialization ---
  useEffect(() => {
    if (isOpen || isStandalone) {
      const savedDoc = localStorage.getItem('drugwiz-doc-name');
      const savedHosp = localStorage.getItem('drugwiz-hosp-name');
      if (savedDoc) setDocName(savedDoc);
      if (savedHosp) setHospitalName(savedHosp);
      
      if (patientData) {
        setAge(patientData.age || '');
        setWeight(patientData.weight || '');
        setGender(patientData.gender || Gender.MALE);
        setPatientName(localStorage.getItem('temp-patient-name') || ''); // Optional retrieval
      }

      if (sigMode === 'draw') {
        setTimeout(initCanvas, 100);
      }
    }
  }, [isOpen, isStandalone, patientData, sigMode]);

  const initCanvas = () => {
      const canvas = canvasRef.current;
      if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
              ctx.lineWidth = 3; 
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.strokeStyle = '#000000';
          }
      }
  };

  const saveDocDefaults = () => {
    localStorage.setItem('drugwiz-doc-name', docName);
    localStorage.setItem('drugwiz-hosp-name', hospitalName);
  };

  // --- Helpers ---
  const insertSigCode = (code: string) => {
    const input = rxInputRef.current;
    if (input) {
      const start = input.selectionStart;
      const end = input.selectionEnd;
      const text = input.value;
      const before = text.substring(0, start);
      const after = text.substring(end, text.length);
      const prefix = (before.length > 0 && !before.endsWith(' ')) ? ' ' : '';
      
      const newText = before + prefix + code + " " + after;
      setPrescriptionBody(newText);
      
      setTimeout(() => {
        input.selectionStart = input.selectionEnd = start + prefix.length + code.length + 1;
        input.focus();
      }, 0);
    } else {
      setPrescriptionBody(prev => prev + (prev ? ' ' : '') + code);
    }
  };

  const clearForm = () => {
     if(confirm("Clear all patient fields?")) {
         setPatientName('');
         setPatientAddress('');
         setAge('');
         setWeight('');
         setPrescriptionBody('');
         setSignatureImg('');
         if (sigMode === 'draw') initCanvas();
     }
  };

  // --- Signature Logic ---
  const getPos = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    let clientX, clientY;
    if ('touches' in e) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = (e as React.MouseEvent).clientX;
        clientY = (e as React.MouseEvent).clientY;
    }
    
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    const pos = getPos(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    if ('touches' in e) e.preventDefault(); 
    const pos = getPos(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    }
  };

  const stopDrawing = () => {
    if (isDrawing) {
        setIsDrawing(false);
        if (canvasRef.current) {
            setSignatureImg(canvasRef.current.toDataURL());
        }
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setSignatureImg('');
    }
  };

  const handleSigUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
              setSignatureImg(ev.target?.result as string);
          };
          reader.readAsDataURL(file);
      }
  };

  // --- Print Generation ---
  const handlePrint = () => {
    saveDocDefaults();
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Please allow popups to print.");
      return;
    }
    
    // CSS for Templates
    const classicCSS = `
        .header { text-align: center; border-bottom: 3px double #000; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { font-family: serif; font-size: 28px; margin: 0; text-transform: uppercase; letter-spacing: 1px; }
        .patient-info { padding: 10px 0; margin-bottom: 20px; display: flex; justify-content: space-between; border-bottom: 1px solid #eee; }
        .rx-symbol { font-family: serif; font-style: italic; font-size: 60px; margin-bottom: 10px; }
        .footer { border-top: 1px solid #000; margin-top: auto; padding-top: 20px; }
    `;
    
    const modernCSS = `
        .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2563eb; padding-bottom: 20px; margin-bottom: 30px; }
        .header h1 { color: #1e3a8a; font-size: 24px; font-weight: 800; margin: 0; line-height: 1.2; }
        .patient-info { padding: 10px 0; margin-bottom: 30px; display: grid; grid-template-columns: 2fr 1fr; gap: 40px; }
        .rx-symbol { color: #2563eb; font-weight: 900; font-size: 48px; margin-bottom: 20px; line-height: 1; }
        .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: auto; border-top: 1px solid #e2e8f0; padding-top: 25px; }
    `;

    const minimalistCSS = `
        .header { margin-bottom: 40px; }
        .header h1 { font-weight: 600; font-size: 20px; margin: 0; }
        .patient-info { margin-bottom: 40px; border-bottom: 1px solid #e2e8f0; padding-bottom: 20px; }
        .rx-symbol { font-size: 30px; font-weight: bold; margin-bottom: 20px; }
        .footer { margin-top: auto; padding-top: 40px; }
    `;

    const selectedCSS = template === 'classic' ? classicCSS : template === 'minimal' ? minimalistCSS : modernCSS;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Prescription - ${patientName}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
        <style>
          @page { margin: 0; size: A4; }
          body { font-family: 'Inter', sans-serif; padding: 0; margin: 0; color: #1e293b; }
          .page { width: 21cm; min-height: 29.7cm; padding: 2.5cm; margin: 0 auto; box-sizing: border-box; display: flex; flex-direction: column; }
          .label { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; margin-bottom: 4px; }
          .val { font-size: 14px; font-weight: 600; }
          .rx-body { white-space: pre-wrap; line-height: 1.8; font-size: 15px; flex: 1; font-family: 'Inter', sans-serif; }
          .sig-img { height: 50px; display: block; }
          ${selectedCSS}
          @media print { .page { width: 100%; padding: 2cm; } }
        </style>
      </head>
      <body>
        <div class="page">
           <div class="header">
              <div>
                 <h1>${hospitalName || 'MEDICAL FACILITY'}</h1>
                 <div style="font-size:11px; margin-top:4px;">OFFICIAL PRESCRIPTION</div>
              </div>
              <div style="text-align: right">
                 <div class="val">Dr. ${docName || '________________'}</div>
                 <div class="label">Attending Physician</div>
              </div>
           </div>

           <div class="patient-info">
              <div>
                 <span class="label">Patient Name</span>
                 <div class="val" style="font-size:16px">${patientName || '__________________________'}</div>
                 <div style="margin-top:10px">
                    <span class="label">Address</span>
                    <div class="val">${patientAddress || '__________________________'}</div>
                 </div>
              </div>
              <div style="text-align:right">
                 <div>
                    <span class="label">Date</span>
                    <div class="val">${rxDate}</div>
                 </div>
                 <div style="margin-top:10px">
                    <span class="label">Age / Gender / Wt</span>
                    <div class="val">${age || '_'}y / ${gender} / ${weight || '_'}kg</div>
                 </div>
              </div>
           </div>

           <div class="rx-symbol">Rx</div>
           <div class="rx-body">${prescriptionBody || '(No items)'}</div>

           <div class="footer">
              <div style="font-size: 9px; color: #94a3b8; font-family: sans-serif;">
                 <div style="margin-bottom: 4px;">This document is valid only with a verified signature.</div>
                 <div style="display: flex; align-items: center; gap: 6px; opacity: 0.8;">
                    <span style="height: 6px; width: 6px; background: #2563eb; border-radius: 50%;"></span>
                    <span style="font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #64748b;">POWERED BY DRUGWIZ AI</span>
                 </div>
              </div>
              <div style="text-align: center; min-width: 200px;">
                 ${signatureImg ? `<img src="${signatureImg}" class="sig-img" style="margin: 0 auto;" />` : '<div style="height:50px"></div>'}
                 <div style="border-top: 1px solid #cbd5e1; margin-top: 5px; padding-top: 5px;">
                    <span class="label">Doctor's Signature</span>
                 </div>
              </div>
           </div>
        </div>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const copyAdvice = () => {
    if (adviceContent) {
        let cleanText = adviceContent.replace(/\*\*(.*?)\*\*/g, '$1').replace(/#{1,6}\s?/g, '');
        setPrescriptionBody(prev => (prev ? prev + '\n\n' : '') + cleanText);
    }
  };

  if (!isOpen && !isStandalone) return null;

  // --- Styles ---
  // The 'smart' input style: soft background, no border, nice focus ring
  const smartInputClass = "w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/50 dark:hover:bg-slate-800 border-0 rounded-lg text-sm transition-all focus:ring-2 focus:ring-brand-navy/10 focus:bg-white dark:focus:bg-slate-900 outline-none placeholder:text-slate-400 font-medium";
  
  // Render Classes
  const containerClass = isStandalone 
    ? "w-full h-[calc(100vh-140px)] bg-slate-50 dark:bg-slate-900 overflow-hidden flex flex-col md:flex-row gap-8 p-4 animate-fade-in"
    : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in";
  
  const innerClass = isStandalone
    ? "flex flex-col md:flex-row gap-8 w-full h-full"
    : "bg-white dark:bg-slate-800 w-full max-w-6xl h-[90vh] rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden border border-slate-200 dark:border-slate-700";

  return (
    <div className={containerClass}>
      <div className={innerClass}>
        
        {/* --- LEFT PANEL: CONTROLS --- */}
        {/* Removed 'border-r' and 'rounded-2xl' to open up the design */}
        <div className={`w-full md:w-5/12 flex flex-col bg-white dark:bg-slate-800 ${isStandalone ? 'bg-transparent' : 'border-r border-slate-100 dark:border-slate-700'}`}>
           
           {/* Header */}
           <div className="p-4 flex justify-between items-center">
              <div>
                  <h2 className="font-bold text-slate-800 dark:text-white flex items-center gap-2 text-lg">
                    <Zap className="text-brand-navy dark:text-blue-500 fill-current" size={20} />
                    Smart Rx Writer
                  </h2>
              </div>
              <div className="flex gap-2">
                  <button onClick={clearForm} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-red-500 rounded-lg transition-colors" title="Reset Form">
                     <RotateCcw size={18} />
                  </button>
                  {!isStandalone && (
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 rounded-lg transition-colors">
                      <X size={20} />
                    </button>
                  )}
              </div>
           </div>

           {/* Scrollable Inputs */}
           <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-8 custom-scrollbar">
              
              {/* Provider */}
              <div className="space-y-3">
                 <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Medical Facility</h3>
                 <div className="space-y-3">
                    <input 
                      value={hospitalName} onChange={e => setHospitalName(e.target.value)}
                      placeholder="Enter Hospital or Clinic Name"
                      className={smartInputClass}
                    />
                    <input 
                      value={docName} onChange={e => setDocName(e.target.value)}
                      placeholder="Doctor's Full Name"
                      className={smartInputClass}
                    />
                 </div>
              </div>

              {/* Patient */}
              <div className="space-y-3">
                 <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Patient Details</h3>
                 <div className="space-y-3">
                    <input 
                      value={patientName} onChange={e => setPatientName(e.target.value)}
                      placeholder="Full Patient Name"
                      className={smartInputClass}
                    />
                    <input 
                        value={patientAddress} onChange={e => setPatientAddress(e.target.value)}
                        placeholder="Address (Optional)"
                        className={smartInputClass}
                    />
                    
                    <div className="grid grid-cols-2 gap-3">
                        <div className="relative">
                            <input 
                                type="date"
                                value={rxDate} onChange={e => setRxDate(e.target.value)}
                                className={smartInputClass}
                            />
                        </div>
                        <div className="flex gap-2">
                            <input 
                                type="number" value={age} onChange={e => setAge(e.target.value)} placeholder="Age"
                                className={`${smartInputClass} text-center`}
                            />
                            <input 
                                type="number" value={weight} onChange={e => setWeight(e.target.value)} placeholder="kg"
                                className={`${smartInputClass} text-center`}
                            />
                            <select 
                                value={gender} onChange={e => setGender(e.target.value as Gender)}
                                className={`${smartInputClass} px-1 text-center`}
                            >
                                <option value="Male">M</option>
                                <option value="Female">F</option>
                            </select>
                        </div>
                    </div>
                 </div>
              </div>

              {/* Rx Body */}
              <div className="space-y-3">
                 <div className="flex justify-between items-end pl-1">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Prescription</h3>
                    {adviceContent && (
                        <button onClick={copyAdvice} className="text-[10px] flex items-center gap-1 text-brand-navy hover:underline">
                            <ArrowDownToLine size={10} /> Import AI Draft
                        </button>
                    )}
                 </div>
                 
                 {/* Chips */}
                 <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
                    {SIG_CODES.map(sig => (
                        <button 
                           key={sig.label}
                           onClick={() => insertSigCode(sig.value)}
                           className="whitespace-nowrap px-3 py-1 bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/50 hover:text-brand-navy text-slate-500 dark:text-slate-400 text-xs font-semibold rounded-lg transition-colors"
                        >
                           {sig.label}
                        </button>
                    ))}
                 </div>

                 <textarea 
                    ref={rxInputRef}
                    value={prescriptionBody}
                    onChange={e => setPrescriptionBody(e.target.value)}
                    placeholder="1. Amoxicillin 500mg PO TDS x 5/7..."
                    className="w-full h-48 p-4 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/50 dark:hover:bg-slate-800 border-0 rounded-xl text-sm leading-relaxed focus:ring-2 focus:ring-brand-navy/10 outline-none transition-all dark:text-white resize-none font-mono"
                 />
              </div>

              {/* Signature */}
              <div className="space-y-3">
                 <div className="flex items-center justify-between pl-1">
                    <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Doctor's Signature</h3>
                    <div className="flex gap-2">
                        <button 
                            onClick={() => { setSigMode('draw'); setTimeout(initCanvas, 50); }}
                            className={`text-[10px] font-bold ${sigMode === 'draw' ? 'text-brand-navy underline' : 'text-slate-400'}`}
                        >
                            Draw
                        </button>
                        <button 
                            onClick={() => setSigMode('upload')}
                            className={`text-[10px] font-bold ${sigMode === 'upload' ? 'text-brand-navy underline' : 'text-slate-400'}`}
                        >
                            Upload
                        </button>
                    </div>
                 </div>
                 
                 {sigMode === 'draw' ? (
                     <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 overflow-hidden relative border-0">
                         <canvas 
                             ref={canvasRef}
                             width={1000} height={300}
                             className="w-full h-24 cursor-crosshair touch-none"
                             onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
                             onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing}
                         />
                         <button onClick={clearSignature} className="absolute top-2 right-2 p-1.5 hover:bg-slate-200 rounded-md transition-colors text-slate-400" title="Clear">
                            <Eraser size={14} />
                         </button>
                     </div>
                 ) : (
                     <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 h-24 flex items-center justify-center relative hover:bg-slate-100 transition-colors border-0">
                         {signatureImg ? (
                             <div className="relative w-full h-full flex items-center justify-center p-2">
                                <img src={signatureImg} alt="Sig" className="max-h-full max-w-full object-contain mix-blend-multiply dark:mix-blend-normal dark:invert" />
                                <button onClick={() => setSignatureImg('')} className="absolute top-1 right-1 p-1 bg-white/80 rounded-full shadow hover:text-red-500"><X size={14}/></button>
                             </div>
                         ) : (
                             <>
                                <div className="text-center pointer-events-none">
                                    <Upload className="mx-auto text-slate-400 mb-1" size={20} />
                                    <span className="text-[10px] text-slate-500 font-bold">Upload</span>
                                </div>
                                <input type="file" onChange={handleSigUpload} accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" />
                             </>
                         )}
                     </div>
                 )}
              </div>

           </div>
           
           {/* Footer Actions */}
           <div className="p-4 bg-white dark:bg-slate-800 rounded-b-2xl">
              <button 
                onClick={handlePrint}
                className="w-full py-3 bg-brand-navy dark:bg-blue-600 hover:bg-brand-hover dark:hover:bg-blue-700 text-white rounded-xl shadow-lg font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                 <Printer size={18} /> Print Prescription
              </button>
           </div>
        </div>

        {/* --- RIGHT PANEL: PREVIEW --- */}
        {/* Removed box shadows and background colors from the container to make it float */}
        <div className="w-full md:w-7/12 flex flex-col h-full">
           
           {/* Toolbar */}
           <div className="h-14 px-4 flex justify-between items-center bg-transparent">
               <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                  <LayoutTemplate size={14} /> Template:
                  <div className="flex gap-2">
                      {(['modern', 'classic', 'minimal'] as const).map(t => (
                          <button
                            key={t}
                            onClick={() => setTemplate(t)}
                            className={`px-3 py-1 rounded-md capitalize transition-all text-[10px] font-bold ${template === t ? 'bg-slate-200 dark:bg-slate-700 text-brand-navy dark:text-white' : 'text-slate-400 hover:text-slate-600'}`}
                          >
                            {t}
                          </button>
                      ))}
                  </div>
               </div>
               <div className="text-[10px] text-slate-400 font-medium uppercase tracking-widest hidden sm:block">
                  Live Preview
               </div>
           </div>

           {/* Canvas Area */}
           <div className="flex-1 overflow-y-auto p-4 md:p-8 flex justify-center custom-scrollbar">
               {/* The Paper itself provides the structure now */}
               <div className={`bg-white text-slate-900 w-full max-w-[21cm] min-h-[29.7cm] shadow-2xl transition-all duration-300 flex flex-col relative ${
                   template === 'classic' ? 'font-serif' : 'font-sans'
               }`} style={{ padding: '40px' }}>
                   
                   {/* DYNAMIC HEADER */}
                   <div className={`mb-8 ${template === 'classic' ? 'text-center border-b-4 border-double border-black pb-4' : template === 'modern' ? 'flex justify-between items-end border-b-2 border-blue-600 pb-4' : 'mb-8'}`}>
                       <div>
                           <h1 className={`uppercase leading-tight ${template === 'classic' ? 'text-3xl font-bold tracking-widest' : template === 'modern' ? 'text-2xl font-black text-blue-900 tracking-tight' : 'text-xl font-bold text-slate-800'}`}>
                               {hospitalName || 'Medical Facility'}
                           </h1>
                           <p className="text-[10px] font-bold tracking-widest text-slate-400 mt-1 uppercase">Official Prescription</p>
                       </div>
                       {(template === 'modern' || template === 'minimal') && (
                           <div className="text-right">
                               <div className="font-bold text-sm">Dr. {docName || '________________'}</div>
                               <div className="text-[10px] uppercase text-slate-500 font-bold">Attending Physician</div>
                           </div>
                       )}
                   </div>

                   {template === 'classic' && (
                       <div className="text-right mb-8">
                           <p className="font-bold italic">Dr. {docName || '________________'}</p>
                       </div>
                   )}

                   {/* PATIENT DETAILS - Clean Layout (No Boxes) */}
                   <div className={`mb-8 ${template === 'modern' ? 'grid grid-cols-3 gap-8 pb-6' : 'flex justify-between pb-6 border-b border-slate-100'}`}>
                       <div className="col-span-2 space-y-4">
                           <div>
                               <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Patient Name</span>
                               <span className="font-bold text-xl">{patientName || '__________________________'}</span>
                           </div>
                           <div>
                               <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Address</span>
                               <span className="text-sm">{patientAddress || '__________________________'}</span>
                           </div>
                       </div>
                       <div className="text-right space-y-4">
                            <div>
                               <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Date</span>
                               <span className="font-mono font-bold text-lg">{rxDate}</span>
                           </div>
                           <div>
                               <span className="text-[10px] font-bold text-slate-400 uppercase block mb-0.5">Patient Details</span>
                               <span className="text-sm font-semibold">{age ? `${age}y` : '__'} / {gender.charAt(0)} / {weight ? `${weight}kg` : '__'}</span>
                           </div>
                       </div>
                   </div>

                   {/* RX BODY */}
                   <div className="flex-1 px-2">
                       <div className={`font-serif font-bold leading-none mb-6 ${template === 'modern' ? 'text-blue-600 text-5xl' : 'text-6xl italic'}`}>&#8478;</div>
                       <div className="whitespace-pre-wrap text-base leading-relaxed pl-2 font-medium text-slate-800 min-h-[300px]">
                           {prescriptionBody}
                       </div>
                   </div>

                   {/* FOOTER */}
                   <div className="mt-auto pt-8 border-t border-slate-200 flex justify-between items-end">
                       <div className="text-[9px] text-slate-400 max-w-[200px]">
                           <div className="mb-1">This document is valid only with a verified signature.</div>
                           <div className="flex items-center gap-1.5 opacity-80">
                               <div className="w-1.5 h-1.5 rounded-full bg-blue-600"></div>
                               <span className="font-bold uppercase tracking-widest text-slate-500">POWERED BY DRUGWIZ AI</span>
                           </div>
                       </div>
                       <div className="text-center min-w-[200px]">
                           {signatureImg ? (
                               <img src={signatureImg} alt="Sig" className="h-12 mx-auto mb-1 mix-blend-multiply" />
                           ) : (
                               <div className="h-12"></div>
                           )}
                           <div className="border-t border-slate-400 pt-1">
                               <span className="text-[10px] font-bold uppercase text-slate-500">Doctor's Signature</span>
                           </div>
                       </div>
                   </div>

               </div>
           </div>
        </div>

      </div>
    </div>
  );
};
