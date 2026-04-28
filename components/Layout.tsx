import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { UserRole } from '../types';
import { getAIAnalysis, getSpeech } from '../services/geminiService';
import { MOCK_SENSORS, MOCK_DETECTIONS, MICROPLASTIC_CV_DATA, CV_SIZE_DISTRIBUTION } from '../constants';
import { ThingSpeakResponse } from '../services/thingSpeakService';
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ScatterChart, Scatter, ZAxis
} from 'recharts';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  userRole: UserRole;
  onLogout: () => void;
  isVerified: boolean;
  thingSpeakData: ThingSpeakResponse | null;
}

const GRAPH_COLORS = ['#00F5D4', '#FF9F1C', '#00A8E8', '#FF006E', '#CCFF33'];

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', roles: [UserRole.ADMIN, UserRole.RESEARCHER, UserRole.AUTHORITY] },
  { id: 'intelligence', label: 'Intelligence', icon: '🧠', roles: [UserRole.ADMIN, UserRole.RESEARCHER] },
  { id: 'analytics', label: 'Analytics', icon: '📈', roles: [UserRole.ADMIN, UserRole.RESEARCHER, UserRole.AUTHORITY] },
  { id: 'forecasting', label: 'Forecasting', icon: '🔮', roles: [UserRole.ADMIN, UserRole.RESEARCHER, UserRole.AUTHORITY] },
];

