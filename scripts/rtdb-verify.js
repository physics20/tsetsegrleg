#!/usr/bin/env bun
// «Мишээлтэй тоглоё» — ангийн синкийн гинжийг 2 БОДИТ акаунтаар шалгана.
//
// Яагаад REST вэ: апп browser дотор ижил зүйлийг хийдэг (Auth ← email/нууц үг,
// дараа нь Realtime Database). Энд тэр хоёр үйлдлийг шууд дуудаж, дүрэм
// зөвшөөрч/хориглож байгааг алхам бүрээр харна.
//
// Ажиллуулах: bun scripts/rtdb-verify.js
// Тестийн акаунтууд: bagsh.test@example.com / etsgeg.test@example.com
// Нууц үг: Misheel-Test-2026  (example.com руу имэйл явахгүй, зөвхөн тест)

const KEY = 'AIzaSyCNWh5yXA3RAzPNCifGXhihAOXhYboIIWY';
const DB = 'https://shalgalt-6933b-default-rtdb.asia-southeast1.firebasedatabase.app';
const AUTH = `https://identitytoolkit.googleapis.com/v1/accounts`;

const PASSWORD = 'Misheel-Test-2026';
const TEACHER = { email: 'bagsh.test@example.com', name: 'Тест багш' };
const PARENT = { email: 'etsgeg.test@example.com', name: 'Тест эцэг эх' };
const CLASS = 'ТЕСТ анги 2026';
const CHILD = 'Тест хүүхэд';
const CODE = 'TEST01';

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  const mark = ok ? '✓' : '✗';
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

// Нэвтрэх: байхгүй бол бүртгэнэ, байгаа бол нэвтэрнэ.
async function account({ email, name }, role) {
  const up = await post(`${AUTH}:signUp?key=${KEY}`, {
    email,
    password: PASSWORD,
    returnSecureToken: true,
  });
  if (up.status === 200) {
    return { uid: up.json.localId, token: up.json.idToken, name, email, role, fresh: true };
  }
  const code = up.json?.error?.message || '';
  if (!code.includes('EMAIL_EXISTS')) throw new Error(`signUp ${email}: ${code}`);
  const inRes = await post(`${AUTH}:signInWithPassword?key=${KEY}`, {
    email,
    password: PASSWORD,
    returnSecureToken: true,
  });
  if (inRes.status !== 200) throw new Error(`signIn ${email}: ${inRes.json?.error?.message}`);
  return {
    uid: inRes.json.localId,
    token: inRes.json.idToken,
    name,
    email,
    role,
    fresh: false,
  };
}

function dbPath(path) {
  return `${DB}/${path}.json`;
}

async function read(path, token) {
  const url = dbPath(path) + (token ? `?auth=${encodeURIComponent(token)}` : '');
  const res = await fetch(url);
  const json = await res.json().catch(() => null);
  return { status: res.status, json, denied: res.status === 401 };
}

async function write(path, value, token) {
  const url = dbPath(path) + (token ? `?auth=${encodeURIComponent(token)}` : '');
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, denied: res.status === 401 };
}

async function push(path, value, token) {
  const url = dbPath(path) + (token ? `?auth=${encodeURIComponent(token)}` : '');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, denied: res.status === 401, key: json?.name };
}

const now = () => new Date().toISOString();
const list = (value) => (value ? Object.values(value) : []);

