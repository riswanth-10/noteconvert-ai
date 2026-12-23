# NoteConvert AI — Firestore Security Specification

## 1. Data Invariants
1. Every saved note lives under `/users/{userId}/notes/{noteId}` and is readable, creatable, updatable, and deletable exclusively by the authenticated user whose `request.auth.uid == userId`.
2. Every note document's `ownerId` must equal `request.auth.uid` on create and remain immutable on update.
3. All note writes require `email_verified == true` and strict key allowlisting matching `firebase-blueprint.json`.
4. Note timestamps (`createdAt` on create, `updatedAt` on create and update) must match server `request.time`.
5. `contactMessages` is strictly write-only for clients (no `get`, `list`, `update`, or `delete` access) with strict schema, type, length, and email pattern guards.
6. Document IDs (`userId`, `noteId`, `messageId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. Adversarial "Dirty Dozen" Test Payloads
1. **Cross-user read**: User B attempts `GET /users/userA/notes/note1` -> DENIED.
2. **Cross-user list**: User B attempts `LIST /users/userA/notes` -> DENIED.
3. **Owner spoofing**: User A creates note with `ownerId: "userB"` -> DENIED.
4. **Shadow field on create**: User A creates note with extra field `isAdmin: true` -> DENIED.
5. **Owner mutation on update**: User A updates `ownerId` to `"userB"` -> DENIED.
6. **CreatedAt tampering**: User A updates `createdAt` -> DENIED.
7. **Forged timestamp**: User A creates note with client-chosen past `createdAt` -> DENIED.
8. **Invalid category enum**: User A creates note with `category: "Arbitrary"` -> DENIED.
9. **Oversized ID poisoning**: User A creates note with 200-char `noteId` -> DENIED.
10. **Oversized contentText / title**: User A sends `title` > 180 chars or `contentHtml` > 250000 chars -> DENIED.
11. **Unverified email write**: Unverified token attempts to write `/users/userA/notes/note1` -> DENIED.
12. **Contact message scraping**: Signed-in or anonymous user attempts `LIST /contactMessages` -> DENIED.
