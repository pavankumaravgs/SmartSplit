
import React, { useState, useEffect } from 'react';
import { Group } from '../types';
import { Users, ChevronRight, Folder, Contact2, AlertCircle, Receipt as ReceiptIcon } from 'lucide-react';

interface GroupsListProps {
  groups: Group[];
  onCreateGroup: (name: string, members: string[]) => void;
  onSelectGroup: (id: string) => void;
  isModalOpen: boolean;
  setIsModalOpen: (open: boolean) => void;
}

const GroupsList: React.FC<GroupsListProps> = ({ groups, onCreateGroup, onSelectGroup, isModalOpen, setIsModalOpen }) => {
  const [name, setName] = useState('');
  const [members, setMembers] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isContactPickerSupported, setIsContactPickerSupported] = useState(false);

  useEffect(() => {
    setIsContactPickerSupported('contacts' in navigator && 'ContactsManager' in window);
  }, []);

  useEffect(() => {
    if (!isModalOpen) {
      setError(null);
      setName('');
      setMembers('');
    }
  }, [isModalOpen]);

  const handlePickContacts = async () => {
    try {
      const props = ['name'];
      const opts = { multiple: true };
      // @ts-ignore
      const contacts = await navigator.contacts.select(props, opts);
      
      if (contacts.length > 0) {
        const contactNames = contacts
          .map((c: any) => c.name?.[0] || '')
          .filter((n: string) => n.trim().length > 0);
        
        if (contactNames.length > 0) {
          const currentMembers = members.split(',').map(m => m.trim()).filter(Boolean);
          const updatedMembers = Array.from(new Set([...currentMembers, ...contactNames]));
          setMembers(updatedMembers.join(', '));
          setError(null);
        }
      }
    } catch (err) {
      console.error('Contact picker failed:', err);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const membersArray = members.split(',').map(m => m.trim()).filter(Boolean);
    
    if (!name.trim()) {
      setError("Group name is required.");
      return;
    }

    if (membersArray.length < 2) {
      setError("Please add at least 2 members to start a group.");
      return;
    }

    onCreateGroup(name, membersArray);
    setName('');
    setMembers('');
    setError(null);
  };

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto no-scrollbar pb-32 sm:pb-6">
      <div className="mb-8 sm:mb-10 text-center sm:text-left">
        <h2 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight italic">Your Crew</h2>
        <p className="text-sm sm:text-base text-gray-500 dark:text-gray-400 font-medium mt-1">Manage shared bills with ease</p>
      </div>

      {groups.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-gray-900 rounded-[40px] border-2 border-dashed border-gray-200 dark:border-gray-800 transition-colors">
          <div className="bg-gray-100 dark:bg-gray-800 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
            <Users size={40} className="text-gray-400 dark:text-gray-600" />
          </div>
          <h3 className="text-2xl font-black text-gray-800 dark:text-gray-200 mb-2">No Groups Yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-xs mx-auto">Create a group to start splitting receipts with friends instantly.</p>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="text-blue-600 dark:text-blue-400 font-black uppercase tracking-widest text-sm hover:underline"
          >
            Create your first group
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
          {groups.map(group => (
            <button 
              key={group.id}
              onClick={() => onSelectGroup(group.id)}
              className="bg-white dark:bg-gray-900 p-4 sm:p-8 rounded-2xl sm:rounded-[32px] border border-gray-100 dark:border-gray-800 shadow-sm hover:shadow-xl hover:border-blue-200 dark:hover:border-blue-900 transition-all text-left group overflow-hidden relative flex flex-row md:flex-col items-center md:items-start space-x-4 md:space-x-0"
            >
              {/* Desktop Icon */}
              <div className="hidden md:flex justify-between items-start w-full mb-6">
                <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 p-4 rounded-2xl group-hover:bg-blue-600 group-hover:text-white dark:group-hover:bg-blue-600 dark:group-hover:text-white transition-colors">
                  <Folder size={28} />
                </div>
                <ChevronRight className="text-gray-300 dark:text-gray-700 group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
              </div>

              {/* Mobile Icon */}
              <div className="md:hidden flex-shrink-0 w-12 h-12 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl flex items-center justify-center">
                <Folder size={20} />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-lg sm:text-2xl font-black text-gray-900 dark:text-gray-100 mb-0.5 sm:mb-2 truncate italic uppercase tracking-tighter">
                  {group.name}
                </h3>
                <div className="flex items-center space-x-3">
                  <p className="text-[8px] sm:text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest truncate">
                    {group.members.length} members
                  </p>
                  <span className="md:hidden h-1 w-1 rounded-full bg-gray-300 dark:bg-gray-700"></span>
                  <p className="md:hidden text-[8px] font-black text-blue-500 uppercase tracking-widest truncate">
                    {group.receipts.length} bills
                  </p>
                </div>
              </div>

              <div className="hidden md:flex -space-x-3 overflow-hidden mb-8">
                {group.members.slice(0, 4).map((m, i) => (
                  <div key={i} className="inline-block h-10 w-10 rounded-full ring-4 ring-white dark:ring-gray-900 bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black uppercase overflow-hidden">
                    {m.substring(0, 2)}
                  </div>
                ))}
                {group.members.length > 4 && (
                  <div className="inline-block h-10 w-10 rounded-full ring-4 ring-white dark:ring-gray-900 bg-gray-50 dark:bg-gray-800 flex items-center justify-center text-[10px] font-black text-gray-400">
                    +{group.members.length - 4}
                  </div>
                )}
              </div>

              <div className="hidden md:flex pt-6 border-t border-gray-50 dark:border-gray-800 w-full justify-between items-center">
                <span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-[0.2em]">Receipts Vault</span>
                <span className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 px-3 py-1 rounded-full text-xs font-black">
                  {group.receipts.length}
                </span>
              </div>

              {/* Mobile Arrow */}
              <div className="md:hidden flex-shrink-0">
                <ChevronRight className="text-gray-300 dark:text-gray-700" size={20} />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* New Group Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[32px] p-8 w-full max-w-md shadow-2xl animate-in zoom-in-95 duration-200">
            <h2 className="text-3xl font-black mb-8 dark:text-white italic">New Crew</h2>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-2">Group Name</label>
                <input 
                  autoFocus
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-5 py-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all dark:text-white"
                  placeholder="e.g. Ski Trip 2025"
                  value={name}
                  onChange={e => { setName(e.target.value); if(error) setError(null); }}
                  required
                />
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-500">Members (comma separated)</label>
                  {isContactPickerSupported && (
                    <button
                      type="button"
                      onClick={handlePickContacts}
                      className="flex items-center space-x-1 text-[10px] font-black uppercase text-blue-600 dark:text-blue-400 hover:opacity-80 transition-colors"
                    >
                      <Contact2 size={12} />
                      <span>Contacts</span>
                    </button>
                  )}
                </div>
                <textarea 
                  className="w-full bg-gray-50 dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl px-5 py-4 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none min-h-[120px] transition-all dark:text-white"
                  placeholder="Dhruv, Sarah, Ben, Sue"
                  value={members}
                  onChange={e => { setMembers(e.target.value); if(error) setError(null); }}
                  required
                />
              </div>

              {error && (
                <div className="flex items-center space-x-2 text-red-500 bg-red-50 dark:bg-red-900/10 p-4 rounded-2xl animate-in fade-in slide-in-from-top-1">
                  <AlertCircle size={16} className="shrink-0" />
                  <p className="text-[10px] font-black uppercase tracking-widest">{error}</p>
                </div>
              )}

              <div className="flex space-x-3 pt-4">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-4 rounded-2xl border border-gray-100 dark:border-gray-800 font-black text-[10px] uppercase tracking-widest text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-6 py-4 rounded-2xl bg-blue-600 text-white font-black text-[10px] uppercase tracking-widest hover:bg-blue-700 shadow-xl shadow-blue-100 dark:shadow-blue-900/20 active:scale-95 transition-all"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupsList;
