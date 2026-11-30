import { request } from '../api';

/** `GET /api/me/profile` (reference/02-api/endpoints.md, 30/11). */
export interface Profile {
  person: {
    code: string;
    givenName: string;
    familyName: string;
    documentType: string | null;
    documentLast4: string | null;
    birthDate: string | null;
    email: string | null;
    phone: string | null;
  };
  enrollments: {
    id: string;
    programName: string;
    cohortName: string;
    status: 'ACTIVE' | 'COMPLETED' | 'WITHDRAWN';
    accessUntil: string;
  }[];
  support: { phone: string | null; email: string | null };
}

export const getProfile = () => request<Profile>('/api/me/profile');
