
export interface Observation {
  sessionId: string;
  userMessage: string;
  jarvisResponse: string;
  feedback: "positive" | "negative" | "correction";
  correction?: string;
  createdAt: Date;
}

export function createObservation(
  data: Omit<Observation, "createdAt">
): Observation {
  return {
    ...data,
    createdAt: new Date(),
  };
}
