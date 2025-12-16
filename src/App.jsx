// cspell:disable
import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  serverTimestamp,
  query,
  limit,
  orderBy
} from 'firebase/firestore';
import { 
  Plus, Trash2, ArrowRight, ArrowLeft, User, Zap, CheckCircle2, 
  CircleDashed, Layout, Sparkles, Edit3, Save, X, Clock, 
  AlertCircle, WifiOff, LogOut, MessageSquare, Moon, Sun, Lock
} from 'lucide-react';

// --- 1. Firebase Configuration ---
// REPLACE THIS WITH YOUR CONFIG FROM FIREBASE CONSOLE
const firebaseConfig = {
  apiKey: "AIzaSyDbpca6t8xi4N1iefO8ux-zJSbhkNUMId8",
  authDomain: "mycollabboard.firebaseapp.com",
  projectId: "mycollabboard",
  storageBucket: "mycollabboard.firebasestorage.app",
  messagingSenderId: "302365710154",
  appId: "1:302365710154:web:1326b014078ce425be93b3",
  measurementId: "G-HMS5DJNLLM"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

const TASKS_COLLECTION = 'pro_tasks_v4'; 
const LOGS_COLLECTION = 'pro_logs_v4';

// --- 2. Utility Functions ---

const timeAgo = (timestamp) => {
  if (!timestamp) return 'Just now';
  const dateObj = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const seconds = Math.floor((new Date() - dateObj) / 1000);
  
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

// --- 3. UI Components ---

const ActivityLog = ({ logs, darkMode }) => (
  <div className={`fixed bottom-4 left-4 z-50 w-80 max-h-60 overflow-y-auto rounded-xl border shadow-2xl p-4 transition-colors duration-300 ${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}>
    <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-100/10">
      <MessageSquare size={16} className={darkMode ? 'text-indigo-400' : 'text-indigo-600'} />
      <h3 className={`text-xs font-bold uppercase tracking-wider ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>Live Activity</h3>
    </div>
    <div className="space-y-3">
      {logs.map(log => (
        <div key={log.id} className="flex gap-2 animate-in fade-in slide-in-from-left-2 text-xs">
          <div className="mt-0.5">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
          </div>
          <div>
            <span className={`font-semibold ${darkMode ? 'text-slate-200' : 'text-slate-800'}`}>{log.user}</span>
            <span className={`mx-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>{log.action}</span>
            <span className={`italic ${darkMode ? 'text-indigo-300' : 'text-indigo-600'}`}>"{log.task?.slice(0, 20)}..."</span>
            <div className={`text-[10px] mt-0.5 ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{timeAgo(log.createdAt)}</div>
          </div>
        </div>
      ))}
      {logs.length === 0 && <div className="text-xs text-slate-400 italic">No recent activity</div>}
    </div>
  </div>
);

const Card = ({ task, onMove, onDelete, onUpdate, currentUserId, darkMode }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(task.content);
  // Access Control: Anyone can edit/move, ONLY owner can delete
  const isOwner = task.userId === currentUserId;

  const handleSave = () => {
    if (editContent.trim() !== task.content) {
      onUpdate(task.id, { content: editContent });
    }
    setIsEditing(false);
  };

  const priorityColors = {
    high: darkMode ? 'bg-rose-900/30 text-rose-300 border-rose-800' : 'bg-rose-50 text-rose-700 border-rose-200',
    medium: darkMode ? 'bg-amber-900/30 text-amber-300 border-amber-800' : 'bg-amber-50 text-amber-700 border-amber-200',
    low: darkMode ? 'bg-blue-900/30 text-blue-300 border-blue-800' : 'bg-blue-50 text-blue-700 border-blue-200',
  };

  return (
    <div className={`group relative p-4 rounded-xl shadow-sm border mb-3 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 
      ${darkMode ? 'bg-slate-800 border-slate-700 hover:border-indigo-500' : 'bg-white border-slate-200 hover:border-indigo-300'}`}>
      
      {isEditing ? (
        <div className="animate-in fade-in zoom-in-95">
          <textarea 
            className={`w-full text-sm rounded-lg p-2 min-h-[80px] focus:ring-2 focus:outline-none ${darkMode ? 'bg-slate-900 text-white border-slate-700 focus:ring-indigo-500' : 'bg-white text-slate-800 border-indigo-200 focus:ring-indigo-200'}`}
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2 mt-2 justify-end">
             <button onClick={() => setIsEditing(false)} className="p-1.5 rounded-md hover:bg-slate-100 text-slate-400"><X size={14}/></button>
             <button onClick={handleSave} className="p-1.5 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"><Save size={14}/></button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex justify-between items-start mb-3">
            <h4 className={`font-medium text-sm leading-relaxed break-words w-full pr-2 cursor-pointer ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}
                onDoubleClick={() => setIsEditing(true)}>
              {task.content}
            </h4>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
               <button onClick={() => setIsEditing(true)} className={`p-1 rounded transition-colors ${darkMode ? 'text-slate-500 hover:text-indigo-400' : 'text-slate-300 hover:text-indigo-600'}`}>
                <Edit3 size={14} />
              </button>
              {isOwner ? (
                <button onClick={() => onDelete(task.id)} className={`p-1 rounded transition-colors ${darkMode ? 'text-slate-500 hover:text-rose-400' : 'text-slate-300 hover:text-rose-600'}`}>
                  <Trash2 size={14} />
                </button>
              ) : (
                <div title="Only owner can delete" className="p-1 text-slate-300 cursor-not-allowed"><Lock size={12} /></div>
              )}
            </div>
          </div>

          <div className={`flex items-center justify-between pt-3 border-t ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${darkMode ? 'bg-indigo-900 text-indigo-200' : 'bg-indigo-100 text-indigo-700'}`}>
                  {task.authorName ? task.authorName[0].toUpperCase() : 'U'}
                </div>
                <span className={`text-[10px] font-medium truncate max-w-[80px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {task.authorName || 'User'}
                </span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${priorityColors[task.priority] || priorityColors.low}`}>
                {task.priority || 'low'}
              </span>
            </div>

            <div className={`flex items-center gap-1 text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>
              <Clock size={10} />
              <span>{timeAgo(task.createdAt)}</span>
            </div>
          </div>
        </>
      )}
      
      {/* Quick Move Actions on Hover */}
      {!isEditing && (
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0 z-10">
          <div className={`flex gap-1 p-1 rounded-full shadow-lg border ${darkMode ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-100'}`}>
            {task.status !== 'todo' && (
              <button onClick={() => onMove(task, -1)} className={`p-1.5 rounded-full ${darkMode ? 'hover:bg-slate-600 text-slate-300' : 'hover:bg-slate-100 text-slate-500'}`}>
                <ArrowLeft size={14} />
              </button>
            )}
            {task.status !== 'done' && (
              <button onClick={() => onMove(task, 1)} className={`p-1.5 rounded-full ${darkMode ? 'hover:bg-slate-600 text-slate-300' : 'hover:bg-slate-100 text-slate-500'}`}>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Column = ({ title, status, tasks, onMove, onDelete, onUpdate, currentUserId, onAdd, icon, darkMode }) => {
  const Icon = icon;
  const [isAdding, setIsAdding] = useState(false);
  const [newTaskContent, setNewTaskContent] = useState('');
  const [newPriority, setNewPriority] = useState('low');

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newTaskContent.trim()) return;
    await onAdd(newTaskContent, status, newPriority);
    setNewTaskContent('');
    setIsAdding(false);
  };

  const colStyles = {
    todo: darkMode ? 'bg-slate-900/50 border-slate-800' : 'bg-slate-50/80 border-slate-200/60',
    doing: darkMode ? 'bg-indigo-950/20 border-indigo-900/30' : 'bg-indigo-50/50 border-indigo-100/60',
    done: darkMode ? 'bg-emerald-950/20 border-emerald-900/30' : 'bg-emerald-50/50 border-emerald-100/60'
  };

  return (
    <div className={`flex flex-col h-full min-w-[320px] w-full md:w-1/3 rounded-2xl border backdrop-blur-sm transition-colors duration-500 ${colStyles[status === 'todo' ? 'todo' : status === 'doing' ? 'doing' : 'done']}`}>
      {/* Header */}
      <div className={`p-4 flex items-center justify-between sticky top-0 z-10 rounded-t-2xl border-b ${darkMode ? 'border-white/5 bg-slate-900/50' : 'border-slate-100 bg-white/50'}`}>
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-xl ${darkMode ? 'bg-white/10 text-white' : 'bg-white shadow-sm text-slate-600'}`}>
            <Icon size={18} />
          </div>
          <div>
            <h3 className={`font-bold text-sm ${darkMode ? 'text-slate-100' : 'text-slate-800'}`}>{title}</h3>
            <span className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{tasks.length} Cards</span>
          </div>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className={`p-2 rounded-xl transition-all ${isAdding ? 'bg-slate-200 rotate-45 text-slate-600' : darkMode ? 'bg-white/10 hover:bg-white/20 text-slate-300' : 'bg-white shadow-sm hover:text-indigo-600'}`}
        >
          <Plus size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 pt-4 scrollbar-hide">
        {isAdding && (
          <form onSubmit={handleAdd} className="mb-4 animate-in fade-in zoom-in-95">
            <div className={`p-3 rounded-xl shadow-lg border ring-4 ${darkMode ? 'bg-slate-800 border-indigo-500/50 ring-indigo-500/20' : 'bg-white border-indigo-100 ring-indigo-50/50'}`}>
              <textarea
                autoFocus
                className={`w-full text-sm focus:outline-none resize-none mb-3 bg-transparent ${darkMode ? 'text-white placeholder:text-slate-500' : 'text-slate-700 placeholder:text-slate-300'}`}
                placeholder="What needs to be done?"
                rows={2}
                value={newTaskContent}
                onChange={(e) => setNewTaskContent(e.target.value)}
                onKeyDown={(e) => {
                  if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAdd(e); }
                  if(e.key === 'Escape') setIsAdding(false);
                }}
              />
              <div className={`flex items-center justify-between border-t pt-3 ${darkMode ? 'border-slate-700' : 'border-slate-100'}`}>
                <div className="flex gap-1.5">
                  {['low', 'medium', 'high'].map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setNewPriority(p)}
                      className={`w-3 h-3 rounded-full ring-2 ring-offset-2 transition-all ${newPriority === p ? 'ring-slate-400 scale-110' : 'ring-transparent opacity-40'} 
                        ${p === 'high' ? 'bg-rose-500' : p === 'medium' ? 'bg-amber-500' : 'bg-blue-500'} ${darkMode ? 'ring-offset-slate-800' : ''}`}
                      title={p}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setIsAdding(false)} className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-slate-500">Cancel</button>
                  <button type="submit" disabled={!newTaskContent.trim()} className="px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-500 shadow-lg shadow-indigo-500/30 transition-all">Add Card</button>
                </div>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-1 min-h-[100px]">
          {tasks.map(task => (
            <Card 
              key={task.id} 
              task={task} 
              onMove={onMove} 
              onDelete={onDelete}
              onUpdate={onUpdate}
              currentUserId={currentUserId}
              darkMode={darkMode}
            />
          ))}
          {tasks.length === 0 && !isAdding && (
            <div className="h-32 border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-2 opacity-50 border-slate-300">
              <Sparkles size={16} className={darkMode ? 'text-slate-600' : 'text-slate-300'} />
              <span className={`text-xs font-medium ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>No tasks</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// --- 4. Main Application ---

export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Data Sync (Tasks)
  useEffect(() => {
    const q = query(collection(db, TASKS_COLLECTION));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      fetched.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setTasks(fetched);
    });
    return () => unsubscribe();
  }, []);

  // Data Sync (Logs)
  useEffect(() => {
    const q = query(collection(db, LOGS_COLLECTION), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setLogs(fetched);
    });
    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login failed", error);
      alert("Login failed: " + error.message);
    }
  };

  const addLog = async (action, taskContent) => {
    if (!user) return;
    try {
      await addDoc(collection(db, LOGS_COLLECTION), {
        user: user.displayName || user.email || 'Anonymous',
        action,
        task: taskContent,
        createdAt: serverTimestamp()
      });
    } catch (e) { console.error("Log error", e); }
  };

  const handleTaskAction = async (action, payload) => {
    if (!user) return;
    try {
      if (action === 'ADD') {
        await addDoc(collection(db, TASKS_COLLECTION), {
          content: payload.content,
          status: payload.status,
          priority: payload.priority || 'low',
          userId: user.uid,
          authorName: user.displayName || 'Anon',
          createdAt: serverTimestamp()
        });
        addLog('created', payload.content);
      } else if (action === 'MOVE') {
        const statuses = ['todo', 'doing', 'done'];
        const newIdx = statuses.indexOf(payload.task.status) + payload.direction;
        if (newIdx >= 0 && newIdx < statuses.length) {
          await updateDoc(doc(db, TASKS_COLLECTION, payload.task.id), { status: statuses[newIdx] });
          addLog(`moved to ${statuses[newIdx]}`, payload.task.content);
        }
      } else if (action === 'DELETE') {
        const taskContent = tasks.find(t => t.id === payload.id)?.content || 'task';
        await deleteDoc(doc(db, TASKS_COLLECTION, payload.id));
        addLog('deleted', taskContent);
      } else if (action === 'UPDATE') {
        await updateDoc(doc(db, TASKS_COLLECTION, payload.id), payload.data);
        addLog('updated', payload.data.content || 'task');
      }
    } catch (e) {
      console.error("Action failed", e);
    }
  };

  const todoTasks = useMemo(() => tasks.filter(t => t.status === 'todo'), [tasks]);
  const doingTasks = useMemo(() => tasks.filter(t => t.status === 'doing'), [tasks]);
  const doneTasks = useMemo(() => tasks.filter(t => t.status === 'done'), [tasks]);

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-slate-50">
      <div className="animate-spin text-indigo-600"><CircleDashed size={40} /></div>
    </div>
  );

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-gradient-to-br from-indigo-500 to-purple-700 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full text-center">
          <div className="bg-indigo-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
            <Layout size={32} className="text-indigo-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Welcome to NexusBoard</h1>
          <p className="text-slate-500 mb-8">The pro real-time collaboration platform for agile teams.</p>
          
          <button 
            onClick={loginWithGoogle}
            className="w-full flex items-center justify-center gap-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold py-3 px-4 rounded-xl transition-all mb-3 group"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Sign in with Google
          </button>
          
          <button className="w-full flex items-center justify-center gap-3 bg-black text-white py-3 px-4 rounded-xl opacity-70 cursor-not-allowed" title="Requires Apple Developer Account">
            <div className="w-5 h-5 flex items-center justify-center"><User size={16}/></div>
            Sign in with Apple (Pro)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-sans transition-colors duration-500 ${darkMode ? 'bg-slate-900 text-slate-100' : 'bg-[#F8FAFC] text-slate-900'}`}>
      {/* Navbar */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-500 ${darkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/80 border-slate-200'}`}>
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-indigo-600 to-purple-600 p-2 rounded-lg shadow-lg shadow-indigo-500/30">
              <Layout size={20} className="text-white" />
            </div>
            <h1 className="font-bold text-lg tracking-tight">Nexus<span className="text-indigo-500">Board</span></h1>
          </div>

          <div className="flex items-center gap-4">
             <button onClick={() => setDarkMode(!darkMode)} className={`p-2 rounded-full transition-colors ${darkMode ? 'hover:bg-slate-800 text-amber-400' : 'hover:bg-slate-100 text-slate-600'}`}>
                {darkMode ? <Sun size={20} /> : <Moon size={20} />}
             </button>
             
             <div className="h-6 w-px bg-slate-200/50 mx-2"></div>
             
             <div className="flex items-center gap-3">
                <div className="text-right hidden sm:block">
                  <p className={`text-xs font-bold ${darkMode ? 'text-slate-200' : 'text-slate-700'}`}>{user.displayName}</p>
                  <p className={`text-[10px] ${darkMode ? 'text-slate-500' : 'text-slate-400'}`}>{user.email}</p>
                </div>
                <button onClick={() => signOut(auth)} className={`p-2 rounded-lg transition-colors ${darkMode ? 'bg-slate-800 hover:bg-slate-700 text-rose-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'}`}>
                  <LogOut size={18} />
                </button>
             </div>
          </div>
        </div>
      </header>

      {/* Board */}
      <main className="max-w-7xl mx-auto p-6 h-[calc(100vh-64px)] relative">
        <div className="flex flex-col md:flex-row gap-6 h-full overflow-x-auto pb-6 items-start">
          <Column 
            title="To Do" 
            status="todo" 
            tasks={todoTasks} 
            onAdd={(c, s, p) => handleTaskAction('ADD', { content: c, status: s, priority: p })}
            onMove={(t, d) => handleTaskAction('MOVE', { task: t, direction: d })}
            onDelete={(id) => handleTaskAction('DELETE', { id })}
            onUpdate={(id, data) => handleTaskAction('UPDATE', { id, data })}
            currentUserId={user.uid}
            icon={CircleDashed}
            darkMode={darkMode}
          />
          <Column 
            title="In Progress" 
            status="doing" 
            tasks={doingTasks} 
            onAdd={(c, s, p) => handleTaskAction('ADD', { content: c, status: s, priority: p })}
            onMove={(t, d) => handleTaskAction('MOVE', { task: t, direction: d })}
            onDelete={(id) => handleTaskAction('DELETE', { id })}
            onUpdate={(id, data) => handleTaskAction('UPDATE', { id, data })}
            currentUserId={user.uid}
            icon={Zap}
            darkMode={darkMode}
          />
          <Column 
            title="Completed" 
            status="done" 
            tasks={doneTasks} 
            onAdd={(c, s, p) => handleTaskAction('ADD', { content: c, status: s, priority: p })}
            onMove={(t, d) => handleTaskAction('MOVE', { task: t, direction: d })}
            onDelete={(id) => handleTaskAction('DELETE', { id })}
            onUpdate={(id, data) => handleTaskAction('UPDATE', { id, data })}
            currentUserId={user.uid}
            icon={CheckCircle2}
            darkMode={darkMode}
          />
        </div>
        
        {/* Real-time Activity Sidebar */}
        <ActivityLog logs={logs} darkMode={darkMode} />
      </main>
    </div>
  );
}