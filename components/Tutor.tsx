import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChatMessage } from '../types';
import { getTutorResponse, playPronunciation } from '../services/geminiService';
import { MarkdownRenderer } from './MarkdownRenderer';
import { 
  Send, GraduationCap, User, Bot, Loader2, Book, CheckCircle2, 
  ChevronRight, PlayCircle, Menu, X, BrainCircuit, Search, Star, FileText,
  Volume2, Circle, Check, Zap
} from 'lucide-react';

// --- Curriculum Data Structure ---
interface Topic {
  id: string;
  title: string;
  prompt: string;
}

interface Module {
  id: string;
  title: string;
  topics: Topic[];
}

const SYLLABUS: Module[] = [
  {
    id: 'm1',
    title: 'Module 1: General Principles',
    topics: [
      { id: 't1-1', title: 'Rational Prescribing in Zimbabwe', prompt: 'Explain the principles of Rational Prescribing according to EDLIZ.' },
      { id: 't1-2', title: 'Pharmacokinetics Basics', prompt: 'Explain Pharmacokinetics (ADME) simply and why it matters for dosage.' },
      { id: 't1-3', title: 'Drug Interactions 101', prompt: 'What are the most common mechanisms of drug interactions to watch out for?' },
    ]
  },
  {
    id: 'm2',
    title: 'Module 2: Infectious Diseases',
    topics: [
      { id: 't2-1', title: 'Malaria Treatment (EDLIZ)', prompt: 'Teach me the current EDLIZ protocol for Uncomplicated vs Severe Malaria.' },
      { id: 't2-2', title: 'TB Therapy (DOTS)', prompt: 'What is the First Line anti-TB regimen in Zimbabwe and main side effects?' },
      { id: 't2-3', title: 'HIV & ART Guidelines', prompt: 'Summarize the current First Line ART regimen for adults in Zimbabwe.' },
      { id: 't2-4', title: 'Typhoid & Cholera', prompt: 'Pharmacological management of Typhoid and Cholera outbreaks.' },
    ]
  },
  {
    id: 'm3',
    title: 'Module 3: Non-Communicable',
    topics: [
      { id: 't3-1', title: 'Hypertension Management', prompt: 'Walk me through the step-by-step pharmacological management of Hypertension in EDLIZ.' },
      { id: 't3-2', title: 'Diabetes (Type 2)', prompt: 'Metformin vs Glibenclamide: When do we use which in Zimbabwe?' },
      { id: 't3-3', title: 'Asthma Management', prompt: 'Explain the Step-wise management of Asthma.' },
    ]
  },
  {
    id: 'm4',
    title: 'Module 4: Special Groups',
    topics: [
      { id: 't4-1', title: 'Prescribing in Pregnancy', prompt: 'Which common antibiotics are safe vs unsafe in pregnancy?' },
      { id: 't4-2', title: 'Pediatric Dosing Rules', prompt: 'What are the golden rules for pediatric dosing calculations?' },
    ]
  }
];

interface TutorProps {
  initialQuery?: string;
}

