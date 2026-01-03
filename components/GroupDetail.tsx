
import React, { useState } from 'react';
import { Group, ReceiptData } from '../types';
import { 
  Receipt, 
  FileText, 
  Calendar, 
  ChevronRight, 
  User, 
  Settings2, 
  Edit3, 
  Trash2, 
  Plus, 
  X,
  CreditCard
} from 'lucide-react';

interface GroupDetailProps {
  group: Group;
  onSelectReceipt: (id: string) => void;
  onRenameReceipt: (id: string, name: string) => void;
  onUpdateMembers: (members: string[]) => void;
  onSendMessage: (text: string) => void;
  onViewSettlements: () => void;
  isProcessing: boolean;
}

const GroupDetail: React.FC<GroupDetailProps> = ({ 
  group, 
  onSelectReceipt, 
  onRenameReceipt, 
  onUpdateMembers,
  onViewSettlements
}) => {
  const currency = group.preferredCurrency || '₹';
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [editingReceiptId, setEditingReceiptId] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');

  const totalSpent = group.receipts.reduce((sum, r) => sum + r.subtotal + r.tax + r.tip, 0);

  const handleAddMember = () => {
    if (newMemberName.trim() && !group.members.includes(newMemberName.trim())) {
      onUpdateMembers([...group.members, newMemberName.trim()]);
      setNewMemberName('');
    }
  };

  const handleRemoveMember = (name: string) => {
    if (confirm(`Remove ${name} from this group?`)) {
      onUpdateMembers(group.members.filter(m => m !== name));
    }
  };

  const handleStartRename = (r: ReceiptData) => {
    setEditingReceiptId(r.id);
    setEditNameValue(r.name);
  };

  const handleSaveRename = () => {
    if (editingReceiptId && editNameValue.trim()) {
      onRenameReceipt(editingReceiptId, editNameValue.trim());
      setEditingReceiptId(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-6 max-w-5xl mx-auto no-scrollbar pb-32">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <h2 className="text-4xl font-black text-gray-900 dark:text-white tracking-tight italic">{group.name}</h2>
          <div className="flex items-center space-x-4 mt-3">
            <span className="flex items-center text-xs text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest"><User size={14} className="mr-1.5 text-blue-500" /> {group.members.length} Members</span>
            <span className="flex items-center text-xs text-gray-500 dark:text-gray-400 font-black uppercase tracking-widest"><FileText size={14} className="mr-1.5 text-blue-500" /> {group.receipts.length} Receipts</span>
          </div>
        </div>
        <button 
          onClick={onViewSettlements}
          className="group bg-blue-600 p-6 rounded-[32px] text-white shadow-2xl shadow-blue-200 dark:shadow-blue-900/30 text-left transition-all hover:scale-105 active:scale-95"
        >
          <div className="flex items-center justify-between mb-1"><p className="text-[10px] font-black uppercase tracking-widest opacity-70">Expenditure Breakdown</p><ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" /></div>
          <p className="text-3xl font-black italic">{currency}{totalSpent.toFixed(2)}</p>
          <p className="text-[9px] font-bold uppercase tracking-widest mt-2 bg-blue-700/50 px-2 py-1 rounded-lg inline-block">View Settlements Dashboard</p>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="md:col-span-2 space-y-12">
          <section className="space-y-6">
            <h3 className="text-lg font-black text-gray-800 dark:text-gray-200 uppercase tracking-widest flex items-center italic"><Receipt size={20} className="mr-2 text-blue-500" /> Receipt Vault</h3>
            {group.receipts.length === 0 ? (
              <div className="bg-white dark:bg-gray-900 p-16 rounded-[40px] border border-gray-100 dark:border-gray-800 text-center transition-colors"><p className="text-gray-400 italic">No receipts added. Click the + button to start.</p></div>
            ) : (
              <div className="space-y-4">
                {group.receipts.map(receipt => (
                  <div key={receipt.id} className="w-full bg-white dark:bg-gray-900 p-6 rounded-[32px] border border-gray-100 dark:border-gray-800 hover:border-blue-200 transition-all flex items-center justify-between group">
                    <div className="flex items-center space-x-5 flex-1 min-w-0">
                      <div className="bg-gray-50 dark:bg-gray-800 text-gray-400 p-4 rounded-2xl group-hover:bg-blue-50 transition-colors"><FileText size={24} /></div>
                      <div className="text-left flex-1 min-w-0 pr-4">
                        {editingReceiptId === receipt.id ? (
                          <input autoFocus className="bg-gray-100 dark:bg-gray-800 rounded px-2 py-1 text-sm font-bold w-full" value={editNameValue} onChange={e => setEditNameValue(e.target.value)} onBlur={handleSaveRename} onKeyDown={e => e.key === 'Enter' && handleSaveRename()} />
                        ) : (
                          <div className="flex items-center space-x-2">
                            <button onClick={() => onSelectReceipt(receipt.id)} className="font-black text-xl truncate group-hover:text-blue-600 transition-colors">{receipt.name}</button>
                            <button onClick={() => handleStartRename(receipt)} className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-blue-600"><Edit3 size={14}/></button>
                          </div>
                        )}
                        <div className="flex items-center space-x-3 mt-1"><p className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center"><Calendar size={12} className="mr-1" />{new Date(receipt.date).toLocaleDateString()}</p><div className="flex items-center text-[10px] font-black text-blue-500 uppercase tracking-widest"><CreditCard size={12} className="mr-1"/>{receipt.paidBy}</div></div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-6"><span className="font-black text-xl whitespace-nowrap">{currency}{(receipt.subtotal + receipt.tax + receipt.tip).toFixed(2)}</span><ChevronRight onClick={() => onSelectReceipt(receipt.id)} size={20} className="text-gray-300 group-hover:translate-x-1 transition-all cursor-pointer" /></div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <div className="flex justify-between items-center"><h3 className="text-lg font-black text-gray-800 dark:text-gray-200 uppercase tracking-widest italic">Members</h3><button onClick={() => setIsManageMembersOpen(true)} className="text-[10px] font-black uppercase text-blue-600 flex items-center"><Settings2 size={14} className="mr-1" /> Manage</button></div>
          <div className="bg-white dark:bg-gray-900 rounded-[32px] border border-gray-100 dark:border-gray-800 overflow-hidden">
            {group.members.map((member, i) => (
              <div key={i} className={`p-5 flex items-center space-x-4 ${i !== 0 ? 'border-t border-gray-50 dark:border-gray-800' : ''}`}><div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-xs font-black text-blue-600 uppercase tracking-tighter">{member.substring(0, 2)}</div><span className="font-bold">{member}</span></div>
            ))}
          </div>
        </div>
      </div>

      {isManageMembersOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-950 w-full max-w-md rounded-[32px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b dark:border-gray-800 flex justify-between items-center"><h3 className="text-xl font-black italic uppercase tracking-tighter">Manage Members</h3><button onClick={() => setIsManageMembersOpen(false)} className="text-gray-400"><X size={24}/></button></div>
            <div className="p-8 space-y-6">
              <div className="flex space-x-2"><input className="flex-1 bg-gray-50 dark:bg-gray-800 border rounded-xl px-4 py-3 text-sm font-bold outline-none" placeholder="Name..." value={newMemberName} onChange={e => setNewMemberName(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAddMember()} /><button onClick={handleAddMember} className="bg-blue-600 text-white px-4 rounded-xl"><Plus size={20}/></button></div>
              <div className="max-h-[300px] overflow-y-auto space-y-2 no-scrollbar">{group.members.map(m => <div key={m} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-xl"><span className="font-bold text-sm">{m}</span><button onClick={() => handleRemoveMember(m)} className="text-red-400"><Trash2 size={16}/></button></div>)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupDetail;
