import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface VerifiedAuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: VerifiedAuthUser;
    }
  }
}

function loadFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Fall through cleanly
  }
  return '';
}

export const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
export const ADMIN_BOOTSTRAP_EMAIL = (
  process.env.ADMIN_BOOTSTRAP_EMAIL || 'pintu.insight7@gmail.com'
).toLowerCase();

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export async function verifyFirebaseBearer(token: string): Promise<VerifiedAuthUser | null> {
  if (!token || !FIREBASE_PROJECT_ID) return null;
  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    const name = typeof payload.name === 'string' ? payload.name : undefined;
    if (!uid) return null;

    const isAdmin =
      emailVerified &&
      email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;

    return { uid, email, emailVerified, name, isAdmin };
  } catch {
    return null;
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to use PYCODE AI.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = await verifyFirebaseBearer(token);
  if (!user) {
    res.status(401).json({
      error: 'Your session expired or could not be verified. Please sign in again.',
      code: 'AUTH_INVALID',
    });
    return;
  }
  if (!user.emailVerified) {
    res.status(403).json({
      error: 'Please verify your email address before accessing AI tools.',
      code: 'EMAIL_UNVERIFIED',
    });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.authUser || !req.authUser.isAdmin) {
    res.status(403).json({
      error: 'Administrator privileges are required for this endpoint.',
      code: 'ADMIN_REQUIRED',
    });
    return;
  }
  next();
}
