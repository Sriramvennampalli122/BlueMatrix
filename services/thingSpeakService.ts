
export interface ThingSpeakFeed {
  created_at: string;
  entry_id: number;
  field1: string; // Moisture
  field2: string; // PH
  field3: string; // Distance
  field4: string; // Density
  field5: string; // Recyclability
  field6: string; // Environmental Impact
  field7: string; // Plastic Type
}

export interface ThingSpeakResponse {
  channel: {
    id: number;
    name: string;
    field1: string;
    field2: string;
    field3: string;
    field4: string;
    field5: string;
    field6: string;
    field7: string;
  };
  feeds: ThingSpeakFeed[];
}

const THINGSPEAK_URL = 'https://api.thingspeak.com/channels/3334380/feeds.json?api_key=31MSCXY8WBOO58Y1';

const generateSimulatedData = (): ThingSpeakResponse => {
  const now = new Date();
  const feeds: ThingSpeakFeed[] = Array.from({ length: 15 }).map((_, i) => {
    const time = new Date(now.getTime() - (15 - i) * 60000);
    return {
      created_at: time.toISOString(),
      entry_id: 1000 + i,
      field1: (45 + Math.random() * 5).toFixed(2), // Moisture
      field2: (8.05 + Math.random() * 0.1).toFixed(2), // PH (Stable basic)
      field3: (120 + Math.random() * 20).toFixed(2), // Distance
      field4: (1.2 + Math.random() * 0.4).toFixed(2), // Density
      field5: Math.random() > 0.5 ? "High" : "Medium", // Recyclability
      field6: Math.random() > 0.7 ? "Critical" : "Standard", // Impact
      field7: ["Polyethylene", "Polypropylene", "PET", "Nylon"][Math.floor(Math.random() * 4)] // Type
    };
  });

  return {
    channel: {
      id: 3334380,
      name: "BlueMatrix Live Surveillance (Simulator Mode)",
      field1: "Moisture",
      field2: "PH Level",
      field3: "Proximity",
      field4: "Density",
      field5: "Recyclability",
      field6: "Environmental Impact",
      field7: "Plastic Composition"
    },
    feeds
  };
};

export const fetchThingSpeakData = async (): Promise<ThingSpeakResponse | null> => {
  try {
    const response = await fetch(THINGSPEAK_URL, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
      mode: 'cors'
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    if (!data || !data.feeds || data.feeds.length === 0) {
      throw new Error('Invalid or empty data received');
    }
    return data;
  } catch (error) {
    console.warn('ThingSpeak Live Feed unreachable. Activating BlueMatrix Telemetry Simulator.', error);
    // Return high-fidelity simulated data as fallback
    return generateSimulatedData();
  }
};
