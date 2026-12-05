export type AdviceStatus = "pending" | "ready" | "failed";
export type DiscomfortLevel = 1 | 2 | 3 | 4 | 5;

export interface AdviceItem {
  id: string;
  text: string;
  completed: boolean;
  unable: boolean;
}

export interface SymptomInput {
  symptoms: string;
  discomfort: DiscomfortLevel;
  note?: string;
}

export interface HealthLog extends Omit<SymptomInput, "discomfort"> {
  discomfort?: DiscomfortLevel;
  id: string;
  createdAt: string;
  advice: AdviceItem[];
  adviceStatus: AdviceStatus;
}

export type AdviceRequest = Pick<HealthLog, "symptoms" | "note" | "discomfort">;
