export interface IRawGitCommit {
  hash: string;
  parents?: string[];
  subject: string;
  body?: string;
}

export interface IParsedCommit extends IRawGitCommit {
  valid: boolean;
  type?: string;
  scope?: string | null;
  breaking?: boolean;
  desc?: string;
}

export const BREAKING: 'major' | 'minor' | 'none';
export const TYPES: string[];
export const SECTIONS: Array<[string, string]>;

export function parseCommit(commit: IRawGitCommit): IParsedCommit;
export function parseVersion(version: string): { major: number; minor: number; patch: number };
export function fmtVersion(version: { major: number; minor: number; patch: number }): string;
export function bumpOf(
  parsedCommit: IParsedCommit,
  breakingMode?: 'major' | 'minor' | 'none',
): 'major' | 'minor' | 'patch' | null;
export function nextVersion(
  base: string,
  commits: IRawGitCommit[],
  breakingMode?: 'major' | 'minor' | 'none',
): string;
export function invalidCommits(commits: IRawGitCommit[]): IParsedCommit[];
export function lastVersion(tags: string[]): string | null;
export function generateNotes(
  commits: IRawGitCommit[],
  version: string,
  date?: string | null,
): string;
export function setJsonVersion(text: string, version: string): string;
export function parseLog(rawOutput: string): IRawGitCommit[];
