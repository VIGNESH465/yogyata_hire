import { AuthUser, UserRole } from '../types';

const delay = (ms = 550) => new Promise((resolve) => setTimeout(resolve, ms));

export interface LoginPayload {
  email: string;
  password: string;
  role: UserRole;
}

export interface CandidateRegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface RecruiterRequestPayload {
  name: string;
  company: string;
  email: string;
  roleTitle: string;
  password: string;
}

/**
 * Mock authentication service.
 * Replace these functions with apiClient calls once FastAPI JWT endpoints are ready.
 */
export async function mockLogin(payload: LoginPayload): Promise<AuthUser> {
  await delay();
  if (payload.password === 'wrongpass') {
    throw new Error('Invalid email or password. Try any password except "wrongpass" for demo access.');
  }
  if (payload.role === 'recruiter') {
    return {
      id: 'rec-1',
      name: 'Priya Menon',
      email: payload.email,
      role: 'recruiter',
      title: 'Talent Acquisition Lead',
      company: 'Nimbus Labs',
    };
  }
  return {
    id: 'cand-1',
    name: 'Aarav Nair',
    email: payload.email,
    role: 'candidate',
    title: 'Frontend Developer Candidate',
  };
}

export async function mockCandidateRegister(payload: CandidateRegisterPayload): Promise<{ message: string }> {
  await delay();
  return {
    message: `Demo account created for ${payload.name}. You can now sign in to the candidate portal.`,
  };
}

export async function mockRecruiterAccessRequest(payload: RecruiterRequestPayload): Promise<{ message: string }> {
  await delay();
  return {
    message: `Access request submitted for ${payload.company}. Recruiter accounts require administrator verification before login is enabled.`,
  };
}

export async function mockForgotPassword(email: string): Promise<{ message: string }> {
  await delay();
  return {
    message: `If an account exists for ${email}, a password reset link would be sent (demo preview — no email dispatched).`,
  };
}

export async function mockResetPassword(): Promise<{ message: string }> {
  await delay();
  return {
    message: 'Password updated successfully (demo preview). You can now return to login.',
  };
}
