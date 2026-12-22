import type { Judge, UserId } from "../../shared/types";

export interface Handles {
  samu: Partial<Record<Judge, string>>;
  sansu: Partial<Record<Judge, string>>;
}

export interface CodeforcesResult {
  handle: string | null;
  submissions?: number;
  accepted?: number;
  error?: string;
}

export interface LeetCodeResult {
  handle: string | null;
  submissions?: number;
  accepted?: number;
  error?: string;
}

export interface CodeChefResult {
  handle: string | null;
  solves: number;
}

export interface PersonResult {
  user: UserId;
  name: string;
  submitted: boolean;
  codeforces: CodeforcesResult;
  leetcode: LeetCodeResult;
  codechef: CodeChefResult;
}

export interface IsolatedResult<T> {
  value?: T;
  error?: string;
}
