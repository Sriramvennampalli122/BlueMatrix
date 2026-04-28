
export enum UserRole {
  RESEARCHER = 'RESEARCHER',
  AUTHORITY = 'AUTHORITY',
  ADMIN = 'ADMIN'
}

export interface SensorNode {
  id: string;
  name: string;
  status: 'active' | 'warning' | 'critical' | 'offline';
  battery: number;
  lat: number;
  lng: number;
  ph: number;
  detectionCount: number;
  lastSync: string;
  edgeLoad: number;
}

export interface DetectionEvent {
  id: string;
  nodeId: string;
  timestamp: string;
  confidence: number;
  particleSize: number; // in microns
  type: string;
  imageUrl: string;
}

export interface Alert {
  id: string;
  severity: 'low' | 'medium' | 'high';
  title: string;
  message: string;
  timestamp: string;
}

export interface PredictionZone {
  id: string;
  riskScore: number; // 0-100
  coordinates: [number, number][];
  next24hTrend: 'rising' | 'falling' | 'stable';
}
