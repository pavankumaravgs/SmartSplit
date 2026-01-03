
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Sparkles, User as UserIcon, MessageCircle, ArrowRight, RotateCcw } from 'lucide-react';
import { ChatMessage, ReceiptItem } from '../types';

interface ChatPaneProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isLoading: boolean;
  canUndo?: boolean;
  onUndo?: () => void;
  members?: string[];
  receiptItems?: ReceiptItem[];
  onMessageClick?: (content: string) => void;
  inputOverride?: string;
  onClearInputOverride?: () => void;
}

const ChatPane: React.FC<ChatPaneProps> = ({ 
  messages, 
  onSendMessage, 
  isLoading, 
  canUndo, 
  onUndo, 
  members = [],
  receiptItems = [],
  onMessageClick,
  inputOverride,
  onClearInputOverride
}) => {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inputOverride !== undefined && inputOverride !== null && inputOverride !== '') {
      setInput(inputOverride);
      if (onClearInputOverride) onClearInputOverride();
    }
  }, [inputOverride, onClearInputOverride]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isLoading) {
      onSendMessage(input.trim());
      setInput('');
    }
  };

  const suggestions = useMemo(() => {
    if (members.length === 0) return ["Create a bill...", "Add Coffee 50"];
    const m1 = members[0];
    const m2 = members[1] || "someone";
    if (receiptItems.length === 0) return [`Beer for ${m1} was 200`, `${m1} had Coffee 50 and Pizza 500`, `${m1} paid for the whole bill`, `Add 100 for tax`];
    const unassignedItems = receiptItems.filter(item => item.assignedTo.length === 0);
    const targetItems = unassignedItems.length > 0 ? unassignedItems : receiptItems;
    const item1 = targetItems[0]?.name || "this item";
    const item2 = targetItems[1]?.name || "that item";
    return [`${m1} had the ${item1}`, `Split ${item1} between ${m1} and ${m2}`, `Everyone shared the ${item2}`, `Remaining items to ${m1}`, `${m1} paid the whole bill`].slice(0, 4);
  }, [members, receiptItems]);

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-950 transition-colors">
      <div className="px-4 sm:px-6 py-4 border-b dark:border-gray-800 flex items-center justify-between bg-white/90 dark:bg-gray-950/90 backdrop-blur-md sticky top-0 z-10 shrink-0">
        <div className="flex items-center space-x-2 sm:space-x-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-tr from-blue-600 to-blue-400 rounded-lg sm:rounded-2xl flex items-center justify-center shadow-lg">
            <Sparkles className="text-white size-4 sm:size-5" />
          </div>
          <div>
            <h2 className="font-black text-gray-900 dark:text-white text-sm sm:text-base leading-tight italic uppercase tracking-tighter">Split AI</h2>
            <p className="text-[7px] sm:text-[9px] text-blue-500 dark:text-blue-400 font-black uppercase tracking-[0.2em]">Real-time Logic</p>
          </div>
        </div>
        {canUndo && (
          <button onClick={onUndo} disabled={isLoading} className="flex items-center space-x-1 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-full text-[9px] font-black uppercase tracking-widest hover:bg-amber-100 transition-all disabled:opacity-50">
            <RotateCcw size={10} /><span>Undo</span>
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6 sm:space-y-8 bg-gradient-to-b from-gray-50/30 dark:from-gray-900/10 to-white dark:to-gray-950 no-scrollbar">
        {messages.length === 0 && (
          <div className="max-w-xs sm:max-w-sm mx-auto text-center space-y-4 pt-12 sm:pt-16">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-blue-50 dark:bg-blue-900/20 rounded-[28px] sm:rounded-[32px] flex items-center justify-center mx-auto mb-4">
              <MessageCircle className="text-blue-500 dark:text-blue-400 size-8 sm:size-10" />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white italic tracking-tight">Assign Items</h3>
            <p className="text-xs sm:text-sm text-gray-500 font-medium leading-relaxed px-4">Tell me who had what. Use names, items, or shared scenarios.</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
            <div className={`flex items-end space-x-2 sm:space-x-3 max-w-[90%] sm:max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse space-x-reverse' : 'flex-row'}`}>
              <div className={`flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-2xl flex items-center justify-center mb-1 shadow-sm transition-colors ${msg.role === 'user' ? 'bg-gray-900 dark:bg-blue-600 text-white' : 'bg-blue-600 dark:bg-gray-800 text-white'}`}>
                {msg.role === 'user' ? <UserIcon size={14} /> : <Sparkles size={14} />}
              </div>
              <div 
                onClick={() => msg.role === 'user' && onMessageClick?.(msg.content)}
                className={`px-4 py-3 sm:px-5 sm:py-4 rounded-[20px] sm:rounded-[24px] shadow-sm relative group transition-all ${msg.role === 'user' ? 'bg-gray-900 dark:bg-blue-600 text-white rounded-br-none cursor-pointer hover:brightness-110 active:scale-95' : 'bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border border-gray-100 dark:border-gray-800 rounded-bl-none shadow-md'}`}
              >
                <p className="text-[11px] sm:text-sm font-bold leading-relaxed tracking-tight">{msg.content}</p>
              </div>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start animate-in fade-in slide-in-from-left-4">
            <div className="flex items-center space-x-3 bg-white dark:bg-gray-900 px-4 py-3 rounded-[20px] border border-blue-50 dark:border-gray-800 shadow-xl">
              <div className="flex space-x-1">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span className="text-[8px] sm:text-[10px] font-black text-blue-500 uppercase tracking-widest">Logic</span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 sm:p-8 bg-white dark:bg-gray-950 border-t dark:border-gray-800 transition-colors shrink-0">
        {!isLoading && (
          <div className="flex overflow-x-auto pb-4 space-x-2 no-scrollbar">
            {suggestions.map((text, i) => (
              <button key={i} onClick={() => onSendMessage(text)} className="flex-shrink-0 px-3 py-1.5 rounded-full bg-gray-50 dark:bg-gray-900 text-gray-600 dark:text-gray-400 text-[9px] font-black uppercase tracking-widest border border-gray-100 dark:border-gray-800 hover:bg-blue-600 hover:text-white transition-all whitespace-nowrap">{text}</button>
            ))}
          </div>
        )}
        <form onSubmit={handleSubmit} className="relative group">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Sujith had the pizza..."
            className="w-full bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-[20px] sm:rounded-[24px] pl-5 pr-14 py-4 sm:py-5 text-xs sm:text-sm font-bold focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:bg-white transition-all dark:text-white"
            disabled={isLoading}
          />
          <button type="submit" disabled={!input.trim() || isLoading} className="absolute right-2 top-2 bottom-2 aspect-square bg-blue-600 text-white rounded-lg sm:rounded-2xl flex items-center justify-center hover:bg-blue-700 disabled:bg-gray-200 transition-all shadow-lg active:scale-95">
            <ArrowRight size={20} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatPane;
