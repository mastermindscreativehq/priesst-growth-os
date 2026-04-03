export type PerformanceStatus = "win" | "average" | "flop";

export interface PerformanceMetrics {
  views:    number;
  likes:    number;
  comments: number;
  shares:   number;
  saves:    number;
}

export interface PerformanceResult {
  signalId:          string;
  platform:          string;
  metrics:           PerformanceMetrics;
  engagementRate:    number; // 0–1
  performanceScore:  number; // 0–100
  predictedVirality: number; // viralityScore from processor
  delta:             number; // actual - predicted
  status:            PerformanceStatus;
}

export interface LearningWeight {
  key:        string; // "${emotion}_${topic}"
  multiplier: number; // 0.5 – 1.5
  sampleSize: number; // how many results influenced this
}