function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, setActiveTab, userRole, onLogout, isVerified, thingSpeakData }) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantHistory, setAssistantHistory] = useState<{role: string, content: string, suggestions?: string[]}[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [thinkingMessage, setThinkingMessage] = useState('Mitra is active...');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  };

  const stopSpeaking = () => {
    if (activeSourceRef.current) {
      try { activeSourceRef.current.stop(); } catch(e) {}
      activeSourceRef.current = null;
    }
    setIsSpeaking(false);
    setIsSynthesizing(false);
  };

  const speakText = async (text: string) => {
    if (isSpeaking || isSynthesizing) {
      stopSpeaking();
      return;
    }

    setIsSynthesizing(true);
    const base64Audio = await getSpeech(text);
    setIsSynthesizing(false);

    if (base64Audio) {
      const ctx = getAudioCtx();
      const bytes = decode(base64Audio);
      const buffer = await decodeAudioData(bytes, ctx, 24000, 1);
      
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = () => {
        setIsSpeaking(false);
        activeSourceRef.current = null;
      };
      
      activeSourceRef.current = source;
      setIsSpeaking(true);
      source.start();
    }
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setAssistantInput(transcript);
      handleAssistantSend(transcript);
    };
    recognition.start();
  };

  useEffect(() => {
    if (isThinking) {
      const phrases = ["Reviewing telemetry...", "Analyzing...", "Gathering insights..."];
      let i = 0;
      const interval = setInterval(() => {
        setThinkingMessage(phrases[i % phrases.length]);
        i++;
      }, 1500);
      return () => clearInterval(interval);
    }
  }, [isThinking]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [assistantHistory, isThinking]);

  const handleAssistantSend = async (textOverride?: string) => {
    const msg = textOverride || assistantInput;
    if (!msg.trim()) return;
    setAssistantInput('');
    setAssistantHistory(prev => [...prev, { role: 'user', content: msg }]);
    setIsThinking(true);
    try {
      const historyForAI = assistantHistory.slice(-10).map(m => ({ role: m.role, content: m.content }));
      const context = {
        thingSpeakTelemetry: thingSpeakData,
        cvDataset: {
          types: MICROPLASTIC_CV_DATA,
          sizeDistribution: CV_SIZE_DISTRIBUTION
        }
      };
      const response = await getAIAnalysis(msg, context, historyForAI, msg.length > 50 ? 'complex' : 'fast');
      let suggestions: string[] = [];
      const suggMatch = response.match(/\[SUGGESTIONS\]([\s\S]*?)\[\/SUGGESTIONS\]/);
      let cleanedResponse = response;
      if (suggMatch) {
        try {
          suggestions = JSON.parse(suggMatch[1]);
          cleanedResponse = response.replace(suggMatch[0], '').trim();
        } catch (e) {}
      }
      setAssistantHistory(prev => [...prev, { role: 'assistant', content: cleanedResponse, suggestions }]);
    } catch (e) {
      setAssistantHistory(prev => [...prev, { role: 'assistant', content: "Stream interrupted. Retrying link..." }]);
    } finally {
      setIsThinking(false);
    }
  };

  const renderVisuals = (content: string) => {
    const parts = content.split(/(\[GRAPH_GEN\][\s\S]*?\[\/GRAPH_GEN\]|\[REPORT_GEN\][\s\S]*?\[\/REPORT_GEN\])/g);
    return parts.map((part, index) => {
      if (part.startsWith('[GRAPH_GEN]')) {
        try {
          const chartData = JSON.parse(part.replace('[GRAPH_GEN]', '').replace('[/GRAPH_GEN]', '').trim());
          return (
            <div key={index} className="w-full h-52 my-5 bg-[#001220]/80 rounded-[2rem] border border-[#00a8e8]/20 p-5 shadow-2xl overflow-hidden">
               <h5 className="text-[10px] font-black text-white uppercase tracking-widest mb-4 opacity-70">{chartData.title}</h5>
               <ResponsiveContainer width="100%" height="80%">
                 {chartData.type === 'bar' ? (
                   <BarChart data={chartData.data}>
                      <XAxis dataKey={chartData.xAxisKey} stroke="#7395ae" fontSize={8} />
                      <Bar dataKey={chartData.dataKey} fill="#00F5D4" radius={[3, 3, 0, 0]} />
                   </BarChart>
                 ) : (
                   <LineChart data={chartData.data}>
                      <XAxis dataKey={chartData.xAxisKey} stroke="#7395ae" fontSize={8} />
                      <Line type="monotone" dataKey={chartData.dataKey} stroke="#00A8E8" strokeWidth={2} dot={{r: 2}} />
                   </LineChart>
                 )}
               </ResponsiveContainer>
            </div>
          );
        } catch (e) { return null; }
      }
      if (part.startsWith('[REPORT_GEN]')) {
        const reportContent = part.replace('[REPORT_GEN]', '').replace('[/REPORT_GEN]', '').trim();
        return (
          <div key={index} className="my-6 p-8 bg-[#012a4a] rounded-[2.5rem] border-l-4 border-[#00a8e8] shadow-3xl">
            <div className="flex items-center gap-3 mb-6 border-b border-white/10 pb-4">
               <span className="text-[9px] font-black bg-[#00a8e8] text-[#001220] px-3 py-1 rounded-md uppercase tracking-widest">Formal Assessment</span>
            </div>
            <div className="text-[13px] leading-relaxed text-[#d1e3f0]">
              {renderVisuals(reportContent)}
            </div>
          </div>
        );
      }
      return <div key={index} className="text-[12px] leading-relaxed mb-4 whitespace-pre-wrap">{part}</div>;
    });
  };

  return (
    <div className="flex h-screen overflow-hidden text-[#d1e3f0]">
      <aside className={`w-72 flex-shrink-0 bg-[#001220]/95 backdrop-blur-3xl transition-all border-r border-[#00a8e8]/10 shadow-2xl z-20 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-10">
          <h1 className="text-3xl font-black text-[#00a8e8] tracking-tighter">BlueMatrix</h1>
          <p className="text-[10px] uppercase tracking-[0.4em] text-[#7395ae] mt-2 font-black opacity-60">Fleet Intelligence</p>
        </div>
        <nav className="mt-10 px-6 space-y-3">
          {navItems.filter(item => item.id === 'forecasting' || item.roles.includes(userRole)).map(item => (
            <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-5 px-6 py-5 rounded-2xl transition-all ${activeTab === item.id ? 'bg-[#013a63] text-[#00a8e8] border-r-2 border-[#ff9f1c]' : 'hover:bg-white/5 text-[#7395ae]'}`}>
              <span className="text-xl font-black opacity-20">{item.icon}</span>
              <span className="font-black text-[10px] uppercase tracking-[0.2em]">{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-[#001220] relative">
        <header className="h-24 flex-shrink-0 flex items-center justify-between px-12 border-b border-white/5 bg-[#012a4a]/40 backdrop-blur-2xl sticky top-0 z-10">
          <div className="flex items-center gap-10">
            <h2 className="text-[13px] font-black uppercase tracking-[0.6em] text-white opacity-80">{activeTab}</h2>
          </div>
          {!isVerified && (
            <div className="flex items-center gap-3 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-xl">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <span className="text-[10px] font-black text-red-500 uppercase tracking-widest">Verification Required for Full Access</span>
            </div>
          )}
          <div className="flex items-center gap-6">
            <button onClick={onLogout} className="text-[9px] font-black text-[#7395ae] uppercase tracking-widest hover:text-red-500 transition-colors">Sign Out</button>
          </div>
        </header>
        <div className="p-12 max-w-7xl mx-auto w-full">{children}</div>

        <motion.div 
          drag
          dragMomentum={false}
          className="fixed bottom-6 right-6 z-50 flex flex-col items-end"
        >
          <AnimatePresence>
            {isAssistantOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                className="glass-card w-[380px] h-[580px] mb-4 rounded-[3rem] flex flex-col overflow-hidden shadow-4xl border border-[#00a8e8]/30"
              >
                <div className="p-6 bg-[#012a4a] flex items-center justify-between border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 bg-[#00a8e8] rounded-2xl flex items-center justify-center text-3xl shadow-lg transition-transform ${(isSpeaking || isSynthesizing) ? 'scale-110 animate-pulse' : ''}`}>
                      {isSynthesizing ? '⌛' : isSpeaking ? '🔊' : '🤖'}
                    </div>
                    <div>
                      <h4 className="text-[13px] font-black text-white uppercase tracking-widest">Mitra</h4>
                      <p className="text-[9px] text-[#00a8e8] font-bold uppercase">{isSynthesizing ? 'Synthesizing...' : isSpeaking ? 'Speaking...' : 'Marine Partner'}</p>
                    </div>
                  </div>
                  <button onClick={() => setIsAssistantOpen(false)} className="text-[#7395ae] hover:text-white">✕</button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-black/20 custom-scrollbar" ref={scrollRef}>
                  {assistantHistory.map((m, i) => (
                    <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[90%] relative ${m.role === 'user' ? 'bg-[#00a8e8] text-[#001220] font-bold rounded-[1.5rem] rounded-tr-none' : 'bg-[#012a4a] text-[#d1e3f0] border border-white/10 rounded-[1.5rem] rounded-tl-none'} px-5 py-4 shadow-xl`}>
                        {renderVisuals(m.content)}
                        {m.role === 'assistant' && (
                          <button 
                            onClick={() => speakText(m.content)} 
                            className={`mt-2 text-[8px] font-black uppercase tracking-widest transition-colors flex items-center gap-1 ${isSpeaking ? 'text-red-500 hover:text-white' : 'text-[#00a8e8] hover:text-white'}`}
                          >
                            {isSpeaking ? '⏹ Stop Reading' : '🔊 Read Aloud'}
                          </button>
                        )}
                        {m.role === 'assistant' && m.suggestions && (
                          <div className="flex flex-wrap gap-2 mt-4">
                            {m.suggestions.map(s => (
                              <button key={s} onClick={() => handleAssistantSend(s)} className="px-3 py-1.5 bg-[#00a8e8]/10 border border-[#00a8e8]/30 rounded-full text-[8px] font-bold text-[#00a8e8] uppercase tracking-widest hover:bg-[#00a8e8] transition-all">{s}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-6 bg-[#012a4a] border-t border-white/10 flex gap-4">
                  <button 
                    onClick={startListening}
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${isListening ? 'bg-red-500 animate-pulse' : 'bg-white/5 border border-white/10 text-[#7395ae]'}`}
                  >
                    🎤
                  </button>
                  <input type="text" value={assistantInput} onChange={(e) => setAssistantInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAssistantSend()} placeholder="Ask Mitra..." className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-[13px] text-white focus:outline-none focus:border-[#00a8e8]" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.button 
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setIsAssistantOpen(!isAssistantOpen)} 
            className={`w-16 h-16 rounded-[1.8rem] shadow-4xl flex items-center justify-center text-3xl transition-all border-4 border-[#001220] ${isAssistantOpen ? 'bg-[#ff9f1c]' : 'bg-[#00a8e8]'}`}
          >
            {isAssistantOpen ? '✕' : '🤖'}
          </motion.button>
        </motion.div>
      </main>
    </div>
  );
};

export default Layout;