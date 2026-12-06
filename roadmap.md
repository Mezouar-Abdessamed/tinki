# Firebase readiness

- [x] Add shared Firebase JS SDK initialization with the supplied configuration
- [x] Enable direct email/password registration and private users/{uid} account records
- [x] Guard dashboard pages using the hydrated Firebase session
- [ ] Deploy users/{uid} owner-only rules and verify real email signup/login — requires Firebase project owner access
- [ ] Migrate existing profile editing and media permissions for unverified email accounts — current rules require verification; requires owner-approved rules deployment

- [x] Run the existing regression tests and inspect public pages on desktop and mobile
- [x] Check live Firebase authorized domains and anonymous Firestore access
- [x] Show Google domain failures promptly and distinguish profile access errors from missing pages
- [ ] Authorize tinki.lovable.app and id-preview--4298c200-b131-45d9-9756-df2793a16d49.lovable.app in Firebase Authentication — requires Firebase project owner access
- [ ] Review and deploy firestore.rules to the configured database — requires Firebase project owner access; public reads currently return PERMISSION_DENIED
- [ ] Verify real Google login, profile save, photos, and signed-out public readback — blocked by the Firebase settings above and no Firebase test session
- [ ] Verify migration of existing Cloud accounts and media — requires access to the source and destination data; do not delete the old backend