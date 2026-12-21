export type CommunicationInputMode = "text" | "voice";

export interface CommunicationScores {
  structure: number;
  clarity: number;
  relevance: number;
  confidence: number;
  overall: number;
}

export interface CommunicationFeedback {
  strengths: string[];
  improvements: string[];
  rewrite: string;
}

export interface CommunicationEvaluationResult {
  scores: CommunicationScores;
  feedback: CommunicationFeedback;
}

export interface CommunicationSessionRecord {
  id: string;
  userId: string;
  module: string;
  inputMode: CommunicationInputMode | string;
  transcript: string;
  durationSec: number | null;
  wordCount: number;
  fillerCount: number;
  wpm: number | null;
  scores: CommunicationScores;
  feedback: CommunicationFeedback;
  createdAt: string;
}
