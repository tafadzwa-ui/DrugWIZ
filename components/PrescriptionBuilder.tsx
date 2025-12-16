import React, { useState, useEffect, useRef } from 'react';
import { X, Printer, Share2, Mail, Building2, User, MapPin, FileSignature, Copy, FileText, PenTool, Eraser, ArrowDownToLine, Scale, Calendar } from 'lucide-react';
import { PatientData, Gender } from '../types';

interface PrescriptionBuilderProps {
  isOpen?: boolean;
  onClose?: () => void;
  patientData?: PatientData;
  adviceContent?: string | null;
  isStandalone?: boolean;
}

export const PrescriptionBuilder: React.FC<PrescriptionBuilderProps> = ({
  isOpen = false,
  onClose,
  patientData,
  adviceContent,
  isStandalone = false
}) => {
  const [docName, setDocName] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientAddress, setPatientAddress] = useState('');
  
  // New State for standalone editing
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [gender, setGender] = useState<Gender>(Gender.MALE);

  const [prescriptionBody, setPrescriptionBody] = useState('');
  
  // Signature State
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureImg, setSignatureImg] = useState<string>('');

  // Initialize from props or local storage
  useEffect(() => {
    if (isOpen || isStandalone) {
      const savedDoc = localStorage.getItem('drugwiz-doc-name');
      const savedHosp = localStorage.getItem('drugwiz-hosp-name');
      if (savedDoc) setDocName(savedDoc);
      if (savedHosp) setHospitalName(savedHosp);
      
      // Init patient details from props if available
      if (patientData) {
        setAge(patientData.age || '');
        setWeight(patientData.weight || '');
        setGender(patientData.gender || Gender.MALE);
      }

      // Init canvas context
      setTimeout(() => {
          const canvas = canvasRef.current;
          if (canvas) {
              const ctx = canvas.getContext('2d');
              if (ctx) {
                  // High-res config
                  ctx.lineWidth = 4; // Thicker line for 1200px width
                  ctx.lineCap = 'round';
                  ctx.lineJoin = 'round'; // Smooth corners
                  ctx.strokeStyle = '#000000';
              }
          }
      }, 100);
    }
  }, [isOpen, isStandalone, patientData]);

  const saveDocDefaults = () => {
    localStorage.setItem('drugwiz-doc-name', docName);
    localStorage.setItem('drugwiz-hosp-name', hospitalName);
  };

  // --- Signature Logic ---
  const getPos = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Scale for canvas resolution vs css size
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
    e.preventDefault(); // Prevent scrolling on touch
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

  if (!isOpen && !isStandalone) return null;

  const handlePrint = () => {
    saveDocDefaults();
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Please allow popups to print the prescription.");
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Prescription - ${patientName || 'Patient'}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
        <style>
          @page { margin: 0; size: A4; }
          body { 
            font-family: 'Inter', system-ui, -apple-system, sans-serif;
            color: #1e293b;
            background: #fff;
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact;
          }
          .page-container {
            max-width: 21cm;
            min-height: 29.7cm;
            margin: 0 auto;
            padding: 2.5cm;
            position: relative;
            box-sizing: border-box;
            display: flex;
            flex-direction: column;
          }
          
          /* Header Design */
          .header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            margin-bottom: 3rem;
            padding-bottom: 1.5rem;
            border-bottom: 2px solid #e2e8f0;
          }
          .brand-col h1 {
            font-size: 24px;
            font-weight: 800;
            color: #0f172a;
            margin: 0;
            text-transform: uppercase;
            letter-spacing: -0.02em;
            line-height: 1.2;
          }
          .brand-col p {
            font-size: 11px;
            font-weight: 600;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            margin-top: 6px;
          }
          .doc-col {
            text-align: right;
          }
          .doc-name {
            font-size: 15px;
            font-weight: 700;
            color: #0f172a;
          }
          .doc-role {
            font-size: 11px;
            color: #64748b;
            margin-top: 2px;
          }

          /* Patient Card Modern */
          .patient-card {
            background-color: #f8fafc;
            border-radius: 12px;
            border: 1px solid #f1f5f9;
            padding: 1.5rem;
            display: grid;
            grid-template-columns: 2fr 1fr;
            gap: 2rem;
            margin-bottom: 3rem;
          }
          .info-group {
            margin-bottom: 0.5rem;
          }
          .info-group:last-child { margin-bottom: 0; }
          .label {
            display: block;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            color: #94a3b8;
            letter-spacing: 0.05em;
            margin-bottom: 2px;
          }
          .value {
            font-size: 15px;
            font-weight: 600;
            color: #334155;
          }
          .value-secondary {
             font-size: 13px;
             color: #475569;
          }

          /* Rx Body */
          .rx-body {
            flex: 1;
            position: relative;
          }
          .rx-symbol {
            font-family: serif;
            font-size: 48px;
            font-weight: 700;
            color: #2563eb; /* Blue 600 */
            margin-bottom: 1rem;
            line-height: 1;
          }
          .rx-content {
            font-size: 14px;
            line-height: 2;
            white-space: pre-wrap;
            color: #1e293b;
            padding-left: 4px;
          }

          /* Footer */
          .footer {
            margin-top: auto;
            padding-top: 2rem;
            border-top: 1px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
          }
          .disclaimer {
            font-size: 9px;
            color: #94a3b8;
            max-width: 60%;
            line-height: 1.4;
          }
          .signature-area {
            text-align: center;
          }
          .signature-img {
            height: 50px;
            display: block;
            margin: 0 auto 4px auto;
          }
          .sign-line {
            width: 180px;
            height: 1px;
            background: #cbd5e1;
            margin-bottom: 4px;
          }
          .sign-label {
            font-size: 10px;
            font-weight: 600;
            color: #64748b;
            text-transform: uppercase;
          }

          @media print {
            body { padding: 0; }
            .page-container {
               width: 100%;
               max-width: none;
               padding: 2cm;
            }
          }
        </style>
      </head>
      <body>
        <div class="page-container">
          <header class="header">
            <div class="brand-col">
              <h1>${hospitalName || 'Medical Facility'}</h1>
              <p>Official Prescription</p>
            </div>
            <div class="doc-col">
              <div class="doc-name">Dr. ${docName || '________________'}</div>
              <div class="doc-role">Attending Physician</div>
              <div class="doc-role" style="font-size:10px; margin-top:1px">${new Date().toLocaleDateString()}</div>
            </div>
          </header>

          <section class="patient-card">
            <div>
               <div class="info-group">
                 <span class="label">Patient Name</span>
                 <div class="value">${patientName || '_________________________'}</div>
               </div>
               <div class="info-group">
                 <span class="label">Address</span>
                 <div class="value-secondary">${patientAddress || '_________________________'}</div>
               </div>
            </div>
            <div style="text-align:right">
               <div class="info-group">
                 <span class="label">Age / Gender</span>
                 <div class="value">${age || '__'} Years / ${gender}</div>
               </div>
               <div class="info-group">
                 <span class="label">Weight</span>
                 <div class="value">${weight || '__'} kg</div>
               </div>
            </div>
          </section>

          <main class="rx-body">
            <div class="rx-symbol">Rx</div>
            <div class="rx-content">${prescriptionBody || '(No drugs listed)'}</div>
          </main>

          <footer class="footer">
            <div class="disclaimer">
              <strong>DrugWIZ Generated.</strong><br>
              This prescription is valid only with a doctor's signature. 
              Please dispense as written.
            </div>
            <div class="signature-area">
               ${signatureImg ? `<img src="${signatureImg}" class="signature-img" />` : '<div style="height:50px"></div>'}
               <div class="sign-line"></div>
               <div class="sign-label">Doctor's Signature</div>
            </div>
          </footer>
        </div>
        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `;
    
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const generateShareText = () => {
    return `*PRESCRIPTION*\n\n` +
      `*Facility:* ${hospitalName || 'Medical Facility'}\n` +
      `*Dr:* ${docName}\n` +
      `*Date:* ${new Date().toLocaleDateString()}\n\n` +
      `*Patient:* ${patientName} (${age}y/${gender})\n` +
      `*Address:* ${patientAddress || 'N/A'}\n\n` +
      `*Rx:*\n${prescriptionBody}\n\n` +
      `_Generated by DrugWIZ_`;
  };

  const handleShareWhatsApp = () => {
    saveDocDefaults();
    const text = encodeURIComponent(generateShareText());
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleShareEmail = () => {
    saveDocDefaults();
    const subject = encodeURIComponent(`Prescription: ${patientName} - ${new Date().toLocaleDateString()}`);
    const body = encodeURIComponent(generateShareText());
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const copyAdvice = () => {
    if (adviceContent) {
        // Remove markdown bolding (**) but keep the text
        let cleanText = adviceContent.replace(/\*\*(.*?)\*\*/g, '$1');
        
        // Remove headers (###)
        cleanText = cleanText.replace(/#{1,6}\s?/g, '');
        
        setPrescriptionBody(prev => {
            const separator = prev ? '\n\n' : '';
            return prev + separator + cleanText;
        });
    }
  };

  // Determine styles based on Standalone (Page) vs Modal mode
  const containerClasses = isStandalone 
    ? "relative w-full h-[calc(100vh-140px)] animate-fade-in" 
    : "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in";
  
  const innerClasses = isStandalone
    ? "bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full h-full flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700"
    : "bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700";

  return (
    <div className={containerClasses}>
      <div className={innerClasses}>
        
        {/* Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-brand-navy dark:text-blue-400 flex items-center gap-2">
            <FileText size={20} />
            {isStandalone ? 'Electronic Prescription Writer' : 'Prescription Builder'}
          </h2>
          {!isStandalone && (
            <button 
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
            >
              <X size={24} />
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-0 flex flex-col md:flex-row">
          
          {/* LEFT: Inputs */}
          <div className="w-full md:w-5/12 p-6 space-y-5 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 overflow-y-auto">
            
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Facility & Doctor</h3>
              <div className="relative">
                <Building2 className="absolute left-3 top-2.5 text-slate-400" size={16} />
                <input 
                  value={hospitalName}
                  onChange={e => setHospitalName(e.target.value)}
                  placeholder="Hospital / Clinic Name"
                  className="w-full pl-10 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                />
              </div>
              <div className="relative">
                <FileSignature className="absolute left-3 top-2.5 text-slate-400" size={16} />
                <input 
                  value={docName}
                  onChange={e => setDocName(e.target.value)}
                  placeholder="Doctor's Name"
                  className="w-full pl-10 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                />
              </div>
            </div>

            <div className="space-y-4">
               <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Patient Details</h3>
               <div className="relative">
                <User className="absolute left-3 top-2.5 text-slate-400" size={16} />
                <input 
                  value={patientName}
                  onChange={e => setPatientName(e.target.value)}
                  placeholder="Patient Full Name"
                  className="w-full pl-10 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                />
              </div>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 text-slate-400" size={16} />
                <input 
                  value={patientAddress}
                  onChange={e => setPatientAddress(e.target.value)}
                  placeholder="Patient Address"
                  className="w-full pl-10 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                />
              </div>
              
              {/* Extra Inputs for Standalone Mode or Manual Overrides */}
              <div className="grid grid-cols-2 gap-2">
                 <div className="relative">
                   <Calendar className="absolute left-3 top-2.5 text-slate-400" size={16} />
                   <input 
                     value={age}
                     onChange={e => setAge(e.target.value)}
                     placeholder="Age (yrs)"
                     type="number"
                     className="w-full pl-9 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                   />
                 </div>
                 <div className="relative">
                   <Scale className="absolute left-3 top-2.5 text-slate-400" size={16} />
                   <input 
                     value={weight}
                     onChange={e => setWeight(e.target.value)}
                     placeholder="Weight (kg)"
                     type="number"
                     className="w-full pl-9 p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300"
                   />
                 </div>
              </div>
               <div>
                  <select 
                    value={gender}
                    onChange={e => setGender(e.target.value as Gender)}
                    className="w-full p-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 dark:[color-scheme:dark]"
                  >
                    <option value={Gender.MALE}>Male</option>
                    <option value={Gender.FEMALE}>Female</option>
                  </select>
               </div>
            </div>

            <div className="space-y-2">
               <div className="flex justify-between items-end">
                 <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Rx (Drugs)</h3>
                 {adviceContent && (
                   <button 
                    onClick={copyAdvice} 
                    className="text-xs flex items-center gap-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors border border-blue-200 dark:border-blue-800 font-medium"
                   >
                     <ArrowDownToLine size={12} /> 
                     <span>Import AI Advice</span>
                   </button>
                 )}
               </div>
               <textarea 
                  value={prescriptionBody}
                  onChange={e => setPrescriptionBody(e.target.value)}
                  placeholder="Type drug list here e.g.&#10;1. Amoxicillin 500mg PO TDS x 5/7&#10;2. Paracetamol 1g PO QID prn"
                  className="w-full p-3 text-sm border border-slate-200 dark:border-slate-600 rounded-lg outline-none focus:ring-2 focus:ring-brand-navy bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 placeholder-slate-400 dark:placeholder-slate-300 min-h-[120px]"
                />
            </div>
            
            {/* Signature Canvas */}
            <div className="space-y-2 pb-4">
                <div className="flex justify-between items-end">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <PenTool size={12} /> Doctor's Signature
                    </h3>
                    <button onClick={clearSignature} className="text-[10px] text-red-500 hover:text-red-700 flex items-center gap-1">
                        <Eraser size={12}/> Clear
                    </button>
                </div>
                {/* 
                   Canvas Container: 
                   - Added dark:bg-slate-100 (very light grey) in dark mode to mimic paper.
                   - This ensures black ink (#000000) is highly visible.
                */}
                <div className="border border-slate-200 dark:border-slate-500 rounded-lg bg-white dark:bg-slate-100 overflow-hidden shadow-inner touch-none">
                    <canvas 
                        ref={canvasRef}
                        width={1200}
                        height={400}
                        className="w-full h-auto aspect-[3/1] cursor-crosshair touch-none block"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                    />
                </div>
                <p className="text-[10px] text-slate-400">Sign in the box above using your mouse or finger.</p>
            </div>

          </div>

          {/* RIGHT: Live Preview */}
          <div className="w-full md:w-7/12 p-8 bg-slate-100 dark:bg-slate-900 overflow-y-auto flex flex-col items-center">
             <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 self-start">Live Preview</h3>
             
             {/* Paper Mockup - Modern Design */}
             <div className="bg-white text-slate-800 p-8 shadow-2xl w-full max-w-[500px] min-h-[600px] flex flex-col font-sans relative transition-all duration-300">
                
                {/* Modern Header */}
                <div className="flex justify-between items-start border-b-2 border-brand-navy pb-6 mb-6">
                  <div>
                      <div className="font-extrabold text-xl text-brand-navy uppercase tracking-tight">{hospitalName || 'HOSPITAL NAME'}</div>
                      <div className="text-[10px] text-slate-400 font-medium uppercase tracking-widest mt-1">Official Prescription</div>
                  </div>
                  <div className="text-right">
                      <div className="font-bold text-sm text-slate-800">Dr. {docName || '...'}</div>
                      <div className="text-[10px] text-slate-500 uppercase tracking-wide">Attending Physician</div>
                  </div>
                </div>

                {/* Patient Card */}
                <div className="bg-slate-50 rounded-lg p-4 border border-slate-100 flex justify-between mb-8">
                   <div className="space-y-1 text-xs">
                     <div><span className="text-[10px] font-bold text-slate-400 uppercase w-12 inline-block">Name</span> <span className="font-semibold">{patientName}</span></div>
                     <div><span className="text-[10px] font-bold text-slate-400 uppercase w-12 inline-block">Addr</span> {patientAddress}</div>
                   </div>
                   <div className="space-y-1 text-xs text-right">
                     <div><span className="font-semibold">{new Date().toLocaleDateString()}</span> <span className="text-[10px] font-bold text-slate-400 uppercase w-12 inline-block">Date</span></div>
                     <div><span className="font-semibold">{age || '__'}y / {gender}</span> <span className="text-[10px] font-bold text-slate-400 uppercase w-12 inline-block">Info</span></div>
                   </div>
                </div>

                {/* Rx Area */}
                <div className="flex-1 px-2">
                    <div className="text-4xl font-bold font-serif text-brand-navy mb-2 leading-none">&#8478;</div>
                    <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700 pl-1">
                      {prescriptionBody || 'List drugs here...'}
                    </div>
                </div>

                {/* Modern Footer */}
                <div className="mt-12 flex justify-between items-end border-t border-slate-100 pt-6">
                   <div className="text-[9px] text-slate-300 font-medium">Generated by DrugWIZ</div>
                   <div className="text-center">
                      {signatureImg ? (
                          <img src={signatureImg} alt="Signature" className="h-10 mx-auto mb-1" />
                      ) : (
                          <div className="h-10"></div>
                      )}
                      <div className="border-t-2 border-slate-300 w-32 mb-1"></div>
                      <div className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Signature</div>
                   </div>
                </div>
             </div>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-end gap-3">
           <button 
             onClick={handleShareWhatsApp}
             className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 border border-green-200 dark:border-green-800 font-bold text-sm transition-colors"
           >
             <Share2 size={16} /> 
             <span className="hidden sm:inline">WhatsApp</span>
           </button>
           <button 
             onClick={handleShareEmail}
             className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 font-bold text-sm transition-colors"
           >
             <Mail size={16} /> 
             <span className="hidden sm:inline">Email</span>
           </button>
           <button 
             onClick={handlePrint}
             className="flex items-center gap-2 px-6 py-2 rounded-lg bg-brand-navy dark:bg-blue-600 text-white hover:bg-brand-hover dark:hover:bg-blue-700 shadow-lg font-bold text-sm transition-colors"
           >
             <Printer size={16} />
             Print / PDF
           </button>
        </div>
      </div>
    </div>
  );
};