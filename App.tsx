
import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Group, ReceiptData, ChatMessage, AppView, ReceiptItem, Theme } from './types';
import ReceiptPane from './components/ReceiptPane';
import ChatPane from './components/ChatPane';
import SummaryPane from './components/SummaryPane';
import GroupsList from './components/GroupsList';
import GroupDetail from './components/GroupDetail';
import { analyzeReceipt, interpretCommand, InterpretationResult } from './services/geminiService';
import { 
  SplitSquareHorizontal, 
  ChevronLeft, 
  Plus, 
  Settings, 
  Loader2,
  X,
  Receipt as ReceiptIcon,
  Maximize2,
  UserPlus,
  PanelRight,
  Sun,
  Moon,
  Laptop,
  Image as ImageIcon,
  MessageSquare,
  Wallet,
  TrendingUp,
  TrendingDown,
  HelpCircle,
  Zap,
  Box,
  Cpu
} from 'lucide-react';

const CURRENCIES = [
  { symbol: '₹', name: 'Indian Rupee' },
  { symbol: '$', name: 'US Dollar' },
  { symbol: '€', name: 'Euro' },
  { symbol: '£', name: 'British Pound' },
  { symbol: '¥', name: 'Japanese Yen' },
  { symbol: 'A$', name: 'Australian Dollar' },
  { symbol: 'CA$', name: 'Canadian Dollar' },
];

const THEMES: { id: Theme; name: string; icon: any }[] = [
  { id: 'light', name: 'Light', icon: Sun },
  { id: 'dark', name: 'Dark', icon: Moon },
  { id: 'system', name: 'System', icon: Laptop },
];

const MODELS = [
  { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro', desc: 'Highest reasoning & accuracy', icon: Box },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash', desc: 'Fastest for simple tasks', icon: Zap },
];

