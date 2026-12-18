import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, Send, X, Sparkles, AlertTriangle, ShieldCheck, 
  Disc, Bus, RefreshCw, ChevronRight, HelpCircle, User, CheckCircle2
} from 'lucide-react';
import { api } from '../services/api';

export default function AIAssistantDrawer({ isOpen, onClose, initialContext = null }) {
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const [activeContext, setActiveContext] = useState(initialContext);
  const chatEndRef = useRef(null);

  useEffect(() => {
    api.getAIStatus().then(setAiStatus).catch(console.warn);
  }, []);

  useEffect(() => {
    if (initialContext) {
      setActiveContext(initialContext);
    }
  }, [initialContext]);

  useEffect(() => {
    // Initial welcome message if chat empty
    if (messages.length === 0) {
      const welcomeText = initialContext
        ? `Hello! I am your Fleet Command AI Tyre Safety Assistant. I have loaded context for **${initialContext.bus_id || 'this bus'}** (wheel position: **${initialContext.position || 'active'}**). You can ask me to explain the CV classification, tread asymmetry, burst risk, or journey suitability.`
        : `Hello! I am your Fleet Command AI Tyre Safety Assistant. Ask me anything about tyre tread depth, wear asymmetry, computer vision defects, burst probabilities, or journey feasibility.`;
      
      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: welcomeText,
          timestamp: new Date().toISOString()
        }
      ]);
    }
  }, [initialContext]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSend = async (textToSend = null) => {
    const query = textToSend || inputQuery;
    if (!query.trim() || loading) return;

    const userMsg = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputQuery('');
    setLoading(true);

    try {
      const res = await api.sendAIChat({
        query: query,
        conversation_id: conversationId,
        bus_id: activeContext?.bus_id,
        tyre_id: activeContext?.tyre_id,
        tyre_position: activeContext?.position,
        inspection_id: activeContext?.inspection_id,
        context_data: activeContext
      });

      if (res.conversation_id) {
        setConversationId(res.conversation_id);
      }

      const aiMsg = {
        id: `ai_${Date.now()}`,
        sender: 'assistant',
        text: res.reply,
        timestamp: new Date().toISOString(),
        isLive: res.is_live_gemini,
        modelUsed: res.model_used
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'assistant',
          text: `⚠️ **Service Notice:** Unable to reach assistant (${err.message}). Grounded rule-based diagnostics remain active.`,
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestedQuestions = [
    "Why is the inner side wearing faster?",
    "Can this tyre travel another 300 km?",
    "What does inner/outer asymmetry mean?",
    "Why is this tyre classified as defective?",
    "What should the technician inspect next?",
    "What causes shoulder wear on commercial buses?"
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-slate-950 border-l border-slate-800 shadow-2xl flex flex-col font-sans text-slate-100">
      {/* Drawer Header */}
      <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide">Gemini AI Tyre Assistant</h2>
              {aiStatus?.gemini_api_configured ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  LIVE GEMINI
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  GROUNDED EXPERT
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400">Context-Aware Fleet Tribology & Predictive Maintenance</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Context Bar if available */}
      {activeContext && (
        <div className="bg-indigo-950/40 border-b border-indigo-900/40 px-4 py-2.5 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 text-indigo-300">
            <Disc className="w-3.5 h-3.5 text-indigo-400" />
            <span className="font-semibold text-white">Active Context:</span>
            <span>{activeContext.bus_id || 'Bus'} ({activeContext.position || 'Wheel'})</span>
            {activeContext.tread_depth_mm !== undefined && (
              <span className="text-slate-400">• Tread: <strong className="text-emerald-400">{activeContext.tread_depth_mm}mm</strong></span>
            )}
          </div>
          {activeContext.condition && (
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
              activeContext.condition === 'DEFECTIVE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400'
            }`}>
              {activeContext.condition}
            </span>
          )}
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.sender === 'assistant' && (
              <div className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-indigo-400" />
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-indigo-600 text-white rounded-tr-none'
                  : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-tl-none space-y-2'
              }`}
            >
              {/* Parse Markdown-like bold and bullet lines */}
              <div className="whitespace-pre-wrap">{m.text}</div>

              {m.sender === 'assistant' && m.modelUsed && (
                <div className="text-[10px] text-slate-500 pt-1 border-t border-slate-800/80 flex items-center justify-between">
                  <span>Engine: {m.modelUsed}</span>
                  <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              )}
            </div>

            {m.sender === 'user' && (
              <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-4 h-4 text-slate-300" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-indigo-400 animate-spin" />
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-400 flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" />
              Synthesizing grounded engineering analysis...
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Suggested Doubt Chips */}
      <div className="p-3 bg-slate-900/60 border-t border-slate-800/80">
        <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
          <HelpCircle className="w-3 h-3 text-indigo-400" />
          Common Technical Inquiries
        </p>
        <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
          {suggestedQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              className="text-[11px] bg-slate-950 hover:bg-indigo-950 hover:text-indigo-300 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-300 transition text-left"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          placeholder="Ask about tyre wear, journey clearance, defects..."
          className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={!inputQuery.trim() || loading}
          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl transition flex items-center justify-center shrink-0 shadow-lg shadow-indigo-600/20"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
