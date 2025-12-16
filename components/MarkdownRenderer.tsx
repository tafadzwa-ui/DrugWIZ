import React from 'react';

export const MarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  // Split content by H1/H2 headers (# or ##)
  // We use a regex that looks for lines starting with #
  const parts = content.split(/^(?=#{1,2}\s)/gm);

  const getSectionStyle = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes('diagnosis') || lower.includes('🩺')) {
      return {
        bg: 'bg-blue-50 dark:bg-blue-900/20',
        border: 'border-blue-200 dark:border-blue-800',
        icon: 'text-blue-600 dark:text-blue-400',
        title: 'Diagnosis'
      };
    }
    if (lower.includes('treatment') || lower.includes('pharmacological') || lower.includes('💊')) {
      return {
        bg: 'bg-emerald-50 dark:bg-emerald-900/20',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: 'text-emerald-600 dark:text-emerald-400',
        title: 'Treatment Plan'
      };
    }
    if (lower.includes('safety') || lower.includes('interaction') || lower.includes('⚠️') || lower.includes('critique')) {
      return {
        bg: 'bg-amber-50 dark:bg-amber-900/20',
        border: 'border-amber-200 dark:border-amber-800',
        icon: 'text-amber-600 dark:text-amber-400',
        title: 'Safety Alerts'
      };
    }
    if (lower.includes('counseling') || lower.includes('monitoring') || lower.includes('📋') || lower.includes('notes')) {
      return {
        bg: 'bg-purple-50 dark:bg-purple-900/20',
        border: 'border-purple-200 dark:border-purple-800',
        icon: 'text-purple-600 dark:text-purple-400',
        title: 'Clinical Notes'
      };
    }
    return {
      bg: 'bg-white dark:bg-slate-800',
      border: 'border-slate-100 dark:border-slate-700',
      icon: 'text-slate-600',
      title: ''
    };
  };

  const parseBold = (text: string) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-slate-900 dark:text-white">$1</strong>')
      .replace(/`([^`]+)`/g, '<code class="bg-slate-100 dark:bg-slate-700 px-1 rounded text-xs font-mono">$1</code>');
  };

  const renderContent = (text: string) => {
    // Basic bold/list formatting
    return text.split('\n').map((line, i) => {
      if (!line.trim()) return <div key={i} className="h-2" />;
      
      // Headers inside section (e.g. ###)
      if (line.trim().startsWith('###')) {
        return <h4 key={i} className="font-bold text-slate-700 dark:text-slate-200 mt-2 mb-1">{line.replace(/^#+\s/, '')}</h4>
      }

      // Lists
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
         const content = line.replace(/^[-*]\s/, '');
         return (
           <div key={i} className="flex items-start gap-2 mb-1 pl-1">
             <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current opacity-40 shrink-0" />
             <span dangerouslySetInnerHTML={{__html: parseBold(content)}} />
           </div>
         );
      }

      return <p key={i} className="mb-1" dangerouslySetInnerHTML={{__html: parseBold(line)}} />;
    });
  };

  return (
    <div className="space-y-4">
      {parts.map((part, index) => {
        if (!part.trim()) return null;

        // Extract header if present
        const match = part.match(/^(#{1,2})\s+(.*)(\n|$)/);
        const headerTitle = match ? match[2] : '';
        const body = match ? part.substring(match[0].length) : part;

        // If no header was found, just render plain text block
        if (!match) {
           return <div key={index} className="text-sm text-slate-700 dark:text-slate-300">{renderContent(part)}</div>;
        }

        const style = getSectionStyle(headerTitle);

        return (
          <div key={index} className={`rounded-xl border p-4 ${style.bg} ${style.border}`}>
            <h3 className={`font-bold text-sm uppercase tracking-wider mb-3 flex items-center gap-2 ${style.icon}`}>
               {/* Could add dynamic icons here if passed in getSectionStyle, simplified for now to just color */}
               {headerTitle}
            </h3>
            <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              {renderContent(body)}
            </div>
          </div>
        );
      })}
    </div>
  );
};