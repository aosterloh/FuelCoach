export interface UserProfile {
  uid: string;
  nickname: string;
  weight: number; // kg
  height: number; // cm
  birthYear: number;
  activityLevel: number; // Calculated multiplier
  lifestyle: string;
  activityHours: number;
  dietaryRestriction: string;
  location: string;
  goalWeight: number;
  dailyCalorieTarget: number;
  plan: 'Sustainable' | 'Aggressive' | 'Performance';
  theme?: 'light' | 'dark';
  weightUnit: 'kg' | 'lbs';
  heightUnit: 'cm' | 'ft';
  startDate: string; // YYYY-MM-DD
  weightHistory: { date: string; weight: number }[];
  streak: number;
  lastLogDate: string; // YYYY-MM-DD
  badges: string[];
  fastingConfig?: {
    enabled: boolean;
    window: string; // e.g. "16:8"
    startTime?: string; // ISO string
  };
  sugarConfig?: {
    enabled: boolean;
    target: number; // grams
    warningEnabled: boolean;
  };
}

export interface FoodLog {
  id?: string;
  userId: string;
  date: string; // YYYY-MM-DD
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  sugar: number; // grams
  description: string;
  imageUrl?: string;
  timestamp: string;
  isFavorite?: boolean;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}
