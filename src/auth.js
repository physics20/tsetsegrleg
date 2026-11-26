import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { app, saveAccount } from './firebase.js';

export const auth = app ? getAuth(app) : null;

if (auth) {
  setPersistence(auth, browserLocalPersistence).catch(() => {});
}

const ROLE_KEY = 'misheel-accounts';

function readRoles() {
  try {
    return JSON.parse(localStorage.getItem(ROLE_KEY)) || {};
  } catch {
    return {};
  }
}

function rememberRole(uid, role) {
  try {
    const roles = readRoles();
    roles[uid] = { role };
    localStorage.setItem(ROLE_KEY, JSON.stringify(roles));
  } catch {
    /* storage хаалттай */
  }
}

function mapUser(user) {
  const name =
    user.displayName || (user.email ? user.email.split('@')[0] : 'Хэрэглэгч');
  return {
    uid: user.uid,
    name,
    email: user.email || '',
    role: readRoles()[user.uid]?.role || 'parent',
  };
}

export function watchAuth(cb) {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => cb(user ? mapUser(user) : null));
}

export async function signUpAccount({ name, role, email, password }) {
  if (!auth) throw new Error('auth/unavailable');
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  const safeName = name.trim() || email.split('@')[0] || 'Хэрэглэгч';

  try {
    await updateProfile(cred.user, { displayName: safeName });
  } catch {
    /* нэр хадгалагдаагүй ч акаунт ажиллана */
  }

  rememberRole(cred.user.uid, role);
  saveAccount(cred.user.uid, { name: safeName, role, email });
  return { uid: cred.user.uid, name: safeName, email, role };
}

export async function signInAccount({ email, password }) {
  if (!auth) throw new Error('auth/unavailable');
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const account = mapUser(cred.user);
  saveAccount(account.uid, {
    name: account.name,
    role: account.role,
    email: account.email,
  });
  return account;
}

export async function signOutAccount() {
  if (!auth) return;
  await signOut(auth);
}

export function errorText(err) {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') return 'Энэ имэйл аль хэдийн бүртгэгдсэн байна.';
  if (code === 'auth/invalid-email') return 'Имэйл хаяг буруу байна.';
  if (code === 'auth/weak-password') return 'Нууц үг дор хаяж 6 тэмдэгт байх ёстой.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Имэйл эсвэл нууц үг буруу байна.';
  }
  if (code === 'auth/too-many-requests') return 'Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.';
  if (code === 'auth/network-request-failed') return 'Сүлжээний алдаа. Интернэтээ шалгана уу.';
  if (code === 'auth/operation-not-allowed') return 'Firebase-д имэйл/нууц үг нэвтрэлт идэвхжээгүй байна.';
  if (err?.message === 'auth/unavailable') return 'Firebase ачаалагдсангүй. Дахин оролдоно уу.';
  return 'Алдаа гарлаа. Дахин оролдоно уу.';
}
