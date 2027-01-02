// TEAM-DEGRADE 1 (ADR-265): one fact whose normal answer can be «none» (null). `failed` keeps a failed read apart from it.
export type ReadFact<T> = { value: T | null; failed: boolean };

export const FACT_FAILED: ReadFact<never> = { value: null, failed: true };
