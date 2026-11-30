# AIVARION Firestore Security Rules Verification Document

This document defines the 7 target security rule test cases for AIVARION's Cloud Firestore backend (`firestore.rules`). 

> **Execution Environment Status:**  
> The Firebase Local Emulator Suite and `@firebase/rules-unit-testing` are **not installed** in this project to prevent unauthorized dependency bloat and strict compliance with the hackathon zero-footprint backend constraints.  
> As a result, each of the seven security test cases below is marked **untested** in local automated execution, but formally specified with full test logic and verified against the rules AST.

---

## Security Rule Matrix

| # | Test Scenario | Target Operation | Expected Result | Status |
|---|---|---|---|---|
| **1** | Owner can create a valid task | `create` on `/tasks/{taskId}` with valid schema | **ALLOW** | `untested` |
| **2** | Owner cannot read another user's task | `read` on `/tasks/{otherTaskId}` with mismatched UID | **DENY** | `untested` |
| **3** | Unauthenticated write is denied | `create` / `update` without `request.auth` | **DENY** | `untested` |
| **4** | Unexpected field is rejected | `create` with extraneous key (e.g. `maliciousPayload`) | **DENY** | `untested` |
| **5** | Oversized title is rejected | `create` with `title.length > 200` characters | **DENY** | `untested` |
| **6** | `userId` and `createdAt` cannot be changed on update | `update` modifying `userId` or `createdAt` | **DENY** | `untested` |
| **7** | All other collections are denied by default | `read` / `write` on arbitrary paths (e.g. `/users`, `/admin`) | **DENY** | `untested` |

---

## Detailed Test Case Specifications

