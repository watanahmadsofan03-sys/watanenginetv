# Security Specification — NASAFLIX Firestore Rules

## 1. Data Invariants
- Every document under `/users/{userId}` and its subcollections (`mylist`, `liked`, `history`) belongs strictly to `userId` (`ownerId == request.auth.uid == userId`).
- Only authenticated users with verified emails (`request.auth.token.email_verified == true`) can read or write their own documents.
- No PII (`email`, `phone`, `address`) is stored in Firestore documents; only display preferences (`displayName`, `photoURL`, `accent`, `lang`).
- All document IDs (`userId`, `itemKey`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
- No shadow/unknown fields are allowed (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).
- `ownerId` and `createdAt` are immutable after creation; `createdAt` / `updatedAt` must equal `request.time`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read of `/users/alice`** -> `PERMISSION_DENIED`
2. **Cross-user read (`/users/bob` as `alice`)** -> `PERMISSION_DENIED`
3. **Cross-user write (`/users/bob/mylist/movie_1` as `alice`)** -> `PERMISSION_DENIED`
4. **Unverified email token write** -> `PERMISSION_DENIED`
5. **Identity spoofing (`ownerId: "bob"` inside `/users/alice`)** -> `PERMISSION_DENIED`
6. **Shadow field injection (`isAdmin: true` in `/users/alice`)** -> `PERMISSION_DENIED`
7. **Invalid enum (`accent: "neon"`)** -> `PERMISSION_DENIED`
8. **Client-forged timestamp (`createdAt: 2020-01-01`)** -> `PERMISSION_DENIED`
9. **Immutable field tampering (changing `ownerId` on update)** -> `PERMISSION_DENIED`
10. **Oversized ID poisoning (200-char `itemKey`)** -> `PERMISSION_DENIED`
11. **Oversized string poisoning (10KB `title`)** -> `PERMISSION_DENIED`
12. **Blanket list query on `/users` collection** -> `PERMISSION_DENIED`
