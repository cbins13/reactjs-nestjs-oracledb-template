'use server';

import { api, toActionError, type ActionResult } from '@/lib/api';
import type { CommentCategory, Referral, ReferralData, ReferralInput, ReportFilters, ReportRow, StudentComment, StudentProfile, StudentSummary, TermGrades } from './types';

export async function searchStudents(searchType: 'number' | 'text', searchInput: string) {
  return api<{ students: StudentSummary[]; truncated: boolean }>('/guidance/students/search', {
    method: 'POST',
    body: { searchType, searchInput },
  });
}

/** One action for both, because the browser runs server actions one at a time. */
export async function loadBasicInformation(id: string) {
  const [profile, grades] = await Promise.all([
    api<StudentProfile>('/guidance/students/profile', { method: 'POST', body: { id } }),
    api<{ gradeHistory: TermGrades[] }>('/guidance/students/grade-history', { method: 'POST', body: { id } }),
  ]);
  return { profile, grades };
}

export async function loadComments(id: string) {
  return api<{ comments: StudentComment[]; categories: CommentCategory[] }>('/guidance/comments/list', {
    method: 'POST',
    body: { id },
  });
}

export type CommentInput = { term: string; categoryCode: number; notes: string };

export async function addComment(id: string, input: CommentInput): Promise<ActionResult> {
  const result = await api('/guidance/comments', { method: 'POST', body: { id, ...input } });
  return result.ok ? { ok: true } : toActionError(result);
}

/** `original` finds the comment. Leave `status` out to keep the stored one. */
export async function editComment(
  id: string,
  original: { term: string; categoryCode: number },
  input: CommentInput & { status?: string },
): Promise<ActionResult> {
  const result = await api('/guidance/comments', {
    method: 'PATCH',
    body: { id, originalTerm: original.term, originalCategoryCode: original.categoryCode, ...input },
  });
  return result.ok ? { ok: true } : toActionError(result);
}

export async function loadReferrals(id: string) {
  return api<ReferralData>('/guidance/referrals/list', { method: 'POST', body: { id } });
}

export async function addReferral(id: string, input: ReferralInput): Promise<ActionResult> {
  const result = await api('/guidance/referrals', { method: 'POST', body: { id, ...input } });
  return result.ok ? { ok: true } : toActionError(result);
}

/** The original term finds the referral. The version stops this from overwriting someone else's change. */
export async function editReferral(id: string, original: Pick<Referral, 'term' | 'version'>, input: ReferralInput): Promise<ActionResult> {
  const result = await api('/guidance/referrals', {
    method: 'PATCH',
    body: { id, originalTerm: original.term, version: original.version, ...input },
  });
  return result.ok ? { ok: true } : toActionError(result);
}

export async function deleteReferral(id: string, { term, version }: Pick<Referral, 'term' | 'version'>): Promise<ActionResult> {
  const result = await api('/guidance/referrals', { method: 'DELETE', body: { id, term, version } });
  return result.ok ? { ok: true } : toActionError(result);
}

export async function deleteReferrals(id: string, referrals: Pick<Referral, 'term' | 'version'>[]): Promise<ActionResult> {
  const result = await api('/guidance/referrals/bulk-delete', {
    method: 'POST',
    body: { id, referrals: referrals.map(({ term, version }) => ({ term, version })) },
  });
  return result.ok ? { ok: true } : toActionError(result);
}

export async function generateReport(filters: ReportFilters) {
  return api<{ rows: ReportRow[] }>('/guidance/reports', { method: 'POST', body: filters });
}