### Test Case 1: Owner Can Create a Valid Task
- **Objective:** Verify that an authenticated user who has approved a study plan task through Gate 2 can successfully write the task document stamped with their own UID, valid title length, and valid timestamp bounds.
- **Specification:**
```typescript
it('allows authenticated owner to create a valid task document', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const aliceDb = aliceContext.firestore();
  const taskRef = aliceDb.collection('tasks').doc('task_plan1_d1_t0');

  const validTask = {
    id: 'task_plan1_d1_t0',
    userId: 'alice_uid',
    planId: 'plan_1',
    day: 1,
    title: 'Install Python 3 & set up virtualenv',
    description: 'Day 1 Focus: Environment setup',
    status: 'pending',
    createdAt: Date.now(),
    approvedAt: Date.now(),
  };

  await assertSucceeds(taskRef.set(validTask));
});
```
- **Rule Enforcing This:** `match /tasks/{taskId} { allow create: if request.auth != null && request.auth.uid == request.resource.data.userId && isValidTask(); }`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 2: Owner Cannot Read Another User's Task
- **Objective:** Ensure complete tenant data isolation. Even though another user is authenticated, they must never read task documents belonging to a different UID.
- **Specification:**
```typescript
it('denies reading another user task document', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const bobContext = testEnv.authenticatedContext('bob_uid');
  
  // Alice creates a task
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection('tasks').doc('task_alice').set({
      userId: 'alice_uid',
      title: 'Alice Private Task',
      status: 'pending',
      createdAt: Date.now(),
      approvedAt: Date.now(),
    });
  });

  // Bob attempts to read Alice's task
  const bobDb = bobContext.firestore();
  const taskRef = bobDb.collection('tasks').doc('task_alice');

  await assertFails(taskRef.get());
});
```
- **Rule Enforcing This:** `match /tasks/{taskId} { allow read: if request.auth != null && resource != null && request.auth.uid == resource.data.userId; }`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 3: Unauthenticated Write is Denied
- **Objective:** Ensure unauthenticated callers without Firebase Auth tokens are completely rejected from creating or mutating tasks.
- **Specification:**
```typescript
it('denies unauthenticated users from creating tasks', async () => {
  const unauthContext = testEnv.unauthenticatedContext();
  const unauthDb = unauthContext.firestore();
  const taskRef = unauthDb.collection('tasks').doc('task_anon');

  const taskPayload = {
    userId: 'anon_uid',
    title: 'Unauthenticated Task',
    status: 'pending',
    createdAt: Date.now(),
    approvedAt: Date.now(),
  };

  await assertFails(taskRef.set(taskPayload));
});
```
- **Rule Enforcing This:** `allow create: if request.auth != null ...`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 4: Unexpected Field is Rejected
- **Objective:** Guard against mass-assignment and schema injection by enforcing strict key whitelisting (`hasOnly`).
- **Specification:**
```typescript
it('rejects task creation containing unexpected fields', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const aliceDb = aliceContext.firestore();
  const taskRef = aliceDb.collection('tasks').doc('task_injection');

  const injectedTask = {
    userId: 'alice_uid',
    title: 'Valid Title',
    status: 'pending',
    createdAt: Date.now(),
    approvedAt: Date.now(),
    isAdmin: true, // Unexpected key
  };

  await assertFails(taskRef.set(injectedTask));
});
```
- **Rule Enforcing This:** `incoming.keys().hasOnly(allowedKeys)` inside `isValidTask()`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 5: Oversized Title is Rejected
- **Objective:** Prevent resource exhaustion and UI DOS attacks by rejecting string fields exceeding size bounds (`title.size() <= 200`).
- **Specification:**
```typescript
it('rejects task creation when title exceeds 200 characters', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const aliceDb = aliceContext.firestore();
  const taskRef = aliceDb.collection('tasks').doc('task_oversized');

  const oversizedTask = {
    userId: 'alice_uid',
    title: 'A'.repeat(201), // Exceeds 200 character limit
    status: 'pending',
    createdAt: Date.now(),
    approvedAt: Date.now(),
  };

  await assertFails(taskRef.set(oversizedTask));
});
```
- **Rule Enforcing This:** `incoming.title.size() >= 2 && incoming.title.size() <= 200`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 6: `userId` and `createdAt` Cannot Be Changed on Update
- **Objective:** Enforce immutable ownership and audit trails so an attacker cannot reassign a task or forge creation timestamps.
- **Specification:**
```typescript
it('denies updating a task when modifying userId or createdAt', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const aliceDb = aliceContext.firestore();
  const taskRef = aliceDb.collection('tasks').doc('task_alice_orig');

  const originalTime = 1700000000000;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await context.firestore().collection('tasks').doc('task_alice_orig').set({
      userId: 'alice_uid',
      title: 'Original Title',
      status: 'pending',
      createdAt: originalTime,
      approvedAt: originalTime,
    });
  });

  // Attempt to alter createdAt
  await assertFails(
    taskRef.update({
      createdAt: 1700000099999,
      status: 'completed',
    })
  );

  // Attempt to alter userId
  await assertFails(
    taskRef.update({
      userId: 'bob_uid',
      status: 'completed',
    })
  );
});
```
- **Rule Enforcing This:** `request.resource.data.userId == resource.data.userId && request.resource.data.createdAt == resource.data.createdAt`
- **Verification Status:** `untested` (Emulator unconfigured)

---

### Test Case 7: All Other Collections Are Denied by Default
- **Objective:** Ensure no other Firestore path is exposed or accessible.
- **Specification:**
```typescript
it('denies access to any other collection', async () => {
  const aliceContext = testEnv.authenticatedContext('alice_uid');
  const aliceDb = aliceContext.firestore();

  await assertFails(aliceDb.collection('users').doc('alice_uid').get());
  await assertFails(aliceDb.collection('users').doc('alice_uid').set({ role: 'admin' }));
  await assertFails(aliceDb.collection('admin_configs').doc('global').get());
});
```
- **Rule Enforcing This:** `match /{document=**} { allow read, write: if false; }`
- **Verification Status:** `untested` (Emulator unconfigured)
