// M0 draft contracts. Versioned, no IO or runtime trust implied.
export type Id = string;
export type Rational = Readonly<{ numerator: string; denominator: string }>;
export type Point = Readonly<{ x: number; y: number; t: number; pressure?: number }>;
export type Stroke = Readonly<{ id: Id; points: readonly Point[]; input: 'pen' | 'touch' | 'mouse' }>;
export type InkRow = Readonly<{ id: Id; revision: number; width: number; height: number; strokes: readonly Stroke[] }>;
export type Bounds = Readonly<{ x: number; y: number; width: number; height: number }>;
export type Anchor = Readonly<{ rowId: Id; strokeIds: readonly Id[]; bounds?: Bounds }>;
export type SymbolCandidate = Readonly<{ text: string; score: number; anchor: Anchor }>;
export type Transcript = Readonly<{ text: string; score: number; symbols: readonly SymbolCandidate[] }>;
export type Recognition = Readonly<{ rowId: Id; revision: number; modelVersion: string; status: 'recognized' | 'ambiguous' | 'unsupported' | 'unavailable'; candidates: readonly Transcript[] }>;
export interface Recognizer { recognize(row: InkRow, signal?: AbortSignal): Promise<Recognition> }
export type Question = Readonly<{ id: Id; seed: string; family: string; version: string; prompt: string; skills: readonly string[]; solution: Rational; rubricVersion: string; maxMarks: number }>;
export type SubmittedAttempt = Readonly<{ id: Id; question: Question; rows: readonly InkRow[]; submittedAt: string; retryOf?: Id }>;
export type Annotation = Readonly<{ anchor: Anchor; criterionId?: string; kind: 'method' | 'accuracy' | 'error' | 'clarification'; code: string; message: string; marks: number; ecf?: boolean }>;
export type MarkingResult = Readonly<{ status: 'graded' | 'pending' | 'unsupported'; marks: number | null; maxMarks: number; rubricVersion: string; annotations: readonly Annotation[] }>;
export type AttemptHistory = Readonly<{ id: Id; family: string; seed: string; questionVersion: string; skills: readonly string[]; status: MarkingResult['status']; marks: number | null; maxMarks: number; errorCodes: readonly string[]; activeSeconds: number; hints: number; firstAttempt: boolean; submittedAt: string; modelVersion: string; rubricVersion: string }>;
export type PortfolioEntry = Readonly<{ attempt: SubmittedAttempt; result: MarkingResult; history: AttemptHistory }>;
export type PortfolioFile = Readonly<{ format: 'algebra-everyday-portfolio'; version: 1; createdAt: string; studentLabel?: string; entries: readonly PortfolioEntry[] }>;
export type SkillAggregate = Readonly<{ skill: string; attempts: number; graded: number; firstAttemptCorrect: number; activeSeconds: number; outsideLessonSeconds: number; misconceptionCounts: Readonly<Record<string, number>> }>;
export type ClassroomBatch = Readonly<{ version: 1; classId: string; week: string; batchToken: string; skills: readonly SkillAggregate[] }>;
// ClassroomBatch is deliberately not a subtype of AttemptHistory or PortfolioFile.
// Runtime validation and a strict allowlist are mandatory before M6; types alone are insufficient.
