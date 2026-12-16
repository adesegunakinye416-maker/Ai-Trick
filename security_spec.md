# Security Specification: Weekly AI Tools Media Management System

## 1. Data Invariants

1. **Zero-Trust Catch-All**: All paths not explicitly matched in `firestore.rules` deny all reads and writes (`allow read, write: if false;`).
2. **Verified Admin Gate (`isAdmin`)**: All mutations (`create`, `update`, `delete`) on `/mediaAssets/{assetId}` and `/sectionAssignments/{slotId}` require an authenticated user with `request.auth.token.email_verified == true` who is either the bootstrapped project administrator (`statuspilot.dev@gmail.com`) or exists in `/admins/$(request.auth.uid)`.
3. **Strict Schema & Boundary Enforcement**:
   - Every string field enforces `.size() <= maxLength` matching `firebase-blueprint.json`.
   - Every ID path variable (`{adminUid}`, `{assetId}`, `{slotId}`) is validated via `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars) on single-document operations (`get`, `create`, `update`, `delete`).
   - All `create` and `update` operations enforce exact key allowlists via `hasAll` and `hasOnly`, and `update` operations enforce action-specific `affectedKeys().hasOnly(...)`.
4. **Temporal & Identity Integrity**:
   - `createdAt == request.time` on `create`; `createdAt` is immutable on `update`.
   - `updatedAt == request.time` on both `create` and `update`.
   - `uploadedByUid == request.auth.uid` on `MediaAsset` create, and `updatedByUid == request.auth.uid` on `SectionAssignment` create/update.
5. **Query Enforcer (No Blanket Reads)**:
   - Public `list` queries on `/sectionAssignments` are permitted only when `resource.data.visible == true` (or when the caller is `isAdmin()`).
   - Public `list` queries on `/mediaAssets` are permitted only when `resource.data.isPublic == true` (or when the caller is `isAdmin()`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated Write**: Creating a `MediaAsset` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Creating a `MediaAsset` with `email == 'statuspilot.dev@gmail.com'` but `email_verified == false` -> `PERMISSION_DENIED`.
3. **Non-Admin Authenticated Write**: Creating a `MediaAsset` as a regular user (`user@example.com`) -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Create**: Creating a `MediaAsset` with an extra field `isSuperVerified: true` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Update**: Updating a `MediaAsset` with an undeclared field `hacked: true` -> `PERMISSION_DENIED`.
6. **Identity Spoofing (`uploadedByUid`)**: Admin creates a `MediaAsset` with `uploadedByUid` set to a different UID -> `PERMISSION_DENIED`.
7. **Timestamp Forgery (`createdAt`)**: Admin creates a `MediaAsset` with a past client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Field Mutation**: Admin updates `createdAt` or `id` on an existing `MediaAsset` -> `PERMISSION_DENIED`.
9. **Resource Poisoning (Oversized String)**: Admin sets `title` to a 500-character string (exceeding `maxLength: 160`) -> `PERMISSION_DENIED`.
10. **Invalid Category Enum**: Admin creates a `MediaAsset` with `category: 'Invalid Category'` -> `PERMISSION_DENIED`.
11. **Insecure HTTPS URL Bypass**: Admin creates a `MediaAsset` with `secureUrl: 'javascript:alert(1)'` -> `PERMISSION_DENIED`.
12. **Unauthorized Blanket List Query**: Unauthenticated client lists `/sectionAssignments` without filtering `where('visible', '==', true)` when hidden docs exist -> `PERMISSION_DENIED`.
