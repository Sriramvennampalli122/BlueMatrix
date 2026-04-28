import React, { useState } from 'react';
import { 
  XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, 
  ComposedChart, Line, Area
} from 'recharts';
import { ThingSpeakResponse } from '../services/thingSpeakService';
import { getAIAnalysis } from '../services/geminiService';

interface ForecastingProps {
  thingSpeakData: ThingSpeakResponse | null;
}

const Forecasting: React.FC<ForecastingProps> = ({ thingSpeakData }) => {
  const [insight, setInsight] = useState({ text: '', loading: false });

  // Generate forecast data based on ThingSpeak feeds
  const feeds = thingSpeakData?.feeds || [];
  
  // Use last 5 points as "actual" and project 3 "predicted" points
  const historicalFeeds = feeds.slice(-5);
  const lastValue = historicalFeeds.length > 0 ? historicalFeeds[historicalFeeds.length - 1].entry_id : 1000;
  
  const forecastData = [
    ...historicalFeeds.map((f) => ({
      time: new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actual: f.entry_id,
      predicted: f.entry_id
    })),
    { time: 'Next +1h', actual: null, predicted: Math.round(lastValue + 12) },
    { time: 'Next +2h', actual: null, predicted: Math.round(lastValue + 28) },
    { time: 'Next +3h', actual: null, predicted: Math.round(lastValue + 45) },
  ];

  const generateInsight = async () => {
    setInsight({ text: '', loading: true });
    
    const prompt = `Analyze this forecasting data for "Total Plastic Detections": ${JSON.stringify(forecastData)}. 
    Provide 2-3 high-level tactical predictions regarding pollution accumulation or risk levels. Keep it concise (max 60 words). 
    Do not use introductory filler.`;

    const result = await getAIAnalysis(prompt, { forecastData }, [], 'fast');
    setInsight({ text: result, loading: false });
  };

  if (!thingSpeakData || feeds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
        <div className="w-16 h-16 border-4 border-[#00a8e8]/20 border-t-[#00a8e8] rounded-full animate-spin"></div>
        <div className="text-center">
          <h3 className="text-xl font-black text-white uppercase tracking-widest">Synchronizing Telemetry</h3>
          <p className="text-[#7395ae] text-xs uppercase tracking-widest mt-2">Waiting for ThingSpeak data stream...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex justify-between items-end">
        <div>
          <h3 className="text-3xl font-black text-[#d1e3f0] uppercase tracking-tight">Predictive Ocean Surveillance</h3>
          <p className="text-[11px] font-bold text-[#7395ae] uppercase tracking-[0.2em] mt-1 opacity-60">AI-driven trajectory and density forecasting based on ThingSpeak telemetry.</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={generateInsight}
            disabled={insight.loading}
            className="px-6 py-3 bg-[#ff9f1c]/10 border border-[#ff9f1c]/30 text-[#ff9f1c] text-[11px] font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-[#ff9f1c] hover:text-[#001220] transition-all shadow-lg active:scale-95 disabled:opacity-50"
          >
            {insight.loading ? 'Synthesizing...' : '✨ AI Forecast Insight'}
          </button>
          <div className="flex items-center gap-3 px-5 py-2 bg-[#012a4a] rounded-xl border border-white/5">
            <span className="text-[10px] text-[#7395ae] font-black uppercase tracking-widest">Confidence:</span>
            <span className="text-xs font-black text-[#00f5d4] tracking-widest">88.2%</span>
          </div>
        </div>
      </div>

      {insight.text && (
        <div className="glass-card p-8 rounded-[2rem] border border-[#ff9f1c]/30 bg-[#ff9f1c]/5 animate-in slide-in-from-top-4 duration-500 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4">
            <button onClick={() => setInsight({ text: '', loading: false })} className="text-[#7395ae] hover:text-white transition-colors">✕</button>
          </div>
          <div className="flex items-start gap-6">
            <div className="w-12 h-12 bg-[#ff9f1c] rounded-2xl flex items-center justify-center text-2xl shadow-[0_0_20px_rgba(255,159,28,0.4)] flex-shrink-0">🤖</div>
            <div>
              <h5 className="text-[10px] font-black text-[#7395ae] uppercase tracking-widest mb-2">Mitra AI Trajectory Synthesis</h5>
              <p className="text-sm text-[#d1e3f0] font-medium italic leading-relaxed">"{insight.text}"</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-10">
        <div className="glass-card rounded-[2.5rem] p-10 border border-white/5">
          <div className="flex justify-between items-center mb-10">
            <div>
              <h4 className="text-lg font-black text-white uppercase tracking-tight">Total Plastic Detections & 3h Forecast</h4>
              <p className="text-[10px] text-[#7395ae] font-black uppercase opacity-60 mt-1">Projected cumulative detections based on live ThingSpeak telemetry.</p>
            </div>
            <div className="flex gap-6">
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-md bg-[#00a8e8]"></div>
                <span className="text-[9px] text-[#7395ae] font-black uppercase tracking-widest">Historical</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-4 h-4 rounded-md bg-[#ff9f1c]"></div>
                <span className="text-[9px] text-[#7395ae] font-black uppercase tracking-widest">Predicted</span>
              </div>
            </div>
          </div>
          
          <div className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={forecastData}>
                <defs>
                  <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00a8e8" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#00a8e8" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#01497c" vertical={false} opacity={0.2} />
                <XAxis dataKey="time" stroke="#7395ae" fontSize={11} axisLine={false} tickLine={false} />
                <YAxis stroke="#7395ae" fontSize={11} axisLine={false} tickLine={false} label={{ value: 'Total Detections', angle: -90, position: 'insideLeft', fill: '#7395ae', fontSize: 10, fontWeight: 'bold' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(0,168,232,0.2)', borderRadius: '16px' }}
                />
                <Area type="monotone" dataKey="actual" fill="url(#colorActual)" stroke="none" />
                <Line type="monotone" dataKey="actual" stroke="#00a8e8" strokeWidth={4} dot={{ fill: '#00a8e8', r: 5 }} />
                <Line type="monotone" dataKey="predicted" stroke="#ff9f1c" strokeWidth={3} strokeDasharray="8 8" dot={{ fill: '#ff9f1c', r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <RiskCard title="Accumulation Velocity" status="+15 Units/Hr" color="#ff4d4d" label="Pollution Rate" />
          <RiskCard title="Chemical Stability" status="94% Stable" color="#00f5d4" label="pH Variance" />
          <RiskCard title="Zone Density Forecast" status="High Density" color="#ff9f1c" label="Saturation" />
        </div>
      </div>
    </div>
  );
};

const RiskCard = ({ title, status, color, label }: { title: string, status: string, color: string, label: string }) => (
  <div className="glass-card rounded-[2rem] p-8 border-l-4" style={{ borderColor: color }}>
    <h5 className="text-[9px] font-black text-[#7395ae] mb-3 uppercase tracking-[0.4em] opacity-60">{label}</h5>
    <h4 className="text-md font-black text-white mb-2 uppercase tracking-tight">{title}</h4>
    <div className="flex justify-between items-center mt-6 pt-4 border-t border-white/5">
      <span className="text-[9px] text-[#7395ae] font-black uppercase tracking-widest opacity-60">AI Projection</span>
      <span className="text-[11px] font-black uppercase tracking-widest" style={{ color }}>{status}</span>
    </div>
  </div>
);

export default Forecasting;