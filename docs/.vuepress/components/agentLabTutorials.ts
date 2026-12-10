import { AGENT_LAB_TUTORIALS_PART1 } from "./agentLabTutorialsPart1";
import { AGENT_LAB_TUTORIALS_PART2 } from "./agentLabTutorialsPart2";

export interface TutorialCompareRow {
  item: string;
  spec: string;
  scene: string;
}

export interface TutorialInterviewQA {
  q: string;
  a: string;
  tip: string;
}

export interface TutorialQuizItem {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface StepTutorial {
  summary: string;
  whyItMatters: string;
  principle: string;
  flowBreakdown: { step: string; detail: string }[];
  compareTitle: string;
  compareHeaders: [string, string, string];
  compareRows: TutorialCompareRow[];
  codeHighlights: { code: string; desc: string }[];
  pitfalls: string[];
  interviewQAs: TutorialInterviewQA[];
  quizzes: TutorialQuizItem[];
}

export const AGENT_LAB_TUTORIALS: Record<string, StepTutorial> = {
  ...AGENT_LAB_TUTORIALS_PART1,
  ...AGENT_LAB_TUTORIALS_PART2,
};
