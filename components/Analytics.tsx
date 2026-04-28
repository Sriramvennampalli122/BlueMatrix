
import React, { useState } from 'react';
import { 
  PieChart, Pie, Cell, 
  BarChart, Bar, 
  AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, 
  ResponsiveContainer, 
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ScatterChart, Scatter, ZAxis, ReferenceLine,
  LineChart, Line, ComposedChart
} from 'recharts';
import { DISTRIBUTION_DATA, REGIONAL_PERFORMANCE, MOCK_DETECTIONS, MOCK_SENSORS, COLORS, MICROPLASTIC_CV_DATA, CV_SIZE_DISTRIBUTION } from '../constants';
import { getAIAnalysis } from '../services/geminiService';
import { ThingSpeakResponse } from '../services/thingSpeakService';

// Ultra-High Contrast Neon Palette for Deep Ocean Background
const CHART_COLORS = [
  '#00F5D4', // Neon Teal (Primary)
  '#FF9F1C', // Neon Orange (Secondary)
  '#CCFF33', // Neon Lime (High Vis)
  '#FF006E', // Hot Pink (Alert)
  '#4CC9F0', // Electric Sky
  '#E0AAFF', // Bright Lavender
  '#FFD166', // Solar Yellow
];

interface AnalyticsProps {
  thingSpeakData: ThingSpeakResponse | null;
}

