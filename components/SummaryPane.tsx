
import React, { useMemo } from 'react';
import { ReceiptData, PersonSummary } from '../types';
import { PieChart, Download, ArrowUpRight, ArrowDownLeft, CreditCard, Repeat } from 'lucide-react';

interface SummaryPaneProps {
  data: ReceiptData | null;
  isPanel?: boolean;
}

const SummaryPane: React.FC<SummaryPaneProps> = ({ data, isPanel }) => {
  const summaries = useMemo(() => {
    if (!data) return [];
    const peopleMap: Record<string, PersonSummary> = {};
    
    const allAssigned = new Set<string>(data.items.flatMap(i => i.assignedTo));
    allAssigned.add(data.paidBy);

    allAssigned.forEach(person => {
      peopleMap[person] = {
        name: person, 
        items: [], 
        subtotal: 0, 
        taxShare: 0, 
        tipShare: 0, 
        total: 0,
        paidAmount: person === data.paidBy ? (data.subtotal + data.tax + data.tip) : 0,
        balance: 0
      };
    });

    data.items.forEach(item => {
      if (item.assignedTo.length === 0) return;
      const splitPrice = item.price / item.assignedTo.length;
      item.assignedTo.forEach(person => {
        peopleMap[person].items.push({ name: item.name, sharePrice: splitPrice });
        peopleMap[person].subtotal += splitPrice;
      });
    });

    const totalCalculatedSubtotal = Object.values(peopleMap).reduce((sum, p) => sum + p.subtotal, 0);
    Object.values(peopleMap).forEach(person => {
      if (totalCalculatedSubtotal > 0) {
        const proportion = person.subtotal / totalCalculatedSubtotal;
        person.taxShare = data.tax * proportion;
        person.tipShare = data.tip * proportion;
      }
      person.total = person.subtotal + person.taxShare + person.tipShare;
      person.balance = person.total - person.paidAmount;
    });

    return Object.values(peopleMap);
  }, [data]);

  const settlements = useMemo(() => {
    if (summaries.length === 0) return [];
    let creditors = summaries.filter(s => s.balance < 0).map(s => ({ name: s.name, amount: Math.abs(s.balance) }));
    let debtors = summaries.filter(s => s.balance > 0).map(s => ({ name: s.name, amount: s.balance }));
    const transactions: Array<{ from: string, to: string, amount: number }> = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const amount = Math.min(debtors[i].amount, creditors[j].amount);
      if (amount > 0.01) transactions.push({ from: debtors[i].name, to: creditors[j].name, amount });
      debtors[i].amount -= amount;
      creditors[j].amount -= amount;
      if (debtors[i].amount <= 0.01) i++;
      if (creditors[j].amount <= 0.01) j++;
    }
    return transactions;
  }, [summaries]);

  if (!data || summaries.length === 0) {
    return (
      <div className="p-10 text-center">
        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-50 dark:bg-gray-900 rounded-full flex items-center justify-center mx-auto mb-6">
          <PieChart className="text-gray-200 dark:text-gray-800" size={32} />
        </div>
        <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-[0.2em]">Calculation Pending</p>
      </div>
    );
  }

  return (
    <div className={`bg-white dark:bg-gray-950 transition-colors ${isPanel ? 'p-4 sm:p-6 pb-24' : 'p-6 sm:p-8 border-t dark:border-gray-800 shadow-2xl'}`}>
      {!isPanel && (
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl sm:text-2xl font-black text-gray-800 dark:text-white flex items-center italic uppercase tracking-tighter">
            <PieChart className="mr-3 text-blue-600 dark:text-blue-400" size={24} />
            The Split
          </h2>
          <button onClick={() => window.print()} className="text-gray-400 hover:text-blue-600 p-2 rounded-full bg-gray-50 dark:bg-gray-900 transition-colors">
            <Download size={20} />
          </button>
        </div>
      )}

      <div className="mb-8 sm:mb-10 animate-in fade-in slide-in-from-top-4 duration-500">
        <div className="flex items-center space-x-2 mb-3 sm:mb-4">
          <Repeat size={12} className="text-blue-600" />
          <h4 className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Simplified Payments</h4>
        </div>
        <div className="bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 space-y-2.5 sm:space-y-3">
          {settlements.length === 0 ? (
            <p className="text-[9px] text-blue-600/60 dark:text-blue-400/60 font-black uppercase italic text-center py-2">All settled up!</p>
          ) : (
            settlements.map((tx, idx) => (
              <div key={idx} className="flex items-center justify-between text-[10px] sm:text-xs font-bold">
                <div className="flex items-center space-x-2 truncate pr-2">
                  <span className="text-gray-900 dark:text-white truncate">{tx.from}</span>
                  <ArrowUpRight size={10} className="text-red-500 shrink-0" />
                </div>
                <div className="flex-1 border-b border-dashed border-blue-200 dark:border-blue-800 mx-2 opacity-30"></div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-blue-600 dark:text-blue-400 font-black">{data.currency}{tx.amount.toFixed(2)}</span>
                  <span className="text-gray-500 text-[8px] sm:text-[10px] truncate max-w-[50px]">{tx.to}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className={isPanel ? "space-y-4 sm:space-y-6" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8"}>
        {summaries.map((person) => {
          const miscShare = person.taxShare + person.tipShare;
          return (
            <div key={person.name} className="bg-gray-50 dark:bg-gray-900 rounded-[24px] sm:rounded-[32px] p-5 sm:p-7 border border-gray-100 dark:border-gray-800 flex flex-col hover:border-blue-200 transition-all shadow-sm">
              <div className="flex justify-between items-center mb-4 sm:mb-6">
                <div className="min-w-0 pr-2">
                  <h3 className="text-lg sm:text-xl font-black text-gray-900 dark:text-white truncate italic">{person.name}</h3>
                  {person.name === data.paidBy && (
                    <span className="text-[8px] font-black uppercase tracking-widest bg-blue-600 text-white px-1.5 py-0.5 rounded-md mt-1 inline-block">Payer</span>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <span className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 italic">
                    {data.currency}{person.total.toFixed(2)}
                  </span>
                </div>
              </div>
              
              <div className="space-y-2.5 sm:space-y-3 flex-1 mb-6 sm:mb-8 no-scrollbar">
                {person.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-[10px] sm:text-[11px] text-gray-600 dark:text-gray-400">
                    <span className="truncate mr-4 font-bold uppercase tracking-widest">{item.name}</span>
                    <span className="font-black text-gray-900 dark:text-gray-200 shrink-0">{data.currency}{item.sharePrice.toFixed(2)}</span>
                  </div>
                ))}
                {miscShare > 0 && (
                  <div className="flex justify-between text-[10px] sm:text-[11px] text-blue-600/60 dark:text-blue-400/60 font-black pt-2 border-t border-blue-100 dark:border-blue-900/20 italic">
                    <span className="uppercase tracking-widest">Misc (Share)</span>
                    <span className="shrink-0">{data.currency}{miscShare.toFixed(2)}</span>
                  </div>
                )}
                {person.items.length === 0 && miscShare === 0 && (
                  <p className="text-[9px] text-gray-400 italic">No items assigned.</p>
                )}
              </div>

              <div className="pt-4 sm:pt-5 border-t border-dashed border-gray-200 dark:border-gray-700 space-y-2.5 sm:space-y-3">
                <div className="flex justify-between items-center">
                   <div className="flex items-center text-[8px] sm:text-[9px] font-black uppercase tracking-widest text-gray-400">
                     <CreditCard className="mr-1" size={10} /> Paid
                   </div>
                   <span className="text-[10px] sm:text-[11px] font-black text-gray-900 dark:text-gray-100">{data.currency}{person.paidAmount.toFixed(2)}</span>
                </div>
                <div className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl flex items-center justify-between ${person.balance > 0 ? 'bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400' : 'bg-green-50 dark:bg-green-900/10 text-green-600 dark:text-green-400'}`}>
                  <div className="flex items-center space-x-1.5 sm:space-x-2">
                    {person.balance > 0 ? <ArrowUpRight size={14}/> : <ArrowDownLeft size={14}/>}
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest">{person.balance > 0 ? 'Owes' : 'Is Owed'}</span>
                  </div>
                  <span className="text-base sm:text-lg font-black italic">{data.currency}{Math.abs(person.balance).toFixed(2)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SummaryPane;
