export enum AppMode {
  PRESCRIBER = 'PRESCRIBER',
  TUTOR = 'TUTOR',
  WIZFEED = 'WIZFEED',
  SETTINGS = 'SETTINGS',
  RX_BUILDER = 'RX_BUILDER'
}

export enum Region {
  HARARE = 'Harare',
  BULAWAYO = 'Bulawayo',
  MANICALAND = 'Manicaland',
  MASH_CENTRAL = 'Mashonaland Central',
  MASH_EAST = 'Mashonaland East',
  MASH_WEST = 'Mashonaland West',
  MASVINGO = 'Masvingo',
  MAT_NORTH = 'Matabeleland North',
  MAT_SOUTH = 'Matabeleland South',
  MIDLANDS = 'Midlands'
}

export enum Gender {
  MALE = 'Male',
  FEMALE = 'Female'
}

export interface PatientData {
  age: string;
  weight: string;
  gender: Gender;
  region: Region;
  allergies: string;
  currentMedications: string;
  resistancePatterns?: string;
  history: string;
  pregnancyStatus?: string;
  proposedTreatment?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  isError?: boolean;
}

export interface PrescriptionResponse {
  markdown: string;
  disclaimer: string;
}

export interface NewsItem {
  id: string;
  title: string;
  category: 'EDLIZ UPDATE' | 'MCAZ ALERT' | 'SUPPLY CHAIN' | 'EPIDEMIOLOGY' | 'NEW DRUG';
  content: string;
  date: string;
  impactLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  sourceUrl?: string;
  sourceName?: string;
}