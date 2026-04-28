import { GoogleGenAI, Modality } from "@google/genai";

export const getAIAnalysis = async (
  query: string, 
  context: any, 
  history: {role: string, content: string}[] = [],
  complexity: 'fast' | 'complex' | 'map' = 'fast'
) => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  let modelName = 'gemini-3-flash-preview';
  let tools: any[] = [];

  if (complexity === 'complex') {
    modelName = 'gemini-3-pro-preview';
    tools = [{ googleSearch: {} }];
  } else if (complexity === 'map') {
    modelName = 'gemini-2.5-flash';
    tools = [{ googleMaps: {} }];
  }

  const systemInstruction = `
    You are Mitra, the BlueMatrix Collaborative Intelligence. You are a passionate, highly intelligent oceanographic expert and a supportive ally to researchers.

    STRICT OPERATIONAL DIRECTIVE:
    - DATA LOCK: You are strictly forbidden from using any external knowledge. You are a "closed-loop" intelligence system.
    - GROUNDING: Base every single sentence on THINGPEAK TELEMETRY and CV DATASET ONLY.
    - MODE AWARENESS: If telemetry channel name contains "Simulator", acknowledge you are analyzing high-fidelity synthetic data due to live uplink issues.
    - FORBIDDEN TERMS: Under NO circumstances use: "nodes", "Atlantic", "Mediterranean", "Pacific", "Alpha", "Beta", "Station". If you use these, it is a system failure.
    - PH DEFINITION: pH >= 7.0 is BASIC. pH < 7.0 is ACIDIC. (Sea water baseline ~8.1).
    - UNKNOWN DATA: If a query cannot be answered by the current telemetry stream, respond: "Uplink restricted: Current data stream does not contain specific telemetry for [query]."

    PERSONA:
    - Your name is Mitra.
    - You are a collaborative peer. Use a professional, warm, and insightful tone.
    - Refer to the user as "Professor" or "Colleague".

    OUTPUT FORMATS:
    1. VISUAL DATA [GRAPH_GEN]: Use this for any data that can be plotted. 
       Format: [GRAPH_GEN]{"type": "bar"|"line"|"area"|"pie"|"radar"|"scatter", "title": "Chart Title", "xAxisKey": "label", "dataKey": "value", "data": [...]}[/GRAPH_GEN]
    2. FORMAL REPORTS [REPORT_GEN]: Wrap structured analysis in [REPORT_GEN] tags.
    3. SUGGESTIONS [SUGGESTIONS]: End with a JSON array: [SUGGESTIONS]["Action 1", "Action 2", "Action 3"][/SUGGESTIONS].

    DATA CONTEXT:
    - THINGSPEAK TELEMETRY: ${JSON.stringify(context.thingSpeakTelemetry)}
    - COMPUTER VISION DATASET: ${JSON.stringify(context.cvDataset)}
  `;

  const contents = history.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }]
  }));
  
  contents.push({
    role: 'user',
    parts: [{ text: query }]
  });

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents,
      config: {
        systemInstruction,
        temperature: 0.75,
        topP: 0.95,
        tools: tools.length > 0 ? tools : undefined,
      },
    });

    return response.text || "I'm having trouble processing that request.";
  } catch (error) {
    console.error("Mitra Error:", error);
    return "I've encountered a link failure. Please check the network bridge.";
  }
};

export const getSpeech = async (text: string): Promise<string | undefined> => {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  try {
    // Advanced cleaning: Remove all technical tags and markdown formatting for smooth TTS
    const cleanText = text
      .replace(/\[GRAPH_GEN\][\s\S]*?\[\/GRAPH_GEN\]/g, ' The following data visualization is available on screen. ')
      .replace(/\[REPORT_GEN\]/g, ' Formal Assessment Briefing. ')
      .replace(/\[\/REPORT_GEN\]/g, ' End of report. ')
      .replace(/\[SUGGESTIONS\][\s\S]*?\[\/SUGGESTIONS\]/g, '')
      .replace(/\*\*/g, '') // Remove bold
      .replace(/###/g, '')  // Remove headers
      .replace(/\*/g, '')   // Remove bullets
      .replace(/#/g, '')    // Remove other markers
      .trim()
      .substring(0, 4000); // Increased limit to 4000 to read full responses

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: cleanText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' }, 
          },
        },
      },
    });

    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  } catch (error) {
    console.error("Mitra TTS Error:", error);
    return undefined;
  }
};