const App: React.FC = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [view, setView] = useState<AppView>('GROUPS_LIST');
  const [globalCurrency, setGlobalCurrency] = useState('₹');
  const [theme, setTheme] = useState<Theme>('dark');
  const [aiModel, setAiModel] = useState<'gemini-3-pro-preview' | 'gemini-3-flash-preview'>('gemini-3-pro-preview');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedReceiptId, setSelectedReceiptId] = useState<string | null>(null);
  const [isMobileReceiptOpen, setIsMobileReceiptOpen] = useState(false);
  const [isDesktopSummaryVisible, setIsDesktopSummaryVisible] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddGroupModalOpen, setIsAddGroupModalOpen] = useState(false);
  const [isFabMenuOpen, setIsFabMenuOpen] = useState(false);
  
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzingReceipt, setIsAnalyzingReceipt] = useState(false);
  const [chatInputOverride, setChatInputOverride] = useState('');
  
  const [pendingInterpretation, setPendingInterpretation] = useState<InterpretationResult | null>(null);

  useEffect(() => {
    const root = window.document.documentElement;
    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const activeGroup = useMemo(() => 
    groups.find(g => g.id === selectedGroupId) || null, 
  [groups, selectedGroupId]);

  const activeReceipt = useMemo(() => 
    activeGroup?.receipts.find(r => r.id === selectedReceiptId) || null, 
  [activeGroup, selectedReceiptId]);

  const memberSummaries = useMemo<Record<string, { share: number, paid: number }>>(() => {
    if (!activeGroup) return {};
    const map: Record<string, { share: number, paid: number }> = {};
    activeGroup.members.forEach(m => map[m] = { share: 0, paid: 0 });

    activeGroup.receipts.forEach(receipt => {
      if (map[receipt.paidBy]) {
        map[receipt.paidBy].paid += (receipt.subtotal + receipt.tax + receipt.tip);
      }
      const items = receipt.items;
      const subtotalTotal = items.reduce((sum, i) => sum + i.price, 0);
      items.forEach(item => {
        if (item.assignedTo.length > 0) {
          const splitPrice = item.price / item.assignedTo.length;
          item.assignedTo.forEach(person => {
            if (map[person] !== undefined) map[person].share += splitPrice;
          });
        }
      });
      const membersInThisBill = new Set<string>(items.flatMap(i => i.assignedTo));
      if (subtotalTotal > 0) {
        membersInThisBill.forEach(person => {
          if (map[person] !== undefined) {
            const personSubtotal = items
              .filter(it => it.assignedTo.includes(person))
              .reduce((s, it) => s + (it.price / it.assignedTo.length), 0);
            const proportion = personSubtotal / subtotalTotal;
            map[person].share += (receipt.tax + receipt.tip) * proportion;
          }
        });
      }
    });
    return map;
  }, [activeGroup]);

  const handleCreateGroup = (name: string, members: string[]) => {
    const newGroup: Group = {
      id: Math.random().toString(36).substring(7),
      name,
      members,
      receipts: [],
      preferredCurrency: globalCurrency
    };
    setGroups(prev => [...prev, newGroup]);
    setSelectedGroupId(newGroup.id);
    setView('GROUP_DETAIL');
    setIsAddGroupModalOpen(false);
  };

  const handleUpdateCurrency = (symbol: string) => {
    setGlobalCurrency(symbol);
    setGroups(prev => prev.map(g => ({
      ...g,
      preferredCurrency: symbol,
      receipts: g.receipts.map(r => ({ ...r, currency: symbol }))
    })));
  };

  const handleRenameReceipt = (receiptId: string, name: string) => {
    setGroups(prev => prev.map(g => {
      if (g.id === selectedGroupId) {
        return {
          ...g,
          receipts: g.receipts.map(r => r.id === receiptId ? { ...r, name } : r)
        };
      }
      return g;
    }));
  };

  const handleUpdatePayer = (receiptId: string, payer: string, isConfirmed: boolean = true) => {
    setGroups(prev => prev.map(g => {
      if (g.id === selectedGroupId) {
        return {
          ...g,
          receipts: g.receipts.map(r => r.id === receiptId ? { ...r, paidBy: payer, isPayerConfirmed: isConfirmed } : r)
        };
      }
      return g;
    }));
  };

  const handleUpdateMembers = (newMembers: string[]) => {
    setGroups(prev => prev.map(g => {
      if (g.id === selectedGroupId) return { ...g, members: newMembers };
      return g;
    }));
  };

  const addMessage = useCallback((role: 'user' | 'assistant', content: string, isQuestion: boolean = false) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      role,
      content,
      timestamp: Date.now(),
      isQuestion
    }]);
  }, []);

  const handleUndo = useCallback(() => {
    if (!activeGroup || !activeReceipt || !activeReceipt.history?.length) return;
    setGroups(prev => prev.map(g => {
      if (g.id === activeGroup.id) {
        const updatedReceipts = g.receipts.map(r => {
          if (r.id === activeReceipt.id && r.history?.length) {
            const newHistory = [...r.history];
            const previousState = newHistory.pop();
            return { ...r, items: previousState || r.items, history: newHistory };
          }
          return r;
        });
        return { ...g, receipts: updatedReceipts };
      }
      return g;
    }));
    addMessage('assistant', "Okay, I've undone that.");
  }, [activeGroup, activeReceipt, addMessage]);

  const applyAssignments = useCallback((result: InterpretationResult, currentMembers: string[]) => {
    if (!activeGroup || !activeReceipt || !result.assignments) return;
    setGroups(prev => prev.map(g => {
      if (g.id === activeGroup.id) {
        const updatedReceipts = g.receipts.map(r => {
          if (r.id === activeReceipt.id) {
            const currentHistory = r.history || [];
            const newHistory = [...currentHistory, JSON.parse(JSON.stringify(r.items))];
            const newItems = [...r.items];
            
            result.assignments!.forEach(assignment => {
              const targets = assignment.itemNames.map(n => n.toLowerCase());
              const isGlobal = targets.some(t => ['all', 'everything', 'everyone', '*', 'total', 'bill', 'remaining', 'left', 'unassigned'].includes(t));
              
              newItems.forEach(item => {
                const isItemUnassigned = item.assignedTo.length === 0;
                const isRemainingKeyword = targets.some(t => ['remaining', 'left', 'unassigned'].includes(t));
                
                const itemMatch = (isGlobal && (!isRemainingKeyword || isItemUnassigned)) || 
                                targets.some(t => 
                                  item.name.toLowerCase().includes(t) || t.includes(item.name.toLowerCase())
                                );
                
                if (itemMatch) {
                  const updatedPeople = new Set(assignment.action === 'set' ? [] : item.assignedTo);
                  assignment.people.forEach(person => {
                    const personLower = person.toLowerCase();
                    if (['everyone', 'all', 'all members', 'us'].includes(personLower)) {
                      currentMembers.forEach(m => updatedPeople.add(m));
                    } else {
                      const memberMatch = currentMembers.find(m => m.toLowerCase() === personLower) || person;
                      if (assignment.action === 'remove') updatedPeople.delete(memberMatch);
                      else updatedPeople.add(memberMatch);
                    }
                  });
                  item.assignedTo = Array.from(updatedPeople);
                }
              });
            });
            return { ...r, items: newItems, history: newHistory };
          }
          return r;
        });
        return { ...g, receipts: updatedReceipts };
      }
      return g;
    }));
  }, [activeGroup, activeReceipt]);

  const handleChatCommand = async (text: string, isRetry: boolean = false, overrideMembers?: string[]) => {
    if (!activeGroup) return;
    if (!isRetry) addMessage('user', text);
    
    setIsProcessing(true);
    setPendingInterpretation(null);
    
    const membersToUse = overrideMembers || activeGroup.members;
    
    try {
      const result = await interpretCommand(text, activeReceipt || {}, membersToUse, aiModel);
      
      if (activeReceipt && !activeReceipt.isPayerConfirmed && !result.newReceipt?.paidBy && !isRetry) {
        const mentionedPayer = membersToUse.find(m => text.toLowerCase().includes(m.toLowerCase()));
        if (mentionedPayer) {
           handleUpdatePayer(activeReceipt.id, mentionedPayer, true);
        } else {
          addMessage('assistant', "Before we split, who paid for this bill?", true);
          setPendingInterpretation({ ...result, type: 'confirm_payer' });
          setIsProcessing(false);
          return;
        }
      }

      if (result.type === 'clarification' && result.question) {
        addMessage('assistant', result.question, true);
        setPendingInterpretation(result);
        setIsProcessing(false);
        return;
      }

      if (result.unknownPeople && result.unknownPeople.length > 0) {
        const trulyUnknown = result.unknownPeople.filter(p => 
          !membersToUse.some(m => m.toLowerCase() === p.toLowerCase())
        );
        if (trulyUnknown.length > 0) {
          setPendingInterpretation({ ...result, unknownPeople: trulyUnknown });
          addMessage('assistant', `I found some new names: ${trulyUnknown.join(', ')}. Should I add everyone to the group?`, true);
          setIsProcessing(false);
          return;
        }
      }

      if (result.type === 'create_receipt' || (result.newReceipt?.items && result.newReceipt.items.length > 0)) {
        if (activeReceipt) {
          setGroups(prev => prev.map(g => {
            if (g.id === selectedGroupId) {
              const updatedReceipts = g.receipts.map(r => {
                if (r.id === activeReceipt.id) {
                  const currentHistory = r.history || [];
                  const newHistory = [...currentHistory, JSON.parse(JSON.stringify(r.items))];

                  const addedItems = (result.newReceipt?.items || []).map((it, idx) => ({
                    id: `adhoc-${Date.now()}-${idx}`,
                    name: it.name,
                    price: it.price,
                    assignedTo: (it.assignedTo || []).map(p => 
                      membersToUse.find(m => m.toLowerCase() === p.toLowerCase()) || p
                    )
                  }));
                  
                  const newItemsList = [...r.items, ...addedItems];
                  const finalPayer = result.newReceipt?.paidBy 
                    ? (membersToUse.find(m => m.toLowerCase() === result.newReceipt.paidBy?.toLowerCase()) || result.newReceipt.paidBy)
                    : r.paidBy;
                  
                  return {
                    ...r,
                    name: result.suggestedTitle || r.name,
                    items: newItemsList,
                    subtotal: newItemsList.reduce((sum, i) => sum + i.price, 0),
                    tax: r.tax + (result.newReceipt?.tax || 0),
                    tip: r.tip + (result.newReceipt?.tip || 0),
                    paidBy: finalPayer,
                    isPayerConfirmed: result.newReceipt?.paidBy ? true : r.isPayerConfirmed,
                    history: newHistory
                  };
                }
                return r;
              });
              return { ...g, receipts: updatedReceipts };
            }
            return g;
          }));
          addMessage('assistant', result.explanation);
        } else {
          const newReceipt: ReceiptData = {
            id: Math.random().toString(36).substring(7),
            name: result.suggestedTitle || result.newReceipt?.name || "New Receipt",
            date: Date.now(),
            items: (result.newReceipt?.items || []).map((it, idx) => ({
              id: `item-${idx}`,
              name: it.name,
              price: it.price,
              assignedTo: (it.assignedTo || []).map(p => 
                membersToUse.find(m => m.toLowerCase() === p.toLowerCase()) || p
              )
            })),
            subtotal: result.newReceipt?.subtotal || 0,
            tax: result.newReceipt?.tax || 0,
            tip: result.newReceipt?.tip || 0,
            currency: globalCurrency,
            paidBy: result.newReceipt?.paidBy 
              ? (membersToUse.find(m => m.toLowerCase() === result.newReceipt.paidBy?.toLowerCase()) || result.newReceipt.paidBy || membersToUse[0])
              : membersToUse[0],
            isPayerConfirmed: !!result.newReceipt?.paidBy,
            history: []
          };
          setGroups(prev => prev.map(g => {
            if (g.id === selectedGroupId) return { ...g, receipts: [...g.receipts, newReceipt] };
            return g;
          }));
          setSelectedReceiptId(newReceipt.id);
          setView('RECEIPT_VIEW');
          addMessage('assistant', `Bill created! ${result.explanation}`);
        }
      } else if (result.type === 'assignment' && (result.assignments || result.newReceipt?.paidBy)) {
        if (!activeReceipt) {
          addMessage('assistant', "Open a bill first or tell me what to add (e.g. 'Coffee 50 for Sarah').");
        } else {
          if (result.newReceipt?.paidBy) {
            handleUpdatePayer(activeReceipt.id, result.newReceipt.paidBy, true);
          }
          if (result.assignments) {
            applyAssignments(result, membersToUse);
          }
          addMessage('assistant', result.explanation);
        }
      }
    } catch (error) {
      addMessage('assistant', "I had trouble processing that. Can you rephrase?");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmAddAndApply = (names: string[]) => {
    if (!activeGroup || !pendingInterpretation) return;
    const updatedMembers = [...activeGroup.members, ...names];
    setGroups(prev => prev.map(g => {
      if (g.id === activeGroup.id) return { ...g, members: updatedMembers };
      return g;
    }));
    const lastUserMsg = messages.filter(m => m.role === 'user').pop();
    if (lastUserMsg) {
      handleChatCommand(lastUserMsg.content, true, updatedMembers);
    }
    setPendingInterpretation(null);
  };

  const handleManualBillStart = () => {
    if (!selectedGroupId || !activeGroup) return;
    const draftReceipt: ReceiptData = {
      id: Math.random().toString(36).substring(7),
      name: "Manual Bill",
      date: Date.now(),
      items: [],
      subtotal: 0,
      tax: 0,
      tip: 0,
      currency: globalCurrency,
      paidBy: activeGroup.members[0] || "Me",
      isPayerConfirmed: false,
      history: []
    };
    setGroups(prev => prev.map(g => {
      if (g.id === selectedGroupId) return { ...g, receipts: [...g.receipts, draftReceipt] };
      return g;
    }));
    setSelectedReceiptId(draftReceipt.id);
    setView('RECEIPT_VIEW');
    setMessages([]);
    setIsFabMenuOpen(false);
    addMessage('assistant', "Starting manual bill! What did you have? (e.g. 'Beer 200 for John')");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedGroupId || !activeGroup) return;
    setIsAnalyzingReceipt(true);
    setIsFabMenuOpen(false);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => { if (typeof reader.result === 'string') resolve(reader.result.split(',')[1]); else reject(new Error("Failed to read file")); };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const receiptData = await analyzeReceipt(base64, globalCurrency, aiModel);
      const newReceipt: ReceiptData = {
        id: Math.random().toString(36).substring(7),
        name: receiptData.name || "New Receipt",
        date: Date.now(),
        items: (receiptData.items || []) as ReceiptItem[],
        subtotal: receiptData.subtotal || 0,
        tax: receiptData.tax || 0,
        tip: receiptData.tip || 0,
        currency: receiptData.currency || globalCurrency,
        paidBy: activeGroup.members[0] || "Me",
        isPayerConfirmed: false,
        history: []
      };
      setGroups(prev => prev.map(g => { if (g.id === selectedGroupId) return { ...g, receipts: [...g.receipts, newReceipt] }; return g; }));
      setSelectedReceiptId(newReceipt.id);
      setView('RECEIPT_VIEW');
      setMessages([{ id: Math.random().toString(36).substring(7), role: 'assistant', content: `Analyzed ${newReceipt.name}. Who paid for this?`, timestamp: Date.now() }]);
    } catch (error) {
      addMessage('assistant', "Could not read that receipt. Please check clarity.");
    } finally {
      setIsAnalyzingReceipt(false);
    }
  };

  const handleBackFromReceipt = () => {
    if (activeReceipt && activeReceipt.items.length === 0) {
      setGroups(prev => prev.map(g => { if (g.id === selectedGroupId) return { ...g, receipts: g.receipts.filter(r => r.id !== activeReceipt.id) }; return g; }));
    }
    setView('GROUP_DETAIL');
    setIsMobileReceiptOpen(false);
    setPendingInterpretation(null);
    setMessages([]);
  };

  const handleMessageClick = (content: string) => {
    setChatInputOverride(content);
  };

  return (
    <div className="min-h-screen flex flex-col h-screen overflow-hidden bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 transition-colors font-inter">
      <header className="bg-white/80 dark:bg-gray-950/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 px-4 sm:px-6 py-4 flex items-center justify-between z-30 transition-colors shrink-0">
        <div className="flex items-center space-x-3 sm:space-x-6">
          {view !== 'GROUPS_LIST' && (
            <button 
              onClick={() => {
                if (view === 'RECEIPT_VIEW') handleBackFromReceipt();
                else setView(view === 'SETTLEMENTS_VIEW' ? 'GROUP_DETAIL' : 'GROUPS_LIST');
              }}
              className="group flex items-center space-x-2 text-xs font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              <ChevronLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <div className="flex items-center space-x-3">
            <div className="bg-blue-600 w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center text-white shadow-xl transform -rotate-6">
              <SplitSquareHorizontal size={20} className="sm:size-[22px]" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black leading-none tracking-tighter italic">SplitBill AI</h1>
              <p className="text-[8px] sm:text-[9px] text-blue-600 dark:text-blue-400 font-black uppercase tracking-[0.2em] mt-1 truncate max-w-[100px] sm:max-w-none">
                {view === 'GROUPS_LIST' ? 'Dashboard' : activeGroup?.name}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center space-x-2 sm:space-x-4">
          {view === 'RECEIPT_VIEW' && (
            <button onClick={() => setIsDesktopSummaryVisible(!isDesktopSummaryVisible)} className={`hidden md:flex items-center space-x-2 px-4 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all ${isDesktopSummaryVisible ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>
              <PanelRight size={16} />
              <span>Summary</span>
            </button>
          )}
          {view === 'GROUPS_LIST' && (
             <button onClick={() => setIsSettingsOpen(true)} className="w-10 h-10 rounded-full bg-gray-50 dark:bg-gray-900 flex items-center justify-center text-gray-400 cursor-pointer hover:bg-gray-100 transition-all"><Settings size={20} /></button>
          )}
        </div>
      </header>

      <main className="flex-1 overflow-hidden relative bg-gray-50/50 dark:bg-gray-950/50">
        {view === 'GROUPS_LIST' && <GroupsList groups={groups} onCreateGroup={handleCreateGroup} onSelectGroup={(id) => { setSelectedGroupId(id); setView('GROUP_DETAIL'); }} isModalOpen={isAddGroupModalOpen} setIsModalOpen={setIsAddGroupModalOpen} />}
        {view === 'GROUP_DETAIL' && activeGroup && (
          <GroupDetail 
            group={activeGroup} 
            onSelectReceipt={(id) => { setSelectedReceiptId(id); setView('RECEIPT_VIEW'); setMessages([]); }}
            onRenameReceipt={handleRenameReceipt}
            onUpdateMembers={handleUpdateMembers}
            onSendMessage={handleChatCommand}
            onViewSettlements={() => setView('SETTLEMENTS_VIEW')}
            isProcessing={isProcessing}
          />
        )}
        {view === 'SETTLEMENTS_VIEW' && activeGroup && (
          <div className="h-full overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto no-scrollbar pb-32">
            <div className="flex flex-col sm:flex-row items-center sm:justify-between mb-8 sm:mb-12 gap-4">
              <h2 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight italic flex items-center w-full sm:w-auto"><Wallet size={28} className="mr-3 sm:mr-4 text-blue-600 shrink-0"/>Settlements</h2>
              <div className="bg-blue-600 p-4 sm:p-6 rounded-[24px] sm:rounded-[32px] text-white shadow-2xl w-full sm:w-auto text-center sm:text-left">
                <p className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest opacity-70 mb-1">Total Group Spent</p>
                <p className="text-2xl sm:text-3xl font-black italic">{globalCurrency}{activeGroup.receipts.reduce((s: number, r: ReceiptData) => s + (r.subtotal + r.tax + r.tip), 0).toFixed(2)}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
              {activeGroup.members.map(member => {
                // Fixed: corrected 'number' type name used as a value. Fallback object values should be literals.
                const data = memberSummaries[member] || { share: 0, paid: 0 };
                const balance = data.share - data.paid;
                const isOwes = balance > 0;
                return (
                  <div key={member} className="bg-white dark:bg-gray-900 p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] border border-gray-100 dark:border-gray-800 shadow-xl group transition-all">
                    <div className="flex justify-between items-start mb-4 sm:mb-6">
                      <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center font-black text-[10px] sm:text-xs uppercase group-hover:bg-blue-600 group-hover:text-white transition-colors">{member.substring(0, 2)}</div>
                      <div className={`p-1.5 sm:p-2 rounded-xl ${isOwes ? 'bg-red-50 text-red-500' : 'bg-green-50 text-green-500'}`}>{isOwes ? <TrendingUp size={18} /> : <TrendingDown size={18} />}</div>
                    </div>
                    <p className="font-black text-xl sm:text-2xl mb-1 sm:mb-2 italic truncate">{member}</p>
                    <div className="space-y-3 sm:space-y-4">
                      <div className="flex justify-between items-center text-[8px] sm:text-xs font-bold uppercase tracking-widest text-gray-400"><span>Share</span><span className="text-gray-900 dark:text-gray-100">{globalCurrency}{data.share.toFixed(2)}</span></div>
                      <div className="flex justify-between items-center text-[8px] sm:text-xs font-bold uppercase tracking-widest text-gray-400"><span>Paid</span><span className="text-gray-900 dark:text-gray-100">{globalCurrency}{data.paid.toFixed(2)}</span></div>
                      <div className={`pt-3 sm:pt-4 border-t ${isOwes ? 'text-red-600' : 'text-green-600'} flex justify-between items-baseline`}>
                        <span className="text-[8px] sm:text-[10px] font-black uppercase tracking-widest">{isOwes ? 'Owes' : 'Owed'}</span>
                        <span className="text-2xl sm:text-3xl font-black italic">{globalCurrency}{Math.abs(balance).toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {view === 'RECEIPT_VIEW' && activeReceipt && activeGroup && (
          <div className="h-full flex flex-col md:flex-row overflow-hidden relative">
            <div className={`${isMobileReceiptOpen ? 'fixed inset-0 z-[50] pt-14 sm:pt-16' : 'hidden'} md:relative md:flex md:flex-1 md:pt-0 h-full overflow-hidden border-r border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-950`}>
              <div className="h-full relative w-full">
                <button onClick={() => setIsMobileReceiptOpen(false)} className="md:hidden absolute top-4 right-4 z-[60] bg-gray-900 dark:bg-gray-800 text-white p-2 rounded-full shadow-lg"><X size={20}/></button>
                <ReceiptPane data={activeReceipt} members={activeGroup.members} onUpdateItem={() => {}} onUpdatePayer={(p) => handleUpdatePayer(activeReceipt.id, p)} />
              </div>
            </div>
            <div className="flex-1 h-full flex flex-col overflow-hidden relative">
              <div className="md:hidden flex flex-col border-b border-gray-100 dark:border-gray-800">
                <div onClick={() => setIsMobileReceiptOpen(true)} className="flex items-center justify-between p-2.5 sm:p-3 bg-blue-50 dark:bg-blue-900/10 cursor-pointer transition-colors">
                  <div className="flex items-center space-x-2"><div className="p-1 sm:p-1.5 bg-blue-600 rounded text-white"><ReceiptIcon size={12}/></div><div><p className="text-[10px] sm:text-xs font-bold truncate max-w-[120px] sm:max-w-[150px]">{activeReceipt.name}</p></div></div>
                  <div className="flex items-center space-x-2"><span className="text-xs sm:text-sm font-black text-blue-700 dark:text-blue-400">{activeReceipt.currency}{(activeReceipt.subtotal + activeReceipt.tax + activeReceipt.tip).toFixed(2)}</span><Maximize2 size={12}/></div>
                </div>
              </div>
              <div className="flex-1 overflow-hidden relative">
                <ChatPane 
                  messages={messages} 
                  onSendMessage={handleChatCommand} 
                  isLoading={isProcessing} 
                  canUndo={!!activeReceipt.history?.length} 
                  onUndo={handleUndo} 
                  members={activeGroup.members}
                  receiptItems={activeReceipt.items}
                  onMessageClick={handleMessageClick}
                  inputOverride={chatInputOverride}
                  onClearInputOverride={() => setChatInputOverride('')}
                />
                
                {pendingInterpretation && (
                  <div className="absolute bottom-28 left-4 right-4 z-40 animate-in fade-in slide-in-from-bottom-4 transition-all">
                    <div className="bg-white dark:bg-gray-900 border border-blue-100 dark:border-blue-900/30 rounded-2xl shadow-2xl p-3 sm:p-4 flex items-center justify-between">
                      <div className="flex items-center space-x-3 pr-2">
                        <div className="bg-blue-50 dark:bg-blue-900/20 p-2 rounded-xl text-blue-600 shrink-0">
                          {pendingInterpretation.type === 'confirm_payer' ? <HelpCircle size={18} /> : <UserPlus size={18} />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] sm:text-xs font-bold dark:text-white truncate">
                            {pendingInterpretation.unknownPeople && pendingInterpretation.unknownPeople.length > 0 ? 'New Members Detected' : 'Confirmation Needed'}
                          </p>
                          <p className="text-[9px] sm:text-[10px] text-gray-500 truncate">
                            {pendingInterpretation.unknownPeople && pendingInterpretation.unknownPeople.length > 0 
                              ? `Add ${pendingInterpretation.unknownPeople.join(', ')}?`
                              : 'Waiting for your reply...'}
                          </p>
                        </div>
                      </div>
                      <div className="flex space-x-1.5 shrink-0">
                        <button onClick={() => setPendingInterpretation(null)} className="bg-gray-100 dark:bg-gray-800 text-gray-500 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-[9px] sm:text-[10px] font-black uppercase">Cancel</button>
                        {(pendingInterpretation.unknownPeople && pendingInterpretation.unknownPeople.length > 0) && (
                          <button onClick={() => handleConfirmAddAndApply(pendingInterpretation.unknownPeople!)} className="bg-blue-600 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-[9px] sm:text-[10px] font-black uppercase shadow-lg">Add All</button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className={`hidden md:block transition-all duration-300 border-l border-gray-100 dark:border-gray-800 overflow-hidden bg-white dark:bg-gray-950 ${isDesktopSummaryVisible ? 'w-[400px]' : 'w-0'}`}>
              <div className="w-[400px] h-full flex flex-col relative">
                <div className="p-6 border-b dark:border-gray-800 flex justify-between items-center bg-white/80 dark:bg-gray-950/80 backdrop-blur-sm sticky top-0 z-10"><h2 className="font-black text-lg uppercase tracking-tighter italic">Summary</h2><button onClick={() => setIsDesktopSummaryVisible(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-900 transition-all"><X size={20}/></button></div>
                <div className="flex-1 overflow-y-auto no-scrollbar"><SummaryPane data={activeReceipt} isPanel /></div>
              </div>
            </div>
          </div>
        )}
      </main>

      {view !== 'RECEIPT_VIEW' && (
        <div className="fixed bottom-6 right-6 z-[60] flex flex-col items-end space-y-3">
          {isFabMenuOpen && view === 'GROUP_DETAIL' && (
            <div className="flex flex-col items-end space-y-3 animate-in slide-in-from-bottom-4 fade-in duration-300 mb-2">
              <button onClick={handleManualBillStart} className="bg-white dark:bg-gray-800 backdrop-blur-3xl text-gray-700 dark:text-gray-200 px-6 py-3.5 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex items-center space-x-4 border border-white/20 dark:border-white/10 hover:bg-blue-600 hover:text-white group transition-all z-[70]">
                <span className="text-[10px] font-black uppercase tracking-[0.15em] relative z-10">Manual Bill</span>
                <MessageSquare size={18} className="text-blue-600 group-hover:text-white transition-colors relative z-10"/>
              </button>
              <label className="bg-white dark:bg-gray-800 backdrop-blur-3xl text-gray-700 dark:text-gray-200 px-6 py-3.5 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] flex items-center space-x-4 border border-white/20 dark:border-white/10 hover:bg-blue-600 hover:text-white group transition-all cursor-pointer z-[70]">
                <span className="text-[10px] font-black uppercase tracking-[0.15em] relative z-10">Upload Receipt</span>
                <ImageIcon size={18} className="text-blue-600 group-hover:text-white transition-colors relative z-10"/>
                <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} disabled={isAnalyzingReceipt}/>
              </label>
            </div>
          )}
          {view === 'GROUPS_LIST' && <button onClick={() => setIsAddGroupModalOpen(true)} className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all z-[80]"><Plus size={28}/></button>}
          {view === 'GROUP_DETAIL' && <button onClick={() => setIsFabMenuOpen(!isFabMenuOpen)} className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all group z-[80] ${isFabMenuOpen ? 'bg-gray-900 dark:bg-gray-700 text-white rotate-45' : 'bg-blue-600 text-white'}`}>{isAnalyzingReceipt ? <Loader2 className="animate-spin" size={28}/> : <Plus size={28}/></button>}
        </div>
      )}

      {isSettingsOpen && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4 sm:p-8"
          onClick={() => setIsSettingsOpen(false)}
        >
          <div 
            className="bg-[#0f1115] dark:bg-[#0a0c10] rounded-[32px] sm:rounded-[48px] w-full max-w-[500px] shadow-[0_0_100px_rgba(0,0,0,0.8)] overflow-hidden animate-in zoom-in-95 duration-300 border border-white/5"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-8 sm:p-10 border-b border-white/5 flex justify-between items-center bg-white/[0.02] relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-b from-blue-500/10 to-transparent pointer-events-none"></div>
              <div className="flex items-center space-x-5 relative z-10">
                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-[0_8px_24px_rgba(37,99,235,0.4)] relative">
                   <div className="absolute inset-0 bg-blue-400 blur-xl opacity-20"></div>
                  <Settings size={24} className="relative z-10" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-black italic uppercase tracking-tighter text-white">Settings</h3>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400/60">App Preferences</p>
                </div>
              </div>
              <button 
                onClick={() => setIsSettingsOpen(false)} 
                className="w-12 h-12 rounded-full flex items-center justify-center text-white/30 hover:text-white hover:bg-white/10 transition-all shadow-sm"
              >
                <X size={24}/>
              </button>
            </div>
            
            <div className="p-8 sm:p-12 space-y-12 h-[60vh] overflow-y-auto no-scrollbar">
              <section>
                <div className="flex items-center space-x-4 mb-6">
                  <div className="w-2.5 h-2.5 bg-blue-600 rounded-full shadow-[0_0_10px_rgba(37,99,235,0.8)]"></div>
                  <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-white/40">Currency</h4>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {CURRENCIES.map(c => (
                    <button 
                      key={c.symbol} 
                      onClick={() => handleUpdateCurrency(c.symbol)} 
                      className={`px-5 py-5 rounded-2xl border transition-all flex items-center justify-between group relative overflow-hidden ${
                        globalCurrency === c.symbol 
                          ? 'border-blue-600/50 bg-blue-600/10 text-blue-400' 
                          : 'border-white/5 bg-white/[0.02] text-white/40 hover:border-white/20 hover:text-white/60'
                      }`}
                    >
                      <div className="flex items-center space-x-3 z-10">
                        <span className="font-black text-xl leading-none">{c.symbol}</span>
                        <div className="h-6 w-[1px] bg-white/5 group-hover:bg-white/10"></div>
                        <span className="font-black text-[10px] uppercase tracking-tighter opacity-70 group-hover:opacity-100">{c.name}</span>
                      </div>
                      {globalCurrency === c.symbol && (
                         <div className="absolute right-0 top-0 bottom-0 w-1 bg-blue-600 shadow-[0_0_20px_rgba(37,99,235,0.6)]"></div>
                      )}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center space-x-4 mb-6">
                  <div className="w-2.5 h-2.5 bg-purple-600 rounded-full shadow-[0_0_10px_rgba(147,51,234,0.8)]"></div>
                  <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-white/40">AI Intelligence Engine</h4>
                </div>
                <div className="space-y-4">
                  {MODELS.map(m => (
                    <button 
                      key={m.id} 
                      onClick={() => setAiModel(m.id as any)} 
                      className={`w-full px-6 py-5 rounded-2xl border transition-all flex items-center group relative overflow-hidden ${
                        aiModel === m.id 
                          ? 'border-purple-600/50 bg-purple-600/10 text-purple-400 shadow-[0_0_30px_rgba(147,51,234,0.1)]' 
                          : 'border-white/5 bg-white/[0.02] text-white/40 hover:border-white/20 hover:text-white/60'
                      }`}
                    >
                      <div className="flex items-center space-x-5 z-10">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${aiModel === m.id ? 'bg-purple-600 text-white' : 'bg-white/5 text-white/20'}`}>
                          <m.icon size={24} />
                        </div>
                        <div className="text-left">
                          <p className="font-black text-sm uppercase tracking-widest leading-none mb-1">{m.name}</p>
                          <p className="text-[10px] font-bold opacity-60 tracking-tight">{m.desc}</p>
                        </div>
                      </div>
                      {aiModel === m.id && (
                         <div className="absolute right-0 top-0 bottom-0 w-1 bg-purple-600 shadow-[0_0_20px_rgba(147,51,234,0.6)]"></div>
                      )}
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center space-x-4 mb-6">
                  <div className="w-2.5 h-2.5 bg-blue-600 rounded-full shadow-[0_0_10px_rgba(37,99,235,0.8)]"></div>
                  <h4 className="text-[11px] font-black uppercase tracking-[0.25em] text-white/40">Visual Theme</h4>
                </div>
                <div className="bg-white/[0.03] p-2 rounded-[28px] flex gap-3 border border-white/5">
                  {THEMES.map(t => (
                    <button 
                      key={t.id} 
                      onClick={() => setTheme(t.id)} 
                      className={`flex-1 py-7 px-2 rounded-2xl flex flex-col items-center justify-center gap-3 transition-all relative ${
                        theme === t.id 
                          ? 'bg-white/10 text-white shadow-[0_10px_30px_rgba(0,0,0,0.5)] scale-100 border border-white/10' 
                          : 'text-white/20 hover:text-white/40'
                      }`}
                    >
                      <t.icon size={24}/>
                      <span className="text-[11px] font-black uppercase tracking-[0.2em]">{t.name}</span>
                      {theme === t.id && (
                         <div className="absolute -bottom-1 left-1/4 right-1/4 h-0.5 bg-blue-500 rounded-full shadow-[0_0_10px_rgba(59,130,246,0.8)]"></div>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            </div>
            
            <div className="px-10 py-8 bg-black/30 text-center border-t border-white/5 transition-colors relative">
               <div className="flex items-center justify-center space-x-3">
                 <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(34,197,94,0.6)]"></div>
                 <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/20 italic">Preferences Synchronized</p>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
