import * as Crypto from 'expo-crypto';
import {
  deleteDevAccountById,
  getDevAccountByIdentifier,
  getDevAccounts,
  insertDevAccount,
  setSetting,
  updateDevCustomCredentials,
  updateDevPasswordHash,
  upsertRemoteDevAccount,
} from '../db/database';
import {
  deleteDeveloperFromSheet,
  pullDeveloperCredentialsFromSheet,
  pushDeveloperCredentialsToSheet,
} from './cloudSyncService';
import { saveDevUsernameSecure } from './securityService';

export const DEV_HASH_SALT = 'AMG_FOCUS_DEV_V1';
export const PRIMARY_DEV_EMAIL = 'amguruprasathdeveloper@gmail.com';
// Precomputed SHA-256 of `${DEV_HASH_SALT}::${PRIMARY_DEV_EMAIL}::${initialPassword}`
// Plaintext password is never stored in source or UI components.
export const PRIMARY_DEV_INITIAL_HASH =
  '730c3906e93a7a1f908cb093f401fff981b2ce17b8e1c7bbf13fe16c5903fd8b';
export const MAX_DEVELOPER_ACCOUNTS = 2;

export const OWNER_ROLE = 'OWNER';
export const DEV_ROLES = ['VIEW_ONLY', 'EDIT', 'FULL_ACCESS'];

export function normalizeRole(role) {
  if (role === 'primary' || role === 'OWNER') return 'OWNER';
  if (role === 'FULL_ACCESS' || role === 'EDIT' || role === 'VIEW_ONLY') return role;
  return 'VIEW_ONLY';
}

export function isOwnerRole(role) {
  return normalizeRole(role) === 'OWNER';
}

export function canDeleteUsers(role) {
  const r = normalizeRole(role);
  return r === 'OWNER' || r === 'FULL_ACCESS' || r === 'EDIT';
}

export function canManageSecurity(role) {
  return isOwnerRole(role);
}

export function getRoleDisplayLabel(role) {
  const r = normalizeRole(role);
  if (r === 'OWNER') return 'OWNER';
  if (r === 'FULL_ACCESS') return 'FULL ACCESS';
  if (r === 'EDIT') return 'EDIT';
  return 'VIEW ONLY';
}

export async function hashDevPassword(email, password) {
  const normEmail = String(email || '').trim().toLowerCase();
  const payload = `${DEV_HASH_SALT}::${normEmail}::${String(password || '')}`;
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, payload);
}

/**
 * Supports login by EITHER Email ID OR Custom Short Username.
 */
export async function verifyDeveloperCredentials(identifier, password) {
  const cleanId = String(identifier || '').trim();
  if (!cleanId || !password) {
    return { valid: false, reason: 'Enter both Email/Username and Password.' };
  }
  const account = await getDevAccountByIdentifier(cleanId);
  if (!account) {
    return { valid: false, reason: 'Developer account not found.' };
  }
  const candidateHash = await hashDevPassword(account.email, password);
  if (candidateHash !== account.password_hash) {
    return { valid: false, reason: 'Incorrect developer credentials.' };
  }
  const usedShortUsername =
    Boolean(account.username) &&
    cleanId.toLowerCase() === String(account.username).toLowerCase() &&
    cleanId.toLowerCase() !== String(account.email).toLowerCase();

  return {
    valid: true,
    usedShortUsername,
    account: {
      id: account.id,
      email: account.email,
      username: account.username || null,
      role: normalizeRole(account.role),
      created_at: account.created_at,
    },
  };
}

