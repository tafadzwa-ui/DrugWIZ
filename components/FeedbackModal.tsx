import React, { useState } from 'react';
import { X, MessageSquare, Send, CheckCircle2, Loader2 } from 'lucide-react';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose }) => {
  const [category, setCategory] = useState('accuracy');
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1500));
    setIsSubmitting(false);
    setSubmitted(true);
    setTimeout(() => {
        setSubmitted(false);
        setText('');
        onClose();
    }, 2500);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-brand-navy/20 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-slate-200 overflow-hidden relative">
        {/* Header */}
        <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
            <h3 className="font-bold text-slate-700 flex items-center gap-2">
                <MessageSquare size={18} className="text-brand-navy" />
                Feedback & Reports
            </h3>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={20} />
            </button>
        </div>

        {/* Content */}
        <div className="p-6">
            {submitted ? (
                <div className="flex flex-col items-center justify-center py-8 text-center text-green-600 animate-fade-in">
                    <CheckCircle2 size={48} className="mb-3" />
                    <h4 className="font-bold text-lg">Thank You!</h4>
                    <p className="text-sm text-slate-500 mt-1">Your report has been logged for review.</p>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Category</label>
                        <select 
                            value={category} 
                            onChange={(e) => setCategory(e.target.value)}
                            className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:ring-1 focus:ring-brand-navy cursor-pointer"
                        >
                            <option value="accuracy">Report Inaccuracy (EDLIZ)</option>
                            <option value="bug">Report Technical Bug</option>
                            <option value="feature">Suggest Feature</option>
                            <option value="other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Details</label>
                        <textarea 
                            required
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm h-32 resize-none focus:ring-1 focus:ring-brand-navy outline-none placeholder-slate-400"
                            placeholder="Describe the issue or suggestion..."
                        />
                    </div>

                    <div className="flex justify-end pt-2">
                        <button 
                            type="button" 
                            onClick={onClose}
                            className="mr-3 px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-700 transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit"
                            disabled={isSubmitting || !text.trim()}
                            className="bg-brand-navy hover:bg-brand-hover text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                            Submit Feedback
                        </button>
                    </div>
                </form>
            )}
        </div>
      </div>
    </div>
  );
};