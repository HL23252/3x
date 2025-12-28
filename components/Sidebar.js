'use client';

import { useThreads } from '@/app/(protected)/layout';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function Sidebar({ isOpen, onToggle }) {
  const router = useRouter();
  const { threads, currentThreadId, isLoading, createThread, deleteThread } = useThreads();
  const [hoveredThread, setHoveredThread] = useState(null);

  const handleNewChat = () => {
    router.push('/chat');
  };

  const formatDate = (date) => {
    const d = new Date(date);
    const now = new Date();
    const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Group threads by date
  const groupedThreads = threads.reduce((groups, thread) => {
    const date = formatDate(thread.updatedAt);
    if (!groups[date]) groups[date] = [];
    groups[date].push(thread);
    return groups;
  }, {});

  return (
    <>
      {/* Sidebar */}
      <aside 
        className={`fixed top-0 left-0 h-full w-64 bg-white border-r border-slate-200 flex flex-col z-50 transition-transform duration-300 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header */}
        <div className="p-3 border-b border-slate-200">
          <div className="flex items-center justify-between mb-3">
            <span className="text-lg font-bold text-slate-800">3x</span>
            <button
              onClick={onToggle}
              className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          </div>
          
          {/* New Chat Button */}
          <button
            onClick={handleNewChat}
            className="w-full flex items-center gap-2 px-3 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-white font-medium transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Chat
          </button>
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto py-2">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <svg className="animate-spin w-5 h-5 text-slate-400" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : threads.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm text-slate-400">No conversations yet</p>
            </div>
          ) : (
            Object.entries(groupedThreads).map(([date, dateThreads]) => (
              <div key={date} className="mb-2">
                <div className="px-3 py-1.5">
                  <span className="text-xs font-medium text-slate-400">{date}</span>
                </div>
                {dateThreads.map((thread) => (
                  <div
                    key={thread.id}
                    onMouseEnter={() => setHoveredThread(thread.id)}
                    onMouseLeave={() => setHoveredThread(null)}
                    className="relative px-2"
                  >
                    <a
                      href={`/thread/${thread.id}`}
                      className={`block px-3 py-2 rounded-lg text-sm truncate transition-colors ${
                        currentThreadId === thread.id
                          ? 'bg-slate-100 text-slate-900 font-medium'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {thread.title}
                    </a>
                    
                    {/* Delete button */}
                    {hoveredThread === thread.id && (
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (confirm('Delete this conversation?')) {
                            deleteThread(thread.id);
                          }
                        }}
                        className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-200 rounded transition-colors"
                      >
                        <svg className="w-4 h-4 text-slate-400 hover:text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200">
          <div className="text-xs text-slate-400 text-center">
            Local Mode
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}
    </>
  );
}