export async function setCustomDevCredentials(email, customUsername, newPassword, actingRole = 'OWNER') {
  if (!isOwnerRole(actingRole)) {
    throw new Error('Only the Primary Developer (OWNER) can modify security credentials.');
  }
  const cleanUser = String(customUsername || '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(cleanUser)) {
    throw new Error('Username must be 3–20 letters, numbers, or underscores (no spaces).');
  }
  if (String(newPassword || '').length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const accounts = await getDevAccounts();
  const conflict = accounts.find(
    (a) =>
      a.username &&
      a.username.toLowerCase() === cleanUser &&
      a.email.toLowerCase() !== String(email || '').trim().toLowerCase()
  );
  if (conflict) {
    throw new Error('That short username is already taken by another developer account.');
  }
  const nextHash = await hashDevPassword(email, newPassword);
  await updateDevCustomCredentials(email, cleanUser, nextHash);
  await saveDevUsernameSecure(cleanUser);
  pushDeveloperCredentialsToSheet({
    email,
    username: cleanUser,
    password_hash: nextHash,
    role: actingRole,
  }).catch(() => {});
  return { username: cleanUser };
}

export async function changeDeveloperPassword(email, currentPassword, newPassword) {
  const check = await verifyDeveloperCredentials(email, currentPassword);
  if (!check.valid) {
    throw new Error(check.reason || 'Current password is incorrect.');
  }
  if (String(newPassword || '').length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  const nextHash = await hashDevPassword(email, newPassword);
  await updateDevPasswordHash(email, nextHash);
  pushDeveloperCredentialsToSheet({
    email,
    username: check.account?.username || '',
    password_hash: nextHash,
    role: check.account?.role || 'OWNER',
  }).catch(() => {});
  return true;
}

export async function addSecondaryDeveloper(email, password, role = 'VIEW_ONLY', actingRole = 'OWNER') {
  if (!isOwnerRole(actingRole)) {
    throw new Error('Only the Primary Developer (OWNER) can add developer accounts.');
  }
  const normEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
    throw new Error('Enter a valid developer email address.');
  }
  if (String(password || '').length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const assignedRole = DEV_ROLES.includes(role) ? role : 'VIEW_ONLY';
  const accounts = await getDevAccounts();
  if (accounts.length >= MAX_DEVELOPER_ACCOUNTS) {
    throw new Error(`Maximum of ${MAX_DEVELOPER_ACCOUNTS} developer accounts allowed.`);
  }
  if (accounts.some((a) => a.email.toLowerCase() === normEmail)) {
    throw new Error('A developer account with this email already exists.');
  }
  const passwordHash = await hashDevPassword(normEmail, password);
  await insertDevAccount({
    email: normEmail,
    password_hash: passwordHash,
    role: assignedRole,
  });
  pushDeveloperCredentialsToSheet({
    email: normEmail,
    username: '',
    password_hash: passwordHash,
    role: assignedRole,
  }).catch(() => {});
  return listDeveloperAccounts();
}

export async function listDeveloperAccounts() {
  const rows = await getDevAccounts();
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    username: r.username || null,
    role: normalizeRole(r.role),
    created_at: r.created_at,
    sync_status: r.sync_status || 'PENDING',
  }));
}

export async function deleteSecondaryDeveloper(devId, actingRole = 'OWNER') {
  if (!isOwnerRole(actingRole)) {
    throw new Error('Only the Primary Developer (OWNER) can delete add-on developers.');
  }
  const rows = await getDevAccounts();
  const target = rows.find((r) => Number(r.id) === Number(devId));
  if (!target) {
    throw new Error('Developer account not found.');
  }
  if (normalizeRole(target.role) === 'OWNER') {
    throw new Error('Cannot delete the Primary OWNER developer account.');
  }
  await deleteDevAccountById(devId);
  deleteDeveloperFromSheet(target.email).catch(() => {});
  return listDeveloperAccounts();
}

/**
 * Pulls remote developer accounts & security codes (SHA-256 hashes only) from Google Sheets
 * and merges into local SQLite. Called strictly when opening Developer Login (0 idle data).
 */
export async function syncDeveloperCredentialsFromSheet() {
  try {
    const res = await pullDeveloperCredentialsFromSheet();
    if (!res?.ok || !Array.isArray(res.developers) || res.developers.length === 0) {
      return { ok: false, synced: 0 };
    }
    let synced = 0;
    let nextPuzzleCode = '';
    let nextRevealKey = '';
    for (const d of res.developers) {
      const email = String(d?.email || '').trim().toLowerCase();
      if (!email) continue;
      await upsertRemoteDevAccount({
        email,
        username: d.username || null,
        password_hash: d.password_hash || '',
        role: normalizeRole(d.role),
        created_at: Number(d.updated_at) || Date.now(),
      });
      synced += 1;
      if (normalizeRole(d.role) === 'OWNER') {
        if (/^\d{4}$/.test(String(d.puzzle_code || '').trim())) {
          nextPuzzleCode = String(d.puzzle_code).trim();
        }
        if (/^\d{4,10}$/.test(String(d.reveal_key || '').trim())) {
          nextRevealKey = String(d.reveal_key).trim();
        }
      }
    }
    if (nextPuzzleCode) {
      await setSetting('dev_puzzle_code', nextPuzzleCode);
    }
    if (nextRevealKey) {
      await setSetting('dev_reveal_key', nextRevealKey);
    }
    return {
      ok: true,
      synced,
      puzzleCode: nextPuzzleCode,
      revealKey: nextRevealKey,
    };
  } catch {
    return { ok: false, synced: 0 };
  }
}
