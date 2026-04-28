import React, { useRef, useState } from 'react';
import { MOCK_SENSORS, MOCK_ALERTS, MOCK_DETECTIONS, COLORS, MICROPLASTIC_CV_DATA } from '../constants';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ThingSpeakResponse } from '../services/thingSpeakService';
import { getAIAnalysis } from '../services/geminiService';

interface DashboardProps {
  thingSpeakData: ThingSpeakResponse | null;
}

const Dashboard: React.FC<DashboardProps> = ({ thingSpeakData }) => {
  const [aiInsight, setAiInsight] = useState({ text: '', loading: false });
  // Keep ref for future map mounting
  const mapRef = useRef<HTMLDivElement>(null);

  const generateAIInsight = async () => {
    if (!thingSpeakData) return;
    setAiInsight({ text: '', loading: true });
    
    const latestFeeds = thingSpeakData.feeds.slice(-10);
    const prompt = `Analyze the following real-time ThingSpeak telemetry: ${JSON.stringify(latestFeeds)}. 
    Provide a concise, high-level oceanographic assessment focusing on pH stability and moisture trends. 
    Limit to 50 words. Use a professional tone.`;

    try {
      const result = await getAIAnalysis(prompt, { thingSpeakTelemetry: thingSpeakData }, [], 'fast');
      setAiInsight({ text: result, loading: false });
    } catch (error) {
      setAiInsight({ text: "Telemetry link unstable. Unable to synthesize insight.", loading: false });
    }
  };

  const chartData = [
    { time: '00:00', detections: 120 },
    { time: '04:00', detections: 180 },
    { time: '08:00', detections: 450 },
    { time: '12:00', detections: 320 },
    { time: '16:00', detections: 600 },
    { time: '20:00', detections: 520 },
    { time: '24:00', detections: 380 },
  ];

  const latestFeed = thingSpeakData?.feeds[thingSpeakData.feeds.length - 1];
  const rawPh = latestFeed ? parseFloat(latestFeed.field2) : 8.04;
  const phValue = rawPh.toFixed(2);
  const phStatus = rawPh < 7.0 ? "ACIDIC" : "BASIC";
  const phColor = rawPh < 7.0 ? "#ff4d4d" : "#00f5d4";
  
  const moistureValue = latestFeed ? latestFeed.field1 : "N/A";
  const distanceValue = latestFeed ? latestFeed.field3 : "N/A";

  const thingSpeakChartData = thingSpeakData?.feeds.slice(-10).map(f => ({
    time: new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    moisture: parseFloat(f.field1),
    ph: parseFloat(f.field2),
    distance: parseFloat(f.field3)
  })) || [];

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <StatCard title="Moisture Level" value={moistureValue} label="HUMID" subValue="REAL-TIME" />
        <StatCard title="Distance" value={distanceValue} label="PROX" subValue="CM" />
        <StatCard 
          title="Ocean pH (Live)" 
          value={phValue} 
          label="CHEM" 
          subValue={phStatus} 
          customColor={phColor}
        />
      </div>

      {/* ThingSpeak Real-Time Analysis */}
      {thingSpeakData && (
        <div className="glass-card rounded-[2.5rem] p-10 border border-[#ff9f1c]/20 bg-[#ff9f1c]/5">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-[0.4em]">ThingSpeak Live Feed</h3>
              <p className="text-[10px] text-[#7395ae] font-black uppercase tracking-widest mt-1">Channel: {thingSpeakData.channel.name}</p>
            </div>
            <div className="flex gap-4">
              <button 
                onClick={generateAIInsight}
                disabled={aiInsight.loading}
                className="px-5 py-2 bg-[#00a8e8]/10 border border-[#00a8e8]/30 text-[#00a8e8] text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-[#00a8e8] hover:text-[#001220] transition-all disabled:opacity-50"
              >
                {aiInsight.loading ? 'Analyzing...' : '✨ AI Insight'}
              </button>
              <div className="px-4 py-2 bg-black/40 rounded-xl border border-white/5">
                <span className="text-[9px] text-[#7395ae] font-black uppercase block mb-1">Last Entry ID</span>
                <span className="text-sm font-black text-[#ff9f1c]">{thingSpeakData.channel.last_entry_id}</span>
              </div>
            </div>
          </div>
          
          {aiInsight.text && (
            <div className="mb-8 p-6 bg-[#00a8e8]/5 border border-[#00a8e8]/20 rounded-2xl animate-in fade-in slide-in-from-top-2 duration-500">
              <div className="flex gap-4 items-start">
                <div className="w-8 h-8 bg-[#00a8e8] rounded-lg flex items-center justify-center text-sm shadow-[0_0_15px_rgba(0,168,232,0.3)] flex-shrink-0">🤖</div>
                <div>
                  <h5 className="text-[9px] font-black text-[#00a8e8] uppercase tracking-widest mb-1">Mitra Live Synthesis</h5>
                  <p className="text-xs text-[#d1e3f0] leading-relaxed italic">"{aiInsight.text}"</p>
                </div>
              </div>
            </div>
          )}
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="h-[250px]">
              <h4 className="text-[10px] font-black text-[#7395ae] uppercase tracking-widest mb-4">Moisture & pH Trends</h4>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={thingSpeakChartData}>
                  <defs>
                    <linearGradient id="colorMoisture" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00a8e8" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00a8e8" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPh" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00f5d4" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#00f5d4" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#01497c" vertical={false} opacity={0.1} />
                  <XAxis dataKey="time" stroke="#7395ae" fontSize={8} axisLine={false} tickLine={false} />
                  <YAxis stroke="#7395ae" fontSize={8} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(0,168,232,0.2)', borderRadius: '12px' }}
                  />
                  <Area type="monotone" dataKey="moisture" stroke="#00a8e8" fillOpacity={1} fill="url(#colorMoisture)" strokeWidth={2} />
                  <Area type="monotone" dataKey="ph" stroke="#00f5d4" fillOpacity={1} fill="url(#colorPh)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-4">
              <h4 className="text-[10px] font-black text-[#7395ae] uppercase tracking-widest mb-4">Latest Detections (ThingSpeak)</h4>
              <div className="grid grid-cols-1 gap-4">
                {thingSpeakData.feeds.slice(-3).reverse().map(feed => (
                  <div key={feed.entry_id} className="p-4 rounded-2xl bg-black/20 border border-white/5 flex justify-between items-center">
                    <div>
                      <span className="text-[11px] font-black text-white uppercase block">{feed.field7 || "Unknown Plastic"}</span>
                      <span className="text-[9px] text-[#7395ae] font-black uppercase">Impact: {feed.field6}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-black text-[#ff9f1c] block">{feed.field4} g/cm³</span>
                      <span className="text-[9px] text-[#00f5d4] font-black uppercase">{feed.field5} Recyclability</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Computer Vision Dataset Analysis Summary */}
      <div className="glass-card rounded-[2.5rem] p-10 border border-[#00a8e8]/20 bg-[#00a8e8]/5">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-[0.4em]">CV Dataset Analysis</h3>
          </div>
          <div className="flex gap-4">
            <div className="px-4 py-2 bg-black/40 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#7395ae] font-black uppercase block mb-1">Total Samples</span>
              <span className="text-sm font-black text-[#00a8e8]">3,000+</span>
            </div>
            <div className="px-4 py-2 bg-black/40 rounded-xl border border-white/5">
              <span className="text-[9px] text-[#7395ae] font-black uppercase block mb-1">Avg Confidence</span>
              <span className="text-sm font-black text-[#ff9f1c]">93.8%</span>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
          {MICROPLASTIC_CV_DATA.map((item, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-black/20 border border-white/5 hover:border-[#00a8e8]/30 transition-all">
              <span className="text-[9px] text-[#7395ae] font-black uppercase block mb-2">{item.type}</span>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-black text-white">{item.count}</span>
                <span className="text-[9px] text-[#00f5d4] font-black">{(item.avgConfidence * 100).toFixed(0)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface StatCardProps {
  title: string;
  value: string;
  label: string;
  subValue: string;
  customColor?: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, label, subValue, customColor }) => (
  <div className="glass-card rounded-[2rem] p-8 border-b-4 border-[#00a8e8]/30 hover:shadow-[0_15px_40px_rgba(0,0,0,0.5)] transition-all group">
    <div className="flex justify-between items-start mb-6">
      <span className="text-[10px] font-black text-[#00a8e8] tracking-[0.4em] uppercase opacity-70 group-hover:opacity-100 transition-opacity">{label}</span>
      <div className="w-10 h-10 rounded-xl bg-[#00a8e8]/10 border border-[#00a8e8]/20 flex items-center justify-center shadow-inner">
        <div className="w-3 h-3 bg-[#ff9f1c] rounded-full shadow-[0_0_10px_#ff9f1c]"></div>
      </div>
    </div>
    <p className="text-[#7395ae] text-[11px] font-black uppercase tracking-[0.2em] mb-2 opacity-80">{title}</p>
    <div className="flex items-baseline gap-3">
      <h4 className="text-4xl font-black text-white tracking-tight">{value}</h4>
      <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: customColor || '#00f5d4' }}>{subValue}</span>
    </div>
  </div>
);

export default Dashboard;