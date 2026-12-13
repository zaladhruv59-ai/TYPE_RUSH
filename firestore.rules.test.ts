import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules includes default-deny safety net and Eight Pillars primitives', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isValidUserProfile\(data\)/);
  assert.match(rules, /function isValidUserPrivate\(data\)/);
  assert.match(rules, /function isValidRaceRecord\(data\)/);
  assert.match(rules, /function isValidLeaderboardEntry\(data\)/);
  assert.match(rules, /function isValidAnnouncement\(data\)/);
  assert.match(rules, /function isValidCustomChallenge\(data\)/);
  assert.match(rules, /function isValidReport\(data\)/);
});

test('every collection declared in firebase-blueprint.json has an explicit match block', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
    firestore: Record<string, unknown>;
  };
  for (const colPath of Object.keys(blueprint.firestore)) {
    const segment = colPath.split('/').filter(Boolean).at(-2);
    assert.ok(segment, `Expected collection segment in ${colPath}`);
    assert.match(
      rules,
      new RegExp(`match\\s+/${segment}/\\{`),
      `Missing match block for collection ${colPath}`
    );
  }
});

test('private subcollection isolates PII and wallet strictly to owner or admin', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.match(rules, /match \/private\/\{docId\}\s*\{\s*allow get: if isValidId\(userId\) && isValidId\(docId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.doesNotMatch(rules, /allow read, write:\s*if\s*true\s*;/);
  assert.match(rules, /rushCoins/);
  assert.match(rules, /rushPoints/);
  assert.match(rules, /coinTransactions/);
});

test('no blanket allow list without resource.data or admin guard and strict affectedKeys updates', () => {
  const rules = fs.readFileSync(rulesPath, 'utf-8');
  assert.doesNotMatch(rules, /allow list:\s*if\s*isSignedIn\(\)\s*;/);
  assert.doesNotMatch(rules, /allow read:\s*if\s*isSignedIn\(\)\s*;/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
});

test('public leaderboard schema contains zero private email or wallet fields', () => {
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8')) as {
    entities: { LeaderboardDoc: { properties: Record<string, unknown> } };
  };
  const props = Object.keys(blueprint.entities.LeaderboardDoc.properties);
  assert.ok(!props.includes('email'), 'Public leaderboard must never expose email');
  assert.ok(!props.includes('friends'), 'Public leaderboard must never expose private friends');
  assert.ok(!props.includes('rushCoins'), 'Public leaderboard must never expose private wallet');
});