const Analytics: React.FC<AnalyticsProps> = ({ thingSpeakData }) => {
  const [insights, setInsights] = useState<{ [key: string]: { text: string; loading: boolean } }>({
    livePolymer: { text: '', loading: false },
    liveCorrelation: { text: '', loading: false },
    liveImpact: { text: '', loading: false },
    liveTemporal: { text: '', loading: false },
    liveDensityFreq: { text: '', loading: false },
    liveForecast: { text: '', loading: false },
    cvMorphology: { text: '', loading: false },
    cvSize: { text: '', loading: false },
    cvSizeByType: { text: '', loading: false },
    cvConfidence: { text: '', loading: false },
  });

  const livePolymerData = thingSpeakData ? Object.entries(
    thingSpeakData.feeds.reduce((acc: any, feed) => {
      const type = feed.field7 || 'Unknown';
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value })) : [];

  const liveCorrelationData = thingSpeakData?.feeds.map(f => ({
    x: parseFloat(f.field4), // Density
    y: parseFloat(f.field2), // PH
    name: f.field7,
    z: parseFloat(f.field1) // Moisture for bubble size
  })) || [];

  const liveImpactData = thingSpeakData ? Object.entries(
    thingSpeakData.feeds.reduce((acc: any, feed) => {
      const impact = feed.field6 || 'Unknown';
      acc[impact] = (acc[impact] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value })) : [];

  const liveTemporalData = thingSpeakData?.feeds.map(f => ({
    time: new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    moisture: parseFloat(f.field1),
    ph: parseFloat(f.field2)
  })) || [];

  const liveDensityFreqData = thingSpeakData ? (() => {
    const bins: { [key: string]: number } = {
      '0.8-1.0': 0,
      '1.0-1.2': 0,
      '1.2-1.4': 0,
      '1.4+': 0
    };
    thingSpeakData.feeds.forEach(f => {
      const d = parseFloat(f.field4);
      if (d < 1.0) bins['0.8-1.0']++;
      else if (d < 1.2) bins['1.0-1.2']++;
      else if (d < 1.4) bins['1.2-1.4']++;
      else bins['1.4+']++;
    });
    return Object.entries(bins).map(([range, count]) => ({ range, count }));
  })() : [];

  const liveForecastData = thingSpeakData ? (() => {
    const feeds = thingSpeakData.feeds || [];
    const historicalFeeds = feeds.slice(-5);
    const lastValue = historicalFeeds.length > 0 ? parseFloat(historicalFeeds[historicalFeeds.length - 1].field2) : 7.0;
    
    return [
      ...historicalFeeds.map((f) => ({
        time: new Date(f.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actual: parseFloat(f.field2),
        predicted: parseFloat(f.field2)
      })),
      { time: 'Next +1h', actual: null, predicted: lastValue + 0.05 },
      { time: 'Next +2h', actual: null, predicted: lastValue + 0.12 },
      { time: 'Next +3h', actual: null, predicted: lastValue + 0.08 },
    ];
  })() : [];

  const CustomScatterTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#012a4a]/95 border border-[#ff9f1c]/30 p-4 rounded-xl shadow-xl backdrop-blur-md min-w-[150px]">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-white/10">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: data.fill || '#00F5D4' }}></div>
            <p className="text-[11px] font-black text-white uppercase tracking-widest">{data.name}</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[10px] text-[#7395ae] uppercase font-bold tracking-wider">Density:</span>
              <span className="text-[10px] font-mono font-black text-[#00F5D4]">{data.x} g/cm³</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[10px] text-[#7395ae] uppercase font-bold tracking-wider">pH:</span>
              <span className="text-[10px] font-mono font-black text-[#ff9f1c]">{data.y.toFixed(1)}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  const generateInsight = async (key: string, chartTitle: string, data: any) => {
    setInsights(prev => ({ ...prev, [key]: { ...prev[key], loading: true } }));
    
    const prompt = `Analyze this chart data for the "${chartTitle}" visualization: ${JSON.stringify(data)}. 
    Provide 2-3 high-level tactical insights regarding environmental impact or sensor performance. Keep it concise (max 60 words). 
    Do not use introductory filler.`;

    const result = await getAIAnalysis(prompt, { chartData: data }, [], 'fast');
    
    setInsights(prev => ({ 
      ...prev, 
      [key]: { text: result, loading: false } 
    }));
  };

  const InsightOverlay = ({ keyId, chartTitle, data }: { keyId: string, chartTitle: string, data: any }) => {
    const insight = insights[keyId];
    if (insight?.loading) {
      return (
        <div className="absolute inset-0 z-20 bg-[#001220]/80 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500 rounded-[2.5rem]">
          <div className="w-12 h-12 border-2 border-[#00a8e8]/20 border-t-[#ff9f1c] rounded-full animate-spin mb-4"></div>
          <p className="text-[10px] font-black text-[#ff9f1c] uppercase tracking-[0.3em]">Synthesizing Insights...</p>
        </div>
      );
    }
    if (insight?.text) {
      return (
        <div className="absolute inset-0 z-20 bg-[#012a4a]/95 backdrop-blur-xl border border-[#ff9f1c]/30 p-8 flex flex-col animate-in slide-in-from-bottom-4 duration-500 rounded-[2.5rem]">
          <div className="flex justify-between items-start mb-6">
             <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-[#ff9f1c] rounded-lg flex items-center justify-center text-lg shadow-[0_0_15px_rgba(255,159,28,0.4)]">🤖</div>
                <h5 className="text-[10px] font-black text-[#d1e3f0] uppercase tracking-widest">Cloud AI Synthesis</h5>
             </div>
             <button 
               onClick={() => setInsights(prev => ({ ...prev, [keyId]: { text: '', loading: false } }))}
               className="text-[#7395ae] hover:text-[#ff4d4d] transition-colors text-xs p-1"
             >✕</button>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <p className="text-[11px] leading-relaxed text-[#d1e3f0] font-medium italic">"{insight.text}"</p>
          </div>
          <div className="mt-6 pt-4 border-t border-white/5 flex gap-3">
             <button className="flex-1 py-2 bg-[#ff9f1c]/10 border border-[#ff9f1c]/30 text-[#ff9f1c] text-[9px] font-black uppercase tracking-widest rounded-lg hover:bg-[#ff9f1c]/20 transition-all">Export Logic</button>
             <button className="flex-1 py-2 bg-white/5 border border-white/10 text-[#7395ae] text-[9px] font-black uppercase tracking-widest rounded-lg hover:text-[#d1e3f0] transition-all">Flag Data</button>
          </div>
        </div>
      );
    }
    return null;
  };

  const handleExport = () => {
    if (!thingSpeakData || !thingSpeakData.feeds.length) return;

    const headers = ['Timestamp', 'Entry ID', 'Moisture', 'pH', 'Distance', 'Density', 'Recyclability', 'Impact', 'Plastic Type'];
    const csvRows = [
      headers.join(','),
      ...thingSpeakData.feeds.map(feed => [
        feed.created_at,
        feed.entry_id,
        feed.field1,
        feed.field2,
        feed.field3,
        feed.field4,
        feed.field5,
        feed.field6,
        feed.field7
      ].join(','))
    ];

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `BlueMatrix_Telemetry_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-10 pb-20 relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h3 className="text-3xl font-black text-[#d1e3f0] tracking-tight uppercase">Environmental Analytics</h3>
          <p className="text-[11px] text-[#7395ae] font-bold uppercase tracking-[0.2em] mt-1 opacity-60">ThingSpeak Live Feed & CV Intelligence</p>
        </div>
        <button 
          onClick={handleExport}
          className="px-6 py-3 bg-[#00F5D4]/10 border border-[#00F5D4]/30 text-[#00F5D4] text-[11px] font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-[#00F5D4] hover:text-[#001220] transition-all shadow-lg active:scale-95 flex items-center gap-3"
        >
          <span>📥</span> Download Telemetry (CSV)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* ThingSpeak Live Analytics Hub */}
        {thingSpeakData && (
          <div className="lg:col-span-2">
            <div className="flex items-center gap-4 mb-10">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#ff9f1c]/30 to-transparent"></div>
              <h4 className="text-[10px] font-black text-[#ff9f1c] uppercase tracking-[0.5em] whitespace-nowrap">ThingSpeak Live Analytics Hub</h4>
              <div className="h-px flex-1 bg-gradient-to-r from-[#ff9f1c]/30 via-transparent to-transparent"></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#ff9f1c]/20 bg-[#ff9f1c]/5">
                <InsightOverlay keyId="livePolymer" chartTitle="Live Polymer Composition" data={livePolymerData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Live Polymer Distribution</h4>
                  <button 
                    onClick={() => generateInsight('livePolymer', 'Live Polymer Composition', livePolymerData)}
                    className="px-4 py-2 bg-[#ff9f1c]/10 border border-[#ff9f1c]/30 text-[#ff9f1c] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#ff9f1c] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={livePolymerData}
                        cx="50%"
                        cy="50%"
                        innerRadius={70}
                        outerRadius={110}
                        paddingAngle={6}
                        dataKey="value"
                        stroke="none"
                      >
                        {livePolymerData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(255,159,28,0.2)', borderRadius: '12px' }} />
                      <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: '9px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#00F5D4]/20 bg-[#00F5D4]/5">
                <InsightOverlay keyId="liveCorrelation" chartTitle="Density vs pH Correlation" data={liveCorrelationData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Density vs pH Correlation (Live)</h4>
                  <button 
                    onClick={() => generateInsight('liveCorrelation', 'Density vs pH Correlation', liveCorrelationData)}
                    className="px-4 py-2 bg-[#00F5D4]/10 border border-[#00F5D4]/30 text-[#00F5D4] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#00F5D4] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 30, bottom: 40, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.3} vertical={false} />
                      <XAxis 
                        type="number" 
                        dataKey="x" 
                        name="Density" 
                        unit="g/cm³" 
                        stroke="#7395ae" 
                        fontSize={10} 
                        axisLine={false} 
                        tickLine={false} 
                        domain={['auto', 'auto']}
                        label={{ value: 'Density (g/cm³)', position: 'insideBottom', offset: -25, fill: '#7395ae', fontSize: 10, fontWeight: 'bold' }} 
                      />
                      <YAxis 
                        type="number" 
                        dataKey="y" 
                        name="pH" 
                        stroke="#7395ae" 
                        fontSize={10} 
                        axisLine={false} 
                        tickLine={false} 
                        domain={[0, 14]}
                        label={{ value: 'pH Level', angle: -90, position: 'insideLeft', fill: '#7395ae', fontSize: 10, fontWeight: 'bold' }}
                      />
                      <ZAxis type="number" dataKey="z" range={[50, 400]} />
                      <Tooltip content={<CustomScatterTooltip />} cursor={{ strokeDasharray: '3 3', stroke: '#ffffff30' }} />
                      <Scatter name="Live Feeds" data={liveCorrelationData}>
                        {liveCorrelationData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#CCFF33]/20 bg-[#CCFF33]/5">
                <InsightOverlay keyId="liveImpact" chartTitle="Environmental Impact Analysis" data={liveImpactData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Environmental Impact Analysis (Live)</h4>
                  <button 
                    onClick={() => generateInsight('liveImpact', 'Environmental Impact Analysis', liveImpactData)}
                    className="px-4 py-2 bg-[#CCFF33]/10 border border-[#CCFF33]/30 text-[#CCFF33] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#CCFF33] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={liveImpactData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                      <XAxis dataKey="name" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(204,255,51,0.2)', borderRadius: '12px' }} />
                      <Bar dataKey="value" name="Impact Count" fill="#CCFF33" radius={[6, 6, 0, 0]}>
                        {liveImpactData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 3) % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#FF006E]/20 bg-[#FF006E]/5">
                <InsightOverlay keyId="liveTemporal" chartTitle="Moisture & pH Temporal Sync" data={liveTemporalData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Moisture & pH Temporal Sync (Live)</h4>
                  <button 
                    onClick={() => generateInsight('liveTemporal', 'Moisture & pH Temporal Sync', liveTemporalData)}
                    className="px-4 py-2 bg-[#FF006E]/10 border border-[#FF006E]/30 text-[#FF006E] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#FF006E] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={liveTemporalData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                      <XAxis dataKey="time" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="left" stroke="#00F5D4" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="right" orientation="right" stroke="#FF9F1C" fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(255,0,110,0.2)', borderRadius: '12px' }} />
                      <Legend verticalAlign="top" height={36}/>
                      <Line yAxisId="left" type="monotone" dataKey="moisture" stroke="#00F5D4" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                      <Line yAxisId="right" type="monotone" dataKey="ph" stroke="#FF9F1C" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-2 glass-card rounded-[2.5rem] p-10 relative border border-[#4CC9F0]/20 bg-[#4CC9F0]/5">
                <InsightOverlay keyId="liveDensityFreq" chartTitle="Density Frequency Matrix" data={liveDensityFreqData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Density Frequency Matrix (Live)</h4>
                  <button 
                    onClick={() => generateInsight('liveDensityFreq', 'Density Frequency Matrix', liveDensityFreqData)}
                    className="px-4 py-2 bg-[#4CC9F0]/10 border border-[#4CC9F0]/30 text-[#4CC9F0] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#4CC9F0] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={liveDensityFreqData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                      <XAxis dataKey="range" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(76,201,240,0.2)', borderRadius: '12px' }} />
                      <Bar dataKey="count" name="Frequency" fill="#4CC9F0" radius={[6, 6, 0, 0]}>
                        {liveDensityFreqData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 4) % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-2 glass-card rounded-[2.5rem] p-10 relative border border-[#ff9f1c]/20 bg-[#ff9f1c]/5">
                <InsightOverlay keyId="liveForecast" chartTitle="Predictive pH Levels" data={liveForecastData} />
                <div className="flex justify-between items-start mb-8">
                  <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Predictive pH Levels (Live Forecast)</h4>
                  <button 
                    onClick={() => generateInsight('liveForecast', 'Predictive pH Levels', liveForecastData)}
                    className="px-4 py-2 bg-[#ff9f1c]/10 border border-[#ff9f1c]/30 text-[#ff9f1c] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#ff9f1c] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                  >
                    ✨ AI Insight
                  </button>
                </div>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={liveForecastData}>
                      <defs>
                        <linearGradient id="colorActualAnalytic" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ff9f1c" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#ff9f1c" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#01497c" vertical={false} opacity={0.2} />
                      <XAxis dataKey="time" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                      <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} domain={[0, 14]} label={{ value: 'pH Level', angle: -90, position: 'insideLeft', fill: '#7395ae', fontSize: 10 }} />
                      <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(255,159,28,0.2)', borderRadius: '12px' }} />
                      <Area type="monotone" dataKey="actual" fill="url(#colorActualAnalytic)" stroke="none" />
                      <Line type="monotone" dataKey="actual" stroke="#ff9f1c" strokeWidth={3} dot={{ fill: '#ff9f1c', r: 4 }} />
                      <Line type="monotone" dataKey="predicted" stroke="#00f5d4" strokeWidth={2} strokeDasharray="5 5" dot={{ fill: '#00f5d4', r: 3 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CV Dataset Specific Analytics */}
        <div className="lg:col-span-2 mt-10">
          <div className="flex items-center gap-4 mb-8">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#00a8e8]/30 to-transparent"></div>
            <h4 className="text-[10px] font-black text-[#00a8e8] uppercase tracking-[0.5em] whitespace-nowrap">Computer Vision Dataset Insights</h4>
            <div className="h-px flex-1 bg-gradient-to-r from-[#00a8e8]/30 via-transparent to-transparent"></div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#00a8e8]/20 bg-[#00a8e8]/5">
              <InsightOverlay keyId="cvMorphology" chartTitle="Morphology Distribution" data={MICROPLASTIC_CV_DATA} />
              <div className="flex justify-between items-start mb-8">
                <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Morphology Distribution (CV)</h4>
                <button 
                  onClick={() => generateInsight('cvMorphology', 'Morphology Distribution', MICROPLASTIC_CV_DATA)}
                  className="px-4 py-2 bg-[#00a8e8]/10 border border-[#00a8e8]/30 text-[#00a8e8] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#00a8e8] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                >
                  ✨ AI Insight
                </button>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={MICROPLASTIC_CV_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                    <XAxis dataKey="type" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                    <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(0,168,232,0.2)', borderRadius: '12px' }} />
                    <Bar dataKey="count" name="Sample Count" fill="#00f5d4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-[2.5rem] p-10 relative border border-[#ff9f1c]/20 bg-[#ff9f1c]/5">
              <InsightOverlay keyId="cvSize" chartTitle="Size Range Analysis" data={CV_SIZE_DISTRIBUTION} />
              <div className="flex justify-between items-start mb-8">
                <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Size Range Analysis (CV)</h4>
                <button 
                  onClick={() => generateInsight('cvSize', 'Size Range Analysis', CV_SIZE_DISTRIBUTION)}
                  className="px-4 py-2 bg-[#ff9f1c]/10 border border-[#ff9f1c]/30 text-[#ff9f1c] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#ff9f1c] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                >
                  ✨ AI Insight
                </button>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={CV_SIZE_DISTRIBUTION}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={5}
                      dataKey="count"
                      nameKey="range"
                    >
                      {CV_SIZE_DISTRIBUTION.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 2) % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(0,168,232,0.2)', borderRadius: '12px' }} />
                    <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: '9px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 glass-card rounded-[2.5rem] p-10 relative border border-[#00F5D4]/20 bg-[#00F5D4]/5">
              <InsightOverlay keyId="cvSizeByType" chartTitle="Avg Size by Type" data={MICROPLASTIC_CV_DATA} />
              <div className="flex justify-between items-start mb-8">
                <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Average Particle Size by Type (CV)</h4>
                <button 
                  onClick={() => generateInsight('cvSizeByType', 'Avg Size by Type', MICROPLASTIC_CV_DATA)}
                  className="px-4 py-2 bg-[#00a8e8]/10 border border-[#00a8e8]/30 text-[#00a8e8] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#00a8e8] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                >
                  ✨ AI Insight
                </button>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={MICROPLASTIC_CV_DATA} margin={{ top: 20, right: 30, left: 20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                    <XAxis dataKey="type" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                    <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} label={{ value: 'Size (μm)', angle: -90, position: 'insideLeft', fill: '#7395ae', fontSize: 10 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(0,168,232,0.2)', borderRadius: '12px' }} />
                    <Bar dataKey="avgSize" name="Avg Size (μm)" fill="#4CC9F0" radius={[6, 6, 0, 0]}>
                      {MICROPLASTIC_CV_DATA.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 4) % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 glass-card rounded-[2.5rem] p-10 relative border border-[#FF006E]/20 bg-[#FF006E]/5">
              <InsightOverlay keyId="cvConfidence" chartTitle="Detection Confidence" data={MICROPLASTIC_CV_DATA} />
              <div className="flex justify-between items-start mb-8">
                <h4 className="text-[11px] font-black text-white uppercase tracking-[0.3em]">Detection Confidence by Morphology (CV)</h4>
                <button 
                  onClick={() => generateInsight('cvConfidence', 'Detection Confidence', MICROPLASTIC_CV_DATA)}
                  className="px-4 py-2 bg-[#00a8e8]/10 border border-[#00a8e8]/30 text-[#00a8e8] text-[9px] font-black uppercase tracking-[0.2em] rounded-full hover:bg-[#00a8e8] hover:text-[#001220] transition-all shadow-lg active:scale-95"
                >
                  ✨ AI Insight
                </button>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={MICROPLASTIC_CV_DATA} margin={{ top: 20, right: 30, left: 20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorConf" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FF006E" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#FF006E" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#01497c" opacity={0.2} vertical={false} />
                    <XAxis dataKey="type" stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} />
                    <YAxis stroke="#7395ae" fontSize={10} axisLine={false} tickLine={false} domain={[0.8, 1]} tickFormatter={(val) => `${(val * 100).toFixed(0)}%`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#012a4a', border: '1px solid rgba(255,0,110,0.2)', borderRadius: '12px' }}
                      formatter={(val: number) => [`${(val * 100).toFixed(1)}%`, 'Confidence']}
                    />
                    <Area type="monotone" dataKey="avgConfidence" stroke="#FF006E" fillOpacity={1} fill="url(#colorConf)" strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
