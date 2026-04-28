import { SensorNode, DetectionEvent, Alert, UserRole } from './types';

export const COLORS = {
  primary: '#00a8e8',      // Azure Blue
  complement: '#ff9f1c',   // Vivid Amber
  bg: '#001220',           // Midnight Navy
  surface: '#012a4a',      // Ocean Depth
  text: '#d1e3f0',         // Soft Ice
  textDim: '#7395ae',      // Slate Blue
  danger: '#ff4d4d',       // Alert Red
  warning: '#ff9f1c',      // Amber Warning
  success: '#00f5d4'       // Teal Success
};

export const MOCK_SENSORS: SensorNode[] = [
  { id: 'SN-001', name: 'Pacific North Node Alpha', status: 'active', battery: 92, lat: 45, lng: -130, ph: 8.1, detectionCount: 420, lastSync: '2024-05-20T10:30:00Z', edgeLoad: 12 },
  { id: 'SN-002', name: 'Great Barrier Reef Node 4', status: 'warning', battery: 45, lat: -18, lng: 147, ph: 7.9, detectionCount: 1250, lastSync: '2024-05-20T10:28:00Z', edgeLoad: 68 },
  { id: 'SN-003', name: 'Mediterranean Deep Echo', status: 'critical', battery: 12, lat: 35, lng: 18, ph: 8.2, detectionCount: 88, lastSync: '2024-05-20T09:15:00Z', edgeLoad: 5 },
  { id: 'SN-004', name: 'Atlantic Gyre Station', status: 'active', battery: 88, lat: 25, lng: -40, ph: 8.0, detectionCount: 3100, lastSync: '2024-05-20T10:31:00Z', edgeLoad: 25 },
];

export const MOCK_DETECTIONS: DetectionEvent[] = [
  { id: 'D-1', nodeId: 'SN-004', timestamp: '2024-05-20T10:25:00Z', confidence: 0.98, particleSize: 120, type: 'Polyethylene', imageUrl: 'https://picsum.photos/seed/micro1/400/300' },
  { id: 'D-2', nodeId: 'SN-004', timestamp: '2024-05-20T10:22:00Z', confidence: 0.94, particleSize: 45, type: 'Polypropylene', imageUrl: 'https://picsum.photos/seed/micro2/400/300' },
  { id: 'D-3', nodeId: 'SN-002', timestamp: '2024-05-20T10:15:00Z', confidence: 0.89, particleSize: 210, type: 'Nylon', imageUrl: 'https://picsum.photos/seed/micro3/400/300' },
  { id: 'D-4', nodeId: 'SN-001', timestamp: '2024-05-20T10:10:00Z', confidence: 0.92, particleSize: 15, type: 'Polystyrene', imageUrl: 'https://picsum.photos/seed/micro4/400/300' },
  { id: 'D-5', nodeId: 'SN-004', timestamp: '2024-05-20T10:05:00Z', confidence: 0.81, particleSize: 320, type: 'PET', imageUrl: 'https://picsum.photos/seed/micro5/400/300' },
];

export const DISTRIBUTION_DATA = [
  { name: 'Polyethylene', value: 450, color: '#00a8e8' },
  { name: 'Polypropylene', value: 300, color: '#0077b6' },
  { name: 'Nylon', value: 200, color: '#ff9f1c' },
  { name: 'Polystyrene', value: 150, color: '#fb8500' },
  { name: 'PET', value: 100, color: '#00f5d4' },
];

export const REGIONAL_PERFORMANCE = [
  { subject: 'Connectivity', Alpha: 120, Beta: 110, fullMark: 150 },
  { subject: 'Edge Speed', Alpha: 98, Beta: 130, fullMark: 150 },
  { subject: 'Detection Accuracy', Alpha: 86, Beta: 130, fullMark: 150 },
  { subject: 'Energy Efficiency', Alpha: 99, Beta: 100, fullMark: 150 },
  { subject: 'Maintenance Needs', Alpha: 85, Beta: 90, fullMark: 150 },
];

export const MOCK_ALERTS: Alert[] = [
  { id: 'A-1', severity: 'high', title: 'Pollution Spike Detected', message: 'Sensor SN-002 reporting 300% increase in microplastic density over baseline.', timestamp: '2024-05-20T10:00:00Z' },
  { id: 'A-2', severity: 'medium', title: 'Low Battery Alert', message: 'Sensor SN-003 critically low at 12%. Immediate maintenance required.', timestamp: '2024-05-20T09:45:00Z' },
];

// Computer Vision Dataset Analysis (Simulated from Microplastic CV Dataset)
export const MICROPLASTIC_CV_DATA = [
  { type: 'Fragment', count: 1240, avgConfidence: 0.96, avgSize: 150 },
  { type: 'Fiber', count: 850, avgConfidence: 0.92, avgSize: 450 },
  { type: 'Pellet', count: 420, avgConfidence: 0.98, avgSize: 2100 },
  { type: 'Film', count: 310, avgConfidence: 0.89, avgSize: 800 },
  { type: 'Bead', count: 180, avgConfidence: 0.94, avgSize: 50 },
];

export const CV_SIZE_DISTRIBUTION = [
  { range: '0-50μm', count: 450 },
  { range: '50-100μm', count: 820 },
  { range: '100-500μm', count: 1240 },
  { range: '500-1000μm', count: 680 },
  { range: '>1000μm', count: 320 },
];
