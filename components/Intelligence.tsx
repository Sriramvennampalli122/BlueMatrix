import React, { useState, useRef, useEffect } from 'react';
import { getAIAnalysis, getSpeech } from '../services/geminiService';
import { MOCK_SENSORS, MOCK_DETECTIONS } from '../constants';
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ScatterChart, Scatter, ZAxis
} from 'recharts';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  suggestions?: string[];
}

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

const Intelligence: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: "Hello, I'm Mitra. Deployment Alpha is synchronized. Shall we perform a diagnostic audit of the current trends?" }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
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

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      handleSend(transcript);
    };
    recognition.start();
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

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (overrideQuery?: string) => {
    const queryToSubmit = overrideQuery || input;
    if (!queryToSubmit.trim()) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: queryToSubmit }]);
    setIsTyping(true);
    try {
      const response = await getAIAnalysis(queryToSubmit, { sensorStatus: MOCK_SENSORS, recentDetections: MOCK_DETECTIONS }, messages.slice(-10), 'complex');
      let suggestions: string[] = [];
      const suggMatch = response.match(/\[SUGGESTIONS\]([\s\S]*?)\[\/SUGGESTIONS\]/);
      let cleanedResponse = response;
      if (suggMatch) {
        try {
          suggestions = JSON.parse(suggMatch[1]);
          cleanedResponse = response.replace(suggMatch[0], '').trim();
        } catch (e) {}
      }
      setMessages(prev => [...prev, { role: 'assistant', content: cleanedResponse, suggestions }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'assistant', content: "Gateway timeout. Please check the edge connection." }]);
    } finally {
      setIsTyping(false);
    }
  };

  const renderMessageContent = (content: string) => {
    const parts = content.split(/(\[GRAPH_GEN\][\s\S]*?\[\/GRAPH_GEN\]|\[REPORT_GEN\][\s\S]*?\[\/REPORT_GEN\])/g);
    return parts.map((part, index) => {
      if (part.startsWith('[GRAPH_GEN]')) {
        try {
          const chartData = JSON.parse(part.replace('[GRAPH_GEN]', '').replace('[/GRAPH_GEN]', '').trim());
          return (
            <div key={index} className="w-full h-64 my-8 bg-[#001220]/80 rounded-[2.5rem] border border-[#00a8e8]/20 p-8 shadow-3xl">
              <h5 className="text-[11px] font-black text-white uppercase tracking-widest mb-6 opacity-60">{chartData.title}</h5>
              <ResponsiveContainer width="100%" height="80%">
                <BarChart data={chartData.data}>
                  <XAxis dataKey={chartData.xAxisKey} stroke="#7395ae" fontSize={9} />
                  <Bar dataKey={chartData.dataKey} fill="#00F5D4" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          );
        } catch (e) { return null; }
      }
      if (part.startsWith('[REPORT_GEN]')) {
        const reportText = part.replace('[REPORT_GEN]', '').replace('[/REPORT_GEN]', '').trim();
        return (
          <div key={index} className="my-10 p-10 bg-[#012a4a]/80 rounded-[3rem] border border-white/5 shadow-inner">
             {renderMessageContent(reportText)}
          </div>
        );
      }
      return <div key={index} className="prose prose-invert prose-sm max-w-none mb-4">{part}</div>;
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-10 h-[calc(100vh-220px)]">
      <div className="space-y-8">
        <div className="glass-card rounded-[2.5rem] p-8 border-l-4 border-[#ff9f1c]">
          <h4 className="text-[10px] font-black text-[#ff9f1c] uppercase tracking-[0.3em] mb-6">Mitra Quick-Actions</h4>
          <div className="space-y-3">
            {["Analyze SN-002 battery", "Pollution trend forecast", "Nylon density report"].map(q => (
              <button key={q} onClick={() => handleSend(q)} className="w-full text-left p-4 text-[10px] font-bold bg-black/40 border border-white/5 rounded-2xl text-[#8892b0] hover:text-[#ff9f1c] uppercase tracking-tighter transition-all">{q}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-3 glass-card rounded-[3rem] flex flex-col overflow-hidden border border-white/10 bg-[#012a4a]/20 shadow-4xl">
        <div className="p-8 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-4">
             <div className={`w-14 h-14 bg-[#00a8e8] rounded-2xl flex items-center justify-center text-3xl shadow-xl transition-all ${isSpeaking || isSynthesizing ? 'animate-pulse scale-105' : ''}`}>
               {isSynthesizing ? '⌛' : '🤖'}
             </div>
             <div>
                <h3 className="text-[15px] font-black text-white uppercase tracking-[0.3em]">Mitra Intelligence Hub</h3>
                <p className="text-[9px] text-[#00a8e8] font-bold uppercase">{isSynthesizing ? 'Synthesizing Audio...' : isSpeaking ? 'Vocalizing Insights...' : 'Voice Enabled'}</p>
             </div>
          </div>
          {(isSpeaking || isSynthesizing) && (
            <button onClick={stopSpeaking} className="px-6 py-2.5 text-[10px] font-black bg-red-500 text-white rounded-xl uppercase tracking-widest shadow-lg hover:bg-red-600 transition-all">⏹ Interrupt</button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-12 space-y-10 custom-scrollbar" ref={scrollRef}>
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] ${m.role === 'user' ? 'bg-[#00a8e8] text-[#001220] font-bold rounded-[2.5rem] rounded-tr-none' : 'bg-[#012a4a] text-[#d1e3f0] border border-white/5 rounded-[2.5rem] rounded-tl-none'} p-8 shadow-3xl`}>
                {renderMessageContent(m.content)}
                {m.role === 'assistant' && (
                  <button 
                    onClick={() => speakText(m.content)} 
                    className={`mt-4 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 transition-colors ${isSpeaking ? 'text-red-500' : 'text-[#00a8e8] hover:text-white'}`}
                  >
                    {isSpeaking ? '⏹ Stop Reading' : '🔊 Hear Analysis'}
                  </button>
                )}
                {m.role === 'assistant' && m.suggestions && (
                  <div className="flex flex-wrap gap-3 mt-8 pt-6 border-t border-white/5">
                    {m.suggestions.map(s => (
                      <button key={s} onClick={() => handleSend(s)} className="px-4 py-2 bg-[#00a8e8]/10 border border-[#00a8e8]/30 rounded-full text-[9px] font-bold text-[#00a8e8] uppercase tracking-widest hover:bg-[#00a8e8] hover:text-[#001220] transition-all">{s}</button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="p-10 bg-black/30 border-t border-white/5 flex gap-6">
          <button 
            onClick={startListening}
            className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${isListening ? 'bg-red-500 animate-pulse' : 'bg-white/5 border border-white/10 text-white'}`}
          >
            <span className="text-2xl">{isListening ? '🛑' : '🎤'}</span>
          </button>
          <div className="relative flex-1">
            <input type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSend()} placeholder="Speak or type to Mitra..." className="w-full h-20 bg-black/40 border border-white/10 rounded-[2rem] px-10 text-[15px] text-white focus:outline-none focus:border-[#00a8e8]" />
            <button onClick={() => handleSend()} className="absolute right-4 top-4 bottom-4 px-10 bg-[#00a8e8] text-[#001220] rounded-[1.5rem] text-[11px] font-black uppercase tracking-widest hover:bg-white transition-all">Execute</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Intelligence;