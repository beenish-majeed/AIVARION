import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  GraduationCap,
  FileText,
  CalendarCheck,
  Settings,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Shield,
  Wifi,
  WifiOff,
  Cpu,
  ArrowLeft,
  Lock,
  Sun,
  Moon,
  Menu,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import logoImg from '../../assets/aivarion-logo.png';
import iconImg from '../../assets/aivarion-icon.png';
import {
  Conversation,
  AIMode,
  DeviceModelStatus,
} from '../../types';
import {
  getConversations,
  createConversation,
  updateConversationTitle,
  deleteConversation,
  ensureDefaultConversation,
} from '../../db';
import { getOnDeviceStatus } from '../../services/aiService';
import { ChatView } from './ChatView';
import { LearnView } from './LearnView';
import { NotesView } from './NotesView';
import { SettingsView } from './SettingsView';
import { PlanView } from './PlanView';

interface AppShellProps {
  onNavigateHome: () => void;
  initialTab?: 'chat' | 'learn' | 'notes' | 'plan' | 'settings';
}

export const AppShell: React.FC<AppShellProps> = ({
  onNavigateHome,
  initialTab = 'chat',
}) => {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'chat' | 'learn' | 'notes' | 'plan' | 'settings'>(initialTab);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [editingConvId, setEditingConvId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [currentMode, setCurrentMode] = useState<AIMode>('private_local');
  const [deviceStatus, setDeviceStatus] = useState<string>('CHECKING');
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Close mobile sidebar drawer on Escape
  useEffect(() => {
    if (!isSidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSidebarOpen]);

  // Monitor network online/offline events
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check of on-device model status from single reader
    getOnDeviceStatus().then((info) => {
      setDeviceStatus(info.statusLabel);
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Initialize and load conversations
  useEffect(() => {
    let isMounted = true;
    async function initConversations() {
      const defaultConv = await ensureDefaultConversation();
      const allConvs = await getConversations();
      if (isMounted) {
        setConversations(allConvs);
        setActiveConversation(defaultConv);
      }
    }
    initConversations();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreateNewConversation = async () => {
    const newConv = await createConversation(`Conversation ${conversations.length + 1}`);
    const updated = await getConversations();
    setConversations(updated);
    setActiveConversation(newConv);
    setActiveTab('chat');
    setIsSidebarOpen(false);
  };

  const handleStartRename = (conv: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConvId(conv.id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      await updateConversationTitle(id, editTitle.trim());
      const updated = await getConversations();
      setConversations(updated);
      if (activeConversation?.id === id) {
        setActiveConversation({ ...activeConversation, title: editTitle.trim() });
      }
    }
    setEditingConvId(null);
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteConversation(id);
    const remaining = await getConversations();
    setConversations(remaining);
    if (activeConversation?.id === id) {
      if (remaining.length > 0) {
        setActiveConversation(remaining[0]);
      } else {
        const fresh = await createConversation('New Conversation');
        setConversations([fresh]);
        setActiveConversation(fresh);
      }
    }
  };

  return (
    <div className="app-shell-viewport flex bg-white dark:bg-[#0B0B0B] text-zinc-900 dark:text-white overflow-hidden transition-colors duration-300 relative">
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          aria-hidden="true"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Responsive Left Sidebar (Drawer below md, static w-64 on md+) */}
      <aside
        id="workspace-sidebar-drawer"
        aria-label="Workspace Navigation"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-zinc-50 dark:bg-[#141416] border-r border-zinc-200 dark:border-zinc-800 flex flex-col justify-between shrink-0 transition-transform duration-200 md:static md:translate-x-0 ${
          isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Brand header */}
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-2.5 text-left group focus:outline-none"
              title="Return to Landing Page"
            >
              <img src={iconImg} alt="AIVARION" className="h-7 w-auto object-contain" />
              <span className="font-bold text-sm tracking-wider text-zinc-900 dark:text-white font-display">AIVARION</span>
            </button>
            <div className="flex items-center gap-1">
              <button
                onClick={onNavigateHome}
                className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                title="Back to Landing Page"
                aria-label="Back to Landing Page"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsSidebarOpen(false)}
                className="md:hidden p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                aria-label="Close workspace menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* New Conversation Action */}
          <div className="p-3">
            <button
              onClick={handleCreateNewConversation}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#FF2DA8] hover:bg-[#E02094] transition-all duration-200 shadow-md shadow-[#FF2DA8]/20 focus:outline-none focus:ring-2 focus:ring-[#FF2DA8]"
            >
              <Plus className="w-4 h-4" />
              <span>New Conversation</span>
            </button>
          </div>

          {/* Primary Workspace Navigation Tabs */}
          <nav className="px-3 pb-3 border-b border-zinc-200 dark:border-zinc-800/80 space-y-1">
            <button
              onClick={() => {
                setActiveTab('chat');
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <MessageSquare className="w-4 h-4 text-[#FF2DA8]" />
              <span>Chat Assistant</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('learn');
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'learn'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-[#D4FF3F]" />
              <span>Quiz</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('notes');
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'notes'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <FileText className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
              <span>Personal Notes</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('plan');
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'plan'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <CalendarCheck className="w-4 h-4 text-[#FF2DA8]" />
              <span>7-Day Cloud Plan</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('settings');
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeTab === 'settings'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
              }`}
            >
              <Settings className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
              <span>Settings</span>
            </button>
          </nav>

          {/* Conversation History List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            <div className="px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold">
              Recent Chats
            </div>
            {conversations.map((conv) => {
              const isActive = activeConversation?.id === conv.id;
              const isEditing = editingConvId === conv.id;

              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    setActiveConversation(conv);
                    setActiveTab('chat');
                    setIsSidebarOpen(false);
                  }}
                  className={`group flex items-center justify-between px-3 py-2 rounded-xl text-xs cursor-pointer transition-all ${
                    isActive && activeTab === 'chat'
                      ? 'bg-white dark:bg-zinc-800/90 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate flex-1">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" />
                    {isEditing ? (
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveRename(conv.id, e as unknown as React.MouseEvent);
                          }
                          if (e.key === 'Escape') {
                            setEditingConvId(null);
                          }
                        }}
                        className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-[#FF2DA8] rounded px-1.5 py-0.5 text-xs w-full focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span className="truncate">{conv.title}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-1">
                    {isEditing ? (
                      <>
                        <button
                          onClick={(e) => handleSaveRename(conv.id, e)}
                          className="p-1 hover:text-emerald-700 dark:hover:text-[#D4FF3F]"
                          title="Save"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingConvId(null);
                          }}
                          className="p-1 hover:text-zinc-600 dark:hover:text-zinc-300"
                          title="Cancel"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={(e) => handleStartRename(conv, e)}
                          className="p-1 hover:text-zinc-900 dark:hover:text-white text-zinc-400"
                          title="Rename"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          className="p-1 hover:text-red-500 text-zinc-400"
                          title="Delete"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar Status Footer */}
        <div className="p-3.5 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5 bg-zinc-100/90 dark:bg-[#0F0F10] transition-colors">
          <div className="flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#FF2DA8]" />
              <span className="capitalize">{currentMode.replace('_', ' ')}</span>
            </span>
            <span className="w-2 h-2 rounded-full bg-[#D4FF3F] glow-chartreuse-sm" />
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-zinc-400" />
              <span>On-Device AI</span>
            </span>
            <span className="text-zinc-700 dark:text-zinc-300 uppercase text-[11px] font-mono">{deviceStatus}</span>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-500 pt-1 border-t border-zinc-200 dark:border-zinc-800/60">
            <span className="flex items-center gap-1.5">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-700 dark:text-[#D4FF3F]" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-500" />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>
            <span className="text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">Dexie IndexedDB</span>
          </div>
        </div>
      </aside>

      {/* Main Workspace Active View Panel */}
      <main className="flex-1 min-w-0 flex flex-col bg-zinc-50 dark:bg-[#0B0B0B] overflow-hidden transition-colors duration-300">
        {/* Workspace Top Header */}
        <header className="min-h-16 border-b border-zinc-200 dark:border-zinc-800/80 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 bg-white/90 dark:bg-[#141416]/60 backdrop-blur-sm transition-colors">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Drawer Toggle Button (< md) */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              aria-expanded={isSidebarOpen}
              aria-controls="workspace-sidebar-drawer"
              aria-label={isSidebarOpen ? 'Close workspace menu' : 'Open workspace menu'}
              className="md:hidden p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h2 className="text-sm sm:text-base font-semibold capitalize text-zinc-900 dark:text-white truncate">
              {activeTab === 'chat' && (activeConversation?.title || 'Private Local Chat')}
              {activeTab === 'learn' && 'Quiz'}
              {activeTab === 'notes' && 'Offline Personal Notes'}
              {activeTab === 'plan' && 'Guarded 7-Day Cloud Plan'}
              {activeTab === 'settings' && 'Workspace & Privacy Settings'}
            </h2>
            <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 shrink-0">
              {currentMode === 'private_local' && 'On device'}
              {currentMode === 'hybrid_auto' && 'Hybrid'}
              {currentMode === 'cloud' && 'Cloud'}
            </span>
          </div>

          {/* AI Mode Selector Buttons & Theme Switcher in Header */}
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3 max-w-full">
            <div className="flex items-center bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full p-1 text-[11px] sm:text-xs">
              <button
                onClick={() => setCurrentMode('private_local')}
                className={`px-2 sm:px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  currentMode === 'private_local'
                    ? 'bg-[#FF2DA8] text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Private Local
              </button>
              <button
                onClick={() => setCurrentMode('hybrid_auto')}
                className={`px-2 sm:px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  currentMode === 'hybrid_auto'
                    ? 'bg-[#FF2DA8] text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Hybrid Auto
              </button>
              <button
                onClick={() => setCurrentMode('cloud')}
                className={`px-2 sm:px-3 py-1 rounded-full font-medium transition-all whitespace-nowrap ${
                  currentMode === 'cloud'
                    ? 'bg-[#FF2DA8] text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                Cloud
              </button>
            </div>

            {/* Dark & Light Mode Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all shrink-0"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle dark and light mode"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#D4FF3F]" />
              ) : (
                <Moon className="w-4 h-4 text-[#FF2DA8]" />
              )}
            </button>
          </div>
        </header>

        {/* View Switcher Container */}
        <div className="flex-1 overflow-hidden">
          {activeTab === 'chat' && activeConversation && (
            <ChatView
              conversation={activeConversation}
              currentMode={currentMode}
              onSwitchMode={setCurrentMode}
              onDeviceStatusChange={setDeviceStatus}
              onRequireCloudApproval={() => {
                setActiveTab('plan');
              }}
            />
          )}

          {activeTab === 'learn' && <LearnView />}

          {activeTab === 'notes' && <NotesView />}

          {activeTab === 'settings' && (
            <SettingsView
              currentMode={currentMode}
              onChangeMode={setCurrentMode}
            />
          )}

          {activeTab === 'plan' && <PlanView />}
        </div>
      </main>
    </div>
  );
};

export default AppShell;
