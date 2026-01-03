
import React, { useState, useRef, useEffect } from 'react';
import { ReceiptItem, ReceiptData } from '../types';
import { Receipt as ReceiptIcon, CheckCircle2, Circle, CreditCard, ChevronDown, Check, User } from 'lucide-react';

interface ReceiptPaneProps {
  data: ReceiptData | null;
  members: string[];
  onUpdateItem: (itemId: string, assignedTo: string[]) => void;
  onUpdatePayer: (payer: string) => void;
}

const ReceiptPane: React.FC<ReceiptPaneProps> = ({ data, members, onUpdateItem, onUpdatePayer }) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!data) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400 dark:text-gray-600 p-6 sm:p-8 text-center bg-gray-50/50 dark:bg-gray-950/50">
        <div className="bg-white dark:bg-gray-900 shadow-inner p-8 sm:p-10 rounded-[32px] sm:rounded-[40px] border-2 border-dashed border-gray-200 dark:border-gray-800 transition-colors">
          <ReceiptIcon size={48} className="mx-auto mb-4 sm:mb-6 text-gray-200 dark:text-gray-800" />
          <p className="text-xl sm:text-2xl font-black text-gray-600 dark:text-gray-400 italic">Bill Ready</p>
          <p className="text-xs sm:text-sm text-gray-400 dark:text-gray-500 max-w-[180px] sm:max-w-[220px] mx-auto mt-2">The analysis will appear right here once you upload.</p>
        </div>
      </div>
    );
  }

  const miscTotal = data.tax + data.tip;

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-gray-950 p-3 sm:p-6 overflow-hidden transition-colors">
      <div className="flex-1 flex flex-col bg-white dark:bg-gray-900 shadow-2xl rounded-t-[24px] sm:rounded-t-[32px] overflow-hidden border border-gray-200 dark:border-gray-800 relative transition-colors">
        {/* Receipt Header */}
        <div className="p-5 sm:p-8 border-b border-dashed border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shrink-0">
          <div className="flex justify-between items-start mb-4 sm:mb-6">
            <div className="min-w-0 pr-2">
              <h2 className="font-black text-xl sm:text-3xl text-gray-900 dark:text-white uppercase tracking-tighter italic truncate">{data.name}</h2>
              <p className="text-[8px] sm:text-[10px] text-gray-400 dark:text-gray-500 font-mono uppercase tracking-[0.2em] mt-1 truncate">
                {new Date(data.date).toLocaleString()} • {data.id.toUpperCase()}
              </p>
            </div>
            <div className="bg-blue-600 text-white p-2 sm:p-2.5 rounded-lg sm:rounded-2xl shadow-lg shrink-0">
              <ReceiptIcon size={20} className="sm:size-[24px]" />
            </div>
          </div>

          {/* CUSTOM Payer Selection Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className={`w-full group relative p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex items-center justify-between transition-all duration-300 overflow-hidden text-left focus:outline-none ${
                data.isPayerConfirmed 
                  ? 'bg-blue-600 border-blue-500 text-white' 
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-600'
              }`}
            >
              <div className="flex items-center space-x-3 min-w-0 relative z-10">
                <div className={`p-2 rounded-xl transition-colors ${data.isPayerConfirmed ? 'bg-white/20' : 'bg-amber-500 text-white shadow-lg shadow-amber-500/20'}`}>
                  <CreditCard size={16} className="shrink-0" />
                </div>
                <div className="flex flex-col">
                  <span className={`text-[8px] font-black uppercase tracking-[0.2em] leading-none mb-1 ${data.isPayerConfirmed ? 'text-white/60' : 'text-amber-500'}`}>
                    {data.isPayerConfirmed ? 'Settled By' : 'Needs Payer'}
                  </span>
                  <div className="flex items-center">
                    <span className="text-xs sm:text-sm font-black truncate">{data.paidBy || 'Select Payer'}</span>
                    <ChevronDown size={14} className={`ml-1.5 transition-transform duration-300 ${isDropdownOpen ? 'rotate-180' : ''} ${data.isPayerConfirmed ? 'text-white/50' : 'text-amber-400'}`} />
                  </div>
                </div>
              </div>
              
              {!data.isPayerConfirmed && (
                <div className="animate-pulse bg-amber-500 w-2 h-2 rounded-full shadow-[0_0_10px_rgba(245,158,11,0.8)] relative z-10"></div>
              )}
            </button>

            {/* Premium Dropdown Menu */}
            {isDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 z-[100] bg-white dark:bg-[#0f1115] border border-gray-100 dark:border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="p-2 max-h-[280px] overflow-y-auto no-scrollbar">
                  <div className="px-3 py-2 text-[8px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 border-b border-gray-50 dark:border-white/5 mb-1">
                    Select Member
                  </div>
                  {members.map((member) => (
                    <button
                      key={member}
                      onClick={() => {
                        onUpdatePayer(member);
                        setIsDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                        data.paidBy === member 
                          ? 'bg-blue-600 text-white shadow-lg' 
                          : 'hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-black uppercase shadow-sm ${
                          data.paidBy === member 
                            ? 'bg-white/20 text-white' 
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
                        }`}>
                          {member.substring(0, 2)}
                        </div>
                        <span className="text-sm font-black italic">{member}</span>
                      </div>
                      {data.paidBy === member && <Check size={16} className="shrink-0" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Items Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-4 sm:space-y-5 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] dark:bg-[radial-gradient(#1f2937_1px,transparent_1px)] [background-size:20px_20px] sm:[background-size:24px_24px] no-scrollbar">
          {data.items.map((item) => {
            const isAssigned = item.assignedTo.length > 0;
            return (
              <div 
                key={item.id} 
                className={`group relative bg-white dark:bg-gray-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 transition-all duration-300 border-2 ${
                  isAssigned 
                    ? 'border-blue-600 dark:border-blue-500 shadow-xl shadow-blue-100 dark:shadow-blue-900/20' 
                    : 'border-gray-100 dark:border-gray-700 border-dashed'
                }`}
              >
                <div className="flex justify-between items-start mb-3 sm:mb-4">
                  <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
                    {isAssigned ? (
                      <div className="bg-blue-600 rounded-full p-0.5 shrink-0"><CheckCircle2 size={12} className="text-white sm:size-[16px]" /></div>
                    ) : (
                      <Circle size={14} className="text-gray-300 dark:text-gray-700 shrink-0 sm:size-[18px]" />
                    )}
                    <span className={`font-black text-sm sm:text-lg truncate transition-colors ${isAssigned ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-gray-600'}`}>
                      {item.name}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-black text-sm sm:text-xl text-gray-900 dark:text-gray-100">
                      {data.currency}{item.price.toFixed(2)}
                    </span>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center">
                  {item.assignedTo.length > 0 ? (
                    item.assignedTo.map((person, idx) => (
                      <span 
                        key={idx} 
                        className="inline-flex items-center px-2 py-0.5 sm:px-3 sm:py-1 bg-blue-600 text-white text-[8px] sm:text-[9px] font-black rounded-md sm:rounded-lg uppercase tracking-widest shadow-sm"
                      >
                        {person}
                      </span>
                    ))
                  ) : (
                    <span className="text-[8px] sm:text-[10px] text-gray-300 dark:text-gray-700 font-black uppercase tracking-widest italic">
                      Pending Split...
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Totals Area */}
        <div className="p-5 sm:p-8 bg-gray-50 dark:bg-gray-800 border-t border-dashed border-gray-200 dark:border-gray-700 shrink-0">
          <div className="space-y-2 sm:space-y-3">
            <div className="flex justify-between text-[9px] sm:text-xs font-black text-gray-400 uppercase tracking-widest">
              <span>Subtotal</span>
              <span className="text-gray-600 dark:text-gray-300">{data.currency}{data.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[9px] sm:text-xs font-black text-gray-400 uppercase tracking-widest">
              <span>Misc (Tax + Tip)</span>
              <span className="text-gray-600 dark:text-gray-300">{data.currency}{miscTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xl sm:text-3xl font-black text-gray-900 dark:text-white pt-3 sm:pt-6 border-t-2 sm:border-t-4 border-gray-200 dark:border-gray-700 mt-2 sm:mt-4">
              <span className="italic uppercase tracking-tighter">Grand Total</span>
              <span>{data.currency}{(data.subtotal + miscTotal).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceiptPane;