export const Tutor: React.FC<TutorProps> = ({ initialQuery }) => {
  // --- State ---
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: "👋 Welcome to the DrugWIZ Tutor! Select a topic from the curriculum to start learning, or take a quiz to test your EDLIZ knowledge.",
      timestamp: new Date()
    }
  ]);
  const [input, setInput] = useState(initialQuery || '');
  const [isTyping, setIsTyping] = useState(false);
  
  // Model Settings
  const [useFastModel, setUseFastModel] = useState(false);
  
  // Progress & Nav State
  const [completedTopics, setCompletedTopics] = useState<Set<string>>(new Set());
  const [expandedModule, setExpandedModule] = useState<string | null>('m1');
  const [showCurriculum, setShowCurriculum] = useState(false); // Mobile toggle
  const [searchQuery, setSearchQuery] = useState('');

  // Pronunciation State
  const [pronounceQuery, setPronounceQuery] = useState('');
  const [isPronouncing, setIsPronouncing] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sync prop to state if initialQuery changes
  useEffect(() => {
    if (initialQuery) {
      setInput(initialQuery);
    }
  }, [initialQuery]);

  // --- Helpers ---
  const totalTopics = SYLLABUS.reduce((acc, mod) => acc + mod.topics.length, 0);
  const progressPercentage = Math.round((completedTopics.size / totalTopics) * 100);

  // Filter Syllabus based on search
  const filteredSyllabus = useMemo(() => {
    if (!searchQuery.trim()) return SYLLABUS;
    const lowerQuery = searchQuery.toLowerCase();
    
    return SYLLABUS.map(module => {
      const moduleTitleMatch = module.title.toLowerCase().includes(lowerQuery);
      
      const matchingTopics = module.topics.filter(t => 
        t.title.toLowerCase().includes(lowerQuery) || 
        t.prompt.toLowerCase().includes(lowerQuery)
      );

      if (moduleTitleMatch) return module;
      
      if (matchingTopics.length > 0) {
        return { ...module, topics: matchingTopics };
      }

      return null;
    }).filter((m): m is Module => m !== null);
  }, [searchQuery]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // --- Handlers ---
  const handleSend = async (textOverride?: string) => {
    const textToSend = textOverride || input;
    if (!textToSend.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const responseText = await getTutorResponse(messages, userMsg.text, useFastModel);
      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: responseText,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (error) {
       const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        text: "I'm having trouble connecting to the network right now.",
        timestamp: new Date(),
        isError: true
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleTopicClick = (topicId: string, prompt: string) => {
    handleSend(`Teach me about: ${prompt}`);
    if (window.innerWidth < 768) setShowCurriculum(false); // Close menu on mobile
  };

  const toggleTopicCompletion = (topicId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCompletedTopics(prev => {
      const next = new Set(prev);
      if (next.has(topicId)) {
        next.delete(topicId);
      } else {
        next.add(topicId);
      }
      return next;
    });
  };

  const handleStartQuiz = () => {
    const activeModule = SYLLABUS.find(m => m.id === expandedModule);
    const context = activeModule ? ` about ${activeModule.title}` : ' relevant to EDLIZ Pharmacology';
    handleSend(`Please give me a multiple-choice mini-test question${context}. Do not reveal the answer yet.`);
    if (window.innerWidth < 768) setShowCurriculum(false);
  };

  const handleModuleQuiz = (e: React.MouseEvent, moduleTitle: string) => {
    e.stopPropagation();
    handleSend(`I'm ready for a quiz on ${moduleTitle}. Ask me a multiple-choice question. Do not reveal the answer until I respond.`);
    if (window.innerWidth < 768) setShowCurriculum(false);
  };

  const handlePronounce = async () => {
    if (!pronounceQuery.trim()) return;
    setIsPronouncing(true);
    try {
        await playPronunciation(pronounceQuery);
    } catch (e) {
        const utterance = new SpeechSynthesisUtterance(pronounceQuery);
        window.speechSynthesis.speak(utterance);
    } finally {
        setIsPronouncing(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] max-w-6xl mx-auto bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden md:flex-row transition-colors">
      
      {/* --- Sidebar: Curriculum & Progress --- */}
      <div className={`
        fixed inset-0 z-40 bg-white dark:bg-slate-800 md:static md:w-80 md:border-r border-slate-200 dark:border-slate-700 flex flex-col transition-transform duration-300
        ${showCurriculum ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
      `}>
        {/* Sidebar Header */}
        <div className="p-4 bg-brand-navy dark:bg-slate-900 text-white flex justify-between items-center border-b border-white/10">
          <div>
            <h2 className="font-bold text-sm flex items-center gap-2">
              <Book size={16} /> Course Map
            </h2>
            <p className="text-[10px] opacity-80 mt-1">EDLIZ Pharmacology</p>
          </div>
          <button onClick={() => setShowCurriculum(false)} className="md:hidden text-white/80">
            <X size={20} />
          </button>
        </div>

        {/* Progress & Search Section */}
        <div className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
          
          {/* AI Mode Toggle */}
          <div className="px-4 pt-3 pb-2">
            <div className="bg-white dark:bg-slate-900 rounded-lg p-1 border border-slate-200 dark:border-slate-700 flex">
                <button 
                    onClick={() => setUseFastModel(false)}
                    className={`flex-1 text-[10px] font-bold py-1.5 rounded flex items-center justify-center gap-1 transition-all ${!useFastModel ? 'bg-brand-navy text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'}`}
                >
                    <BrainCircuit size={12} />
                    Deep Reasoning
                </button>
                <button 
                    onClick={() => setUseFastModel(true)}
                    className={`flex-1 text-[10px] font-bold py-1.5 rounded flex items-center justify-center gap-1 transition-all ${useFastModel ? 'bg-blue-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'}`}
                >
                    <Zap size={12} className="fill-current" />
                    Fast Chat
                </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="px-4 py-2">
            <div className="flex justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              <span>Progress</span>
              <span>{progressPercentage}%</span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
              <div 
                className="bg-emerald-500 h-2 rounded-full transition-all duration-500 shadow-sm" 
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
          </div>

          {/* Search Input */}
          <div className="px-4 pb-3">
             <div className="relative">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                <input 
                  type="text" 
                  placeholder="Search topics..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-lg text-xs outline-none focus:ring-1 focus:ring-brand-navy text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500"
                />
             </div>
          </div>

          <div className="px-4 pb-3">
             <button 
              onClick={handleStartQuiz}
              className="w-full flex items-center justify-center gap-2 bg-purple-100 dark:bg-purple-900/30 hover:bg-purple-200 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 text-xs font-bold py-2 rounded-lg transition-colors border border-purple-200 dark:border-purple-800"
            >
              <BrainCircuit size={14} />
              Take Mini Test
            </button>
          </div>
        </div>

        {/* Modules List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
          {filteredSyllabus.length === 0 && (
             <div className="text-center p-6 text-slate-400 text-xs">
                No topics found matching "{searchQuery}"
             </div>
          )}

          {filteredSyllabus.map(module => {
            const isOpen = expandedModule === module.id || searchQuery.length > 0;
            return (
              <div key={module.id} className="border border-slate-100 dark:border-slate-700 rounded-lg overflow-hidden">
                <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                  <button
                    onClick={() => setExpandedModule(expandedModule === module.id ? null : module.id)}
                    className="flex-1 flex items-center text-left min-w-0"
                  >
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{module.title}</span>
                    <ChevronRight size={14} className={`text-slate-400 ml-2 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                  
                  <div className="flex items-center gap-1 ml-2 shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSend(`Create a high-yield study summary table for ${module.title}. Include Drug Class, MOA, Indications, and Side Effects.`);
                      }}
                      className="p-1.5 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded border border-blue-200 dark:border-blue-800 flex items-center gap-1 transition-colors"
                      title="Generate Study Sheet"
                    >
                      <FileText size={14} />
                      <span className="text-[10px] font-bold hidden sm:inline">Summary</span>
                    </button>
                    
                    <button
                      onClick={(e) => handleModuleQuiz(e, module.title)}
                      className="p-1.5 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 rounded border border-purple-200 dark:border-purple-800 flex items-center gap-1 transition-colors"
                      title="Start Quiz"
                    >
                      <BrainCircuit size={14} />
                      <span className="text-[10px] font-bold hidden sm:inline">Quiz</span>
                    </button>
                  </div>
                </div>
                
                {isOpen && (
                  <div className="bg-white dark:bg-slate-800 p-2 animate-fade-in space-y-1">
                    {module.topics.map(topic => {
                      const isCompleted = completedTopics.has(topic.id);
                      return (
                        <div
                          key={topic.id}
                          className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-all group border ${
                            isCompleted 
                              ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 shadow-sm' 
                              : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border-transparent border-b-slate-50 dark:border-b-slate-800'
                          }`}
                        >
                          <button
                            onClick={() => handleTopicClick(topic.id, topic.prompt)}
                            className="flex-1 flex items-center gap-3 min-w-0 text-left group-hover/btn:text-brand-navy dark:group-hover/btn:text-blue-400"
                          >
                            {isCompleted ? (
                                <div className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 p-1 rounded-full shrink-0 shadow-sm ring-1 ring-white dark:ring-transparent">
                                  <Check size={12} strokeWidth={3} />
                                </div>
                            ) : (
                                <PlayCircle size={16} className="text-slate-300 dark:text-slate-500 group-hover:text-slate-400 dark:group-hover:text-slate-400 shrink-0 transition-colors" />
                            )}
                            <div className="flex-1 min-w-0">
                                <span className={`text-xs block leading-tight ${isCompleted ? 'font-bold text-emerald-900 dark:text-emerald-100' : 'font-medium text-slate-600 dark:text-slate-300'}`}>
                                {topic.title}
                                </span>
                            </div>
                          </button>

                          <button
                            onClick={(e) => toggleTopicCompletion(topic.id, e)}
                            className={`p-1.5 rounded-full shrink-0 transition-all ${
                                isCompleted 
                                ? 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40' 
                                : 'text-slate-300 dark:text-slate-600 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
                            }`}
                            title={isCompleted ? "Mark as Incomplete" : "Mark as Done"}
                          >
                             {isCompleted ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Pronunciation Coach Widget */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
          <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2 flex items-center gap-2">
            <Volume2 size={14} /> Pronunciation Coach
          </h3>
          <div className="flex gap-2">
            <input 
              value={pronounceQuery}
              onChange={(e) => setPronounceQuery(e.target.value)}
              placeholder="e.g. Ceftriaxone"
              className="flex-1 min-w-0 text-xs p-2 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-brand-navy dark:focus:ring-blue-500 outline-none"
            />
            <button 
              onClick={handlePronounce}
              disabled={isPronouncing || !pronounceQuery}
              className="bg-brand-navy dark:bg-blue-600 text-white p-2 rounded hover:bg-brand-hover dark:hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
              title="Listen to pronunciation"
            >
              {isPronouncing ? <Loader2 size={14} className="animate-spin" /> : <PlayCircle size={14} />}
            </button>
          </div>
        </div>
      </div>


      {/* --- Main Content: Chat --- */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50 dark:bg-slate-900 relative transition-colors">
        
        {/* Mobile Toggle Header */}
        <div className="md:hidden bg-white dark:bg-slate-800 border-b dark:border-slate-700 p-3 flex items-center gap-3 shadow-sm z-10">
           <button onClick={() => setShowCurriculum(true)} className="p-2 bg-slate-100 dark:bg-slate-700 rounded-md">
             <Menu size={18} className="text-slate-600 dark:text-slate-300"/>
           </button>
           <span className="text-sm font-bold text-brand-navy dark:text-white">PharmaTutor Chat</span>
           <div className="ml-auto text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-full border border-emerald-100 dark:border-emerald-800">
             {progressPercentage}%
           </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={`flex items-start gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-slate-700 dark:bg-slate-600' : 'bg-brand-navy dark:bg-blue-600'}`}>
                {msg.role === 'user' ? <User size={16} className="text-white" /> : <Bot size={16} className="text-white" />}
              </div>
              
              <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl px-4 py-3 shadow-sm text-sm ${
                msg.role === 'user' 
                  ? 'bg-slate-800 text-white rounded-tr-none' 
                  : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-100 dark:border-slate-700 rounded-tl-none'
              }`}>
                {msg.role === 'model' ? (
                  <MarkdownRenderer content={msg.text} />
                ) : (
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                )}
                <span className={`text-[10px] block mt-1 opacity-60`}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
          
          {isTyping && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-navy dark:bg-blue-600 flex items-center justify-center">
                <Bot size={16} className="text-white" />
              </div>
              <div className="bg-white dark:bg-slate-800 px-4 py-3 rounded-2xl rounded-tl-none border border-slate-100 dark:border-slate-700 shadow-sm flex items-center gap-2">
                 <Loader2 className="animate-spin text-brand-navy dark:text-blue-400" size={16} />
                 <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                   {useFastModel ? "Replying..." : "Thinking deeply..."}
                 </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700">
          <div className="flex gap-2">
            <input 
              type="text" 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Ask a question or answer the quiz..."
              className="flex-1 p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-brand-navy dark:focus:ring-blue-500 focus:border-transparent outline-none transition-all placeholder-slate-400"
            />
            <button 
              onClick={() => handleSend()}
              disabled={!input.trim() || isTyping}
              className="bg-brand-navy dark:bg-blue-600 text-white p-3 rounded-xl hover:bg-brand-hover dark:hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-95"
            >
              <Send size={20} />
            </button>
          </div>
          <div className="text-[10px] text-center text-slate-400 dark:text-slate-500 mt-2 flex items-center justify-center gap-1">
             <span>Model: {useFastModel ? 'Gemini Flash Lite' : 'Gemini 3 Pro (Thinking)'}</span>
          </div>
        </div>

      </div>
    </div>
  );
};