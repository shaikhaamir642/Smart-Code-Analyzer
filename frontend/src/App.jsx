import { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import Markdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Trash2 } from 'lucide-react';

const DEFAULT_CODE = '// Write your JavaScript code here...';

function App() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [language, setLanguage] = useState('javascript');
  const [status, setStatus] = useState('ready');
  const [hasErrors, setHasErrors] = useState(false);
  const [history, setHistory] = useState([]);
  
  const [analysis, setAnalysis] = useState(`### ⚡ Waiting for Code Input\n\nRun the analyzer to receive structured feedback including:\n\n*   **Performance Bottlenecks:** Time and Space complexity analysis.\n*   **Security Vulnerabilities:** Identifying potential injection risks or memory leaks.\n*   **Refactoring:** Clean code and architectural suggestions.\n\n> *Tip: Ensure you select the correct language from the dropdown before clicking Analyze.*`);
  
  const [activeTab, setActiveTab] = useState('history'); 
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isTerminalOpen, setIsTerminalOpen] = useState(true);
  
  const [logs, setLogs] = useState(['[SYSTEM] Smart Code Analyzer v1.0 initialized.', '[SYSTEM] Ready for input.']);
  const terminalEndRef = useRef(null);
  
  const isFirstMount = useRef(true);

  const addLog = (message) => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    setLogs(prev => [...prev, `[${time}] ${message}`]);
  };

  const clearLogs = () => {
    setLogs(['[SYSTEM] Terminal logs cleared.']);
  };

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const fetchHistory = async () => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/history`);
      const result = await response.json();
      if (result.success) {
        setHistory(result.data);
        addLog('[DB] Successfully synced past review history.');
      }
    } catch (error) {
      addLog('[ERROR] Failed to fetch history from MongoDB.');
    }
  };

  useEffect(() => { fetchHistory(); }, []);

  const handleTabClick = (tab) => {
    if (activeTab === tab && isSidebarOpen) {
      setIsSidebarOpen(false);
    } else {
      setActiveTab(tab);
      setIsSidebarOpen(true);
    }
  };

  const handleSelectHistory = (item) => {
    setCode(item.code);
    setLanguage(item.language);
    setAnalysis(item.feedback);
    setStatus('ready');
    addLog(`[UI] Loaded ${item.language.toUpperCase()} snippet from history.`);
  };

  const handleDeleteHistory = async (id, e) => {
    e.stopPropagation();
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ''}/api/history/${id}`, {
        method: 'DELETE',
      });
      const result = await response.json();
      
      if (result.success) {
        setHistory(prev => prev.filter(item => item._id !== id));
        addLog(`[DB] Snippet deleted successfully.`);
      } else {
        addLog('[ERROR] Failed to delete snippet from database.');
      }
    } catch (error) {
      addLog('[ERROR] Network error while trying to delete snippet.');
    }
  };

  function handleEditorChange(value) { setCode(value); }
  
  function handleValidation(markers) { 
    setHasErrors(markers.length > 0);
    if (markers.length > 0) addLog(`[LINTER] Detected ${markers.length} syntax warnings/errors.`);
  }

  const triggerAnalysis = () => {
    if (!code || code.trim() === '') return;
    setStatus('analyzing');
    setAnalysis('### 🔄 Analysis in Progress...\n\n*Scanning for vulnerabilities and performance bottlenecks...*');
    addLog(`[API] Triggering Gemini 2.5 analysis for ${language} code...`);
    
    fetch(`${import.meta.env.VITE_API_URL || ''}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language })
    })
    .then(res => res.json())
    .then(data => {
      setAnalysis(data.feedback);
      setStatus('ready');
      addLog('[API] Analysis complete. Result rendered.');
      addLog('[DB] Review saved to MongoDB.');
      fetchHistory();
    })
    .catch(() => {
      setAnalysis("### ❌ Connection Error\n\n> Failed to connect to the backend server. Please check your network and ensure the API is running.");
      setStatus('error');
      addLog('[ERROR] Failed to connect to Express backend.');
    });
  };

  useEffect(() => {
    // 1. Empty workspace check
    if (!code || code.trim() === '') {
      setStatus('ready');
      return;
    }

    // 2. Syntax error check
    if (hasErrors) { 
      setStatus('error'); 
      return; 
    }

    // 3. Prevent auto-run on the very first page load or if it's just the default code
    if (isFirstMount.current || code === DEFAULT_CODE) {
      isFirstMount.current = false;
      setStatus('ready');
      return;
    }

    // 4. If code is actively changed, start the typing timer
    setStatus('typing');
    const timeoutId = setTimeout(() => {
      triggerAnalysis();
    }, 3000);

    return () => clearTimeout(timeoutId);
  }, [code, hasErrors, language]);

  return (
    <div className="flex flex-col h-screen w-screen bg-[#181818] text-slate-300 font-sans overflow-hidden select-none">
  
    {/* TOP NAVBAR                                               */}
      <header className="h-10 bg-[#1c1c1c] border-b border-[#2b2b2b] flex items-center justify-between px-3 text-xs shrink-0 select-none z-30">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 font-bold text-white tracking-wide">
            <svg className="w-5 h-5 text-[#007acc]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
            </svg>
            <span className="hidden sm:inline">Smart Code Analyzer</span>
          </div>

          <nav className="hidden md:flex items-center gap-1 text-slate-400 text-[11px]">
            <button className="px-2 py-1 hover:bg-[#2b2b2b] hover:text-white rounded transition-colors">File</button>
            <button className="px-2 py-1 hover:bg-[#2b2b2b] hover:text-white rounded transition-colors">Edit</button>
            <button className="px-2 py-1 hover:bg-[#2b2b2b] hover:text-white rounded transition-colors">Selection</button>
            <button className="px-2 py-1 hover:bg-[#2b2b2b] hover:text-white rounded transition-colors" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>View</button>
            <button className="px-2 py-1 hover:bg-[#2b2b2b] hover:text-white rounded transition-colors" onClick={() => setIsTerminalOpen(!isTerminalOpen)}>Terminal</button>
          </nav>
        </div>

        <div className="hidden lg:flex items-center justify-center bg-[#282828] border border-[#383838] px-4 py-0.5 rounded text-[11px] text-slate-400 w-72">
          <span>{language}.js — Code Analyzer Workspace</span>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={triggerAnalysis}
            disabled={status === 'analyzing' || !code || code.trim() === ''}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#007acc] hover:bg-[#0062a3] text-white rounded text-xs font-medium transition-colors shadow-sm disabled:opacity-50"
          >
            <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z"/>
            </svg>
            <span>Analyze Now</span>
          </button>

          <div className="h-4 w-px bg-[#333]"></div>

          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${status === 'analyzing' ? 'bg-sky-400 animate-ping' : status === 'ready' ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
            <span className="text-[11px] font-mono text-slate-400 capitalize">{status}</span>
          </div>
        </div>
      </header>

        {/* WORKSPACE AREA                                            */}
      <div className="flex-1 flex overflow-hidden">
        {/* 1. ACTIVITY BAR */}
        <aside className="w-12 bg-[#181818] flex flex-col items-center pt-2 border-r border-[#2b2b2b] z-20 shrink-0">
          <button
            onClick={() => handleTabClick('history')}
            title="Past Reviews History"
            className={`w-full h-12 flex items-center justify-center transition-all ${
              activeTab === 'history' && isSidebarOpen
                ? 'border-l-2 border-[#007acc] text-white opacity-100 bg-[#252526]/50'
                : 'border-l-2 border-transparent text-slate-400 hover:text-white opacity-60 hover:opacity-100'
            }`}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </button>
        </aside>

        {/* 2. PRIMARY SIDEBAR */}
        {isSidebarOpen && (
          <aside className="w-72 bg-[#202020] border-r border-[#2b2b2b] flex flex-col shrink-0 transition-all duration-200">
            <div className="px-4 py-3 text-[11px] font-semibold tracking-wider uppercase text-slate-400 flex justify-between items-center border-b border-[#2b2b2b]">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#007acc]"></span>
                Past Reviews
              </span>
              <button 
                onClick={() => setIsSidebarOpen(false)} 
                className="text-slate-400 hover:text-white transition-colors p-1 rounded"
                title="Close Sidebar"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {history.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-[#181818]/50 rounded border border-[#2b2b2b]/50">
                  No review history found.
                </div>
              ) : (
                history.map((item, index) => (
                  <div 
                    key={item._id || index} 
                    onClick={() => handleSelectHistory(item)} 
                    className="p-3 bg-[#252526] hover:bg-[#2a2d2e] rounded-md cursor-pointer border border-[#2b2b2b] transition-all hover:translate-x-0.5 group shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-[#4ec9b0] uppercase tracking-wide">
                        {item.language}
                      </span>
                      
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-400 bg-[#181818] px-1.5 py-0.5 rounded border border-[#333]">
                          Snippet
                        </span>
                        <button 
                          onClick={(e) => handleDeleteHistory(item._id, e)}
                          className="text-slate-500 hover:text-rose-400 p-1 rounded hover:bg-[#181818] transition-colors"
                          title="Delete Snippet"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    
                    <div className="text-[11px] text-slate-500 font-mono">
                      {new Date(item.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}

        {/* 3. MAIN WORKSPACE */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#1e1e1e]">
          
          <div className="flex-1 flex overflow-hidden">
            
            {/* Editor Panel */}
            <div className="w-1/2 flex flex-col border-r border-[#2b2b2b]">
              <div className="px-4 py-2 flex justify-between items-center bg-[#1e1e1e] border-b border-[#2b2b2b]">
                <select 
                  value={language} 
                  onChange={(e) => setLanguage(e.target.value)} 
                  className="px-3 py-1 bg-[#2d2d2d] text-slate-200 border border-[#3c3c3c] rounded text-xs focus:outline-none focus:border-[#007acc] cursor-pointer"
                >
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                  <option value="cpp">C++</option>
                </select>

                <div className="flex items-center gap-2">
                  <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    status === 'error' 
                      ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' 
                      : status === 'analyzing' 
                      ? 'bg-sky-500/10 text-sky-400 border-sky-500/20' 
                      : status === 'typing' 
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' 
                      : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  }`}>
                    {status}
                  </span>
                </div>
              </div>

              <div className="flex-1">
                <Editor 
                  height="100%" 
                  theme="vs-dark" 
                  language={language} 
                  value={code} 
                  onChange={handleEditorChange} 
                  onValidate={handleValidation} 
                  options={{ 
                    minimap: { enabled: false }, 
                    padding: { top: 16 },
                    fontSize: 13,
                    fontFamily: '"Fira Code", Consolas, monospace',
                    fontLigatures: true,
                    lineNumbersMinChars: 3
                  }} 
                />
              </div>
            </div>

            {/* AI Output Panel with Custom Markdown Styling */}
            <div className="w-1/2 p-6 bg-[#1e1e1e] overflow-y-auto custom-scrollbar">
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#2b2b2b]">
                <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  AI Feedback & Code Review
                </h2>
              </div>
              
              <div className="text-[13px] leading-relaxed text-slate-300 select-text">
                <Markdown
                  components={{
                    h1: ({node, ...props}) => <h1 className="text-xl font-bold text-white mt-6 mb-4 pb-2 border-b border-[#333]" {...props} />,
                    h2: ({node, ...props}) => <h2 className="text-lg font-bold text-emerald-400 mt-6 mb-3" {...props} />,
                    h3: ({node, ...props}) => <h3 className="text-base font-semibold text-sky-400 mt-5 mb-2" {...props} />,
                    strong: ({node, ...props}) => <strong className="font-bold text-amber-300" {...props} />,
                    p: ({node, ...props}) => <p className="mb-4" {...props} />,
                    ul: ({node, ...props}) => <ul className="list-disc pl-5 space-y-1.5 mb-4 marker:text-sky-500" {...props} />,
                    ol: ({node, ...props}) => <ol className="list-decimal pl-5 space-y-1.5 mb-4 marker:text-sky-500" {...props} />,
                    blockquote: ({node, ...props}) => (
                      <blockquote className="border-l-4 border-amber-500 bg-amber-500/10 px-4 py-3 my-4 rounded-r-md italic text-slate-300" {...props} />
                    ),
                    code({node, inline, className, children, ...props}) {
                      const match = /language-(\w+)/.exec(className || '');
                      return !inline && match ? (
                        <div className="my-4 rounded-lg overflow-hidden border border-[#333] shadow-lg">
                          <div className="bg-[#2d2d2d] px-4 py-1.5 text-[10px] font-mono text-slate-400 uppercase tracking-wider border-b border-[#333]">
                            {match[1]}
                          </div>
                          <SyntaxHighlighter
                            style={vscDarkPlus}
                            language={match[1]}
                            PreTag="div"
                            customStyle={{ margin: 0, padding: '16px', background: '#141414', fontSize: '13px' }}
                            {...props}
                          >
                            {String(children).replace(/\n$/, '')}
                          </SyntaxHighlighter>
                        </div>
                      ) : (
                        <code className="bg-[#2b2b2b] text-sky-300 px-1.5 py-0.5 rounded text-[12px] font-mono border border-[#3c3c3c]" {...props}>
                          {children}
                        </code>
                      )
                    }
                  }}
                >
                  {analysis}
                </Markdown>
              </div>
            </div>

          </div>

          {/* Bottom: TERMINAL / OUTPUT PANEL */}
          {isTerminalOpen && (
            <div className="h-48 bg-[#141414] border-t border-[#2b2b2b] flex flex-col z-10 shrink-0">
              <div className="flex items-center bg-[#181818] px-4 border-b border-[#2b2b2b]">
                <button className="px-4 py-2 text-xs font-semibold text-white border-b-2 border-[#007acc] tracking-wide">
                  OUTPUT
                </button>
                <button className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-300 transition-colors tracking-wide">
                  DEBUG CONSOLE
                </button>
                
                <div className="flex-1" />

                <button 
                  onClick={clearLogs} 
                  className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-300 mr-2 rounded transition-colors"
                  title="Clear Logs"
                >
                  Clear
                </button>
                <button 
                  onClick={() => setIsTerminalOpen(false)} 
                  className="p-1 text-slate-500 hover:text-white transition-colors text-sm"
                  title="Close Terminal"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 p-4 overflow-y-auto font-mono text-xs leading-relaxed space-y-1">
                {logs.map((log, index) => {
                  let logColor = 'text-slate-300';
                  if (log.includes('[ERROR]')) logColor = 'text-rose-400 font-semibold';
                  if (log.includes('[API]')) logColor = 'text-teal-400';
                  if (log.includes('[DB]')) logColor = 'text-amber-300';
                  if (log.includes('[LINTER]')) logColor = 'text-yellow-400';
                  if (log.includes('[SYSTEM]')) logColor = 'text-sky-400';

                  return (
                    <div key={index} className={logColor}>
                      {log}
                    </div>
                  );
                })}
                <div ref={terminalEndRef} />
              </div>
            </div>
          )}

          {/* Status Bar Footer */}
          <footer className="h-6 bg-[#0066b8] text-white flex items-center justify-between px-4 text-xs font-medium shrink-0">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setIsTerminalOpen(!isTerminalOpen)}
                className="flex items-center gap-1.5 hover:bg-white/10 px-1.5 py-0.5 rounded transition-colors"
              >
                <span>⚠ {hasErrors ? '1' : '0'}</span>
                <span>✕ 0</span>
              </button>
              <span>Smart Code Analyzer v1.0</span>
            </div>

            <div className="flex items-center gap-4 text-[11px] opacity-90">
              <span>React + Node + Gemini Api</span>
              <span>UTF-8</span>
            </div>
          </footer>

        </div>

      </div>

    </div>
  );
}

export default App;