async function main() {
  console.log('\n— 0. Зочин (нэвтрээгүй) —');
  const guestRead = await read(`misheel/classes`);
  record('зочин ангийн өгөгдөл уншихыг хориглов', guestRead.denied, `${guestRead.status}`);
  const guestWrite = await write(`misheel/joinCodes/GUEST1`, { childName: 'x', teacherUid: 'y' });
  record('зочин бичихийг хориглов', guestWrite.denied, `${guestWrite.status}`);

  console.log('\n— 1. Хоёр акаунт (нэвтрэлт) —');
  const teacher = await account(TEACHER, 'teacher');
  record(`багш акаунт: ${teacher.email}`, Boolean(teacher.uid), teacher.fresh ? 'шинээр үүссэн' : 'байсан');
  const parent = await account(PARENT, 'parent');
  record(`эцэг эх акаунт: ${parent.email}`, Boolean(parent.uid), parent.fresh ? 'шинээр үүссэн' : 'байсан');
  record('акаунтууд ялгаатай uid-тай', teacher.uid !== parent.uid);
  console.log(`   багш uid: ${teacher.uid}`);
  console.log(`   эцэг эх uid: ${parent.uid}`);

  console.log('\n— 2. Багш: профайл, анги, урилгын код, даалгавар —');
  const tProfile = await write(
    `misheel/users/${teacher.uid}/profile`,
    { name: teacher.name, role: 'teacher', email: teacher.email, at: now() },
    teacher.token,
  );
  record('багш өөрийн профайл бичив', tProfile.status === 200, `${tProfile.status}`);

  const tClass = await write(
    `misheel/classes/${teacher.uid}/info`,
    { className: CLASS, teacherName: teacher.name, at: now() },
    teacher.token,
  );
  record('багш ангийн мэдээлэл бичив', tClass.status === 200, `${tClass.status}`);

  const tCode = await write(
    `misheel/joinCodes/${CODE}`,
    { childName: CHILD, parentName: parent.name, teacherUid: teacher.uid, className: CLASS, at: now() },
    teacher.token,
  );
  record('багш урилгын код бичив', tCode.status === 200, `${tCode.status}`);

  const assignment = {
    target: 'child',
    childName: CHILD,
    games: ['feelings', 'ger'],
    at: now(),
  };
  const tAssign = await push(`misheel/classes/${teacher.uid}/assignments`, assignment, teacher.token);
  record('багш даалгавар оноов', tAssign.status === 200, `${tAssign.status} key=${tAssign.key || '—'}`);

  console.log('\n— 3. Эцэг эх (2 дахь төхөөрөмж): код унших, бүртгүүлэх, дүн илгээх —');
  const pRead = await read(`misheel/joinCodes/${CODE}`, parent.token);
  record(
    'эцэг эх урилгын кодыг уншив',
    pRead.status === 200 && pRead.json?.childName === CHILD,
    `${pRead.status} childName=${pRead.json?.childName ?? '—'}`,
  );

  const pAssign = await read(`misheel/classes/${teacher.uid}/assignments`, parent.token);
  const assignCount = pAssign.status === 200 ? list(pAssign.json).length : 0;
  record('эцэг эх даалгаврыг харж чадна', pAssign.status === 200 && assignCount >= 1, `${pAssign.status} тоо=${assignCount}`);

  const pProfile = await write(
    `misheel/users/${parent.uid}/profile`,
    { name: parent.name, role: 'parent', email: parent.email, at: now() },
    parent.token,
  );
  record('эцэг эх өөрийн профайл бичив', pProfile.status === 200, `${pProfile.status}`);

  const member = {
    childName: CHILD,
    parentName: parent.name,
    parentEmail: parent.email,
    className: CLASS,
    at: now(),
  };
  const pMember = await push(`misheel/classes/${teacher.uid}/members`, member, parent.token);
  record('эцэг эх хүүхдээ ангид бүртгүүлэв', pMember.status === 200, `${pMember.status}`);

  const session = {
    childName: CHILD,
    parentUid: parent.uid,
    parentName: parent.name,
    game: 'feelings',
    title: 'Миний сэтгэл',
    stars: 3,
    correct: 4,
    total: 5,
    at: now(),
  };
  const pSession = await push(`misheel/classes/${teacher.uid}/sessions`, session, parent.token);
  record('эцэг эхийн төхөөрөмжөөс дүн илгээв', pSession.status === 200, `${pSession.status}`);

  const pOwn = await read(`misheel/users/${parent.uid}/children`, parent.token);
  record('эцэг эх өөрийн хүүхдийн жагсаалт уншив', pOwn.status === 200, `${pOwn.status}`);

  console.log('\n— 4. Багшийн самбарт ирсэн эсэх (өөр төхөөрөмж) —');
  const tMembers = await read(`misheel/classes/${teacher.uid}/members`, teacher.token);
  const gotMember = list(tMembers.json).find((m) => m?.childName === CHILD);
  record('багш сурагчийг харж байна', Boolean(gotMember), `${tMembers.status} ${gotMember ? '✓ ' + CHILD : 'олдсонгүй'}`);

  const tSessions = await read(`misheel/classes/${teacher.uid}/sessions`, teacher.token);
  const gotSession = list(tSessions.json).find((s) => s?.childName === CHILD && s?.game === 'feelings');
  record(
    'багш дүнг харж байна',
    Boolean(gotSession),
    `${tSessions.status} ${gotSession ? `stars=${gotSession.stars} ${gotSession.correct}/${gotSession.total}` : 'олдсонгүй'}`,
  );

  const tAssignRead = await read(`misheel/classes/${teacher.uid}/assignments`, teacher.token);
  record('багш өөрийн даалгаврыг уншив', tAssignRead.status === 200, `${tAssignRead.status}`);

  console.log('\n— 5. Хориглох ёстой үйлдлүүд —');
  const denyAssign = await push(
    `misheel/classes/${teacher.uid}/assignments`,
    { target: 'class', games: ['memory'] },
    parent.token,
  );
  record('эцэг эх даалгавар үүсгэхийг хориглов', denyAssign.denied, `${denyAssign.status}`);

  const denyMembers = await read(`misheel/classes/${teacher.uid}/members`, parent.token);
  record('эцэг эх бүх сурагчийн жагсаалтыг уншихыг хориглов', denyMembers.denied, `${denyMembers.status}`);

  const denyTeacherProfile = await read(`misheel/users/${teacher.uid}/profile`, parent.token);
  record('эцэг эх багшийн профайлыг уншихыг хориглов', denyTeacherProfile.denied, `${denyTeacherProfile.status}`);

  const denyParentProfile = await read(`misheel/users/${parent.uid}/profile`, teacher.token);
  record('багш эцэг эхийн профайлыг уншихыг хориглов', denyParentProfile.denied, `${denyParentProfile.status}`);

  const failed = results.filter((r) => !r.ok);
  console.log(`\nДүн: ${results.length - failed.length}/${results.length} OK`);
  if (failed.length) {
    console.log('Амжилтгүй:');
    failed.forEach((f) => console.log(`  - ${f.name} (${f.detail})`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('\nСкрипт зогслоо:', err?.message ?? err);
  process.exit(1);
});
