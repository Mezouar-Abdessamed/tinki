# Firebase readiness

- [x] Add shared Firebase JS SDK initialization with the supplied configuration
- [x] Enable direct email/password registration and private users/{uid} account records
- [x] Guard dashboard pages using the hydrated Firebase session
- [ ] Deploy users/{uid} owner-only rules and verify real email signup/login — requires Firebase project owner access
- [ ] Migrate existing profile editing and media permissions for unverified email accounts — current rules require verification; requires owner-approved rules deployment

- [x] Run the existing regression tests and inspect public pages on desktop and mobile
- [x] Check live Firebase authorized domains and anonymous Firestore access
- [x] Show Google domain failures promptly and distinguish profile access errors from missing pages
- [x] Retry Google sign-in after domain authorization without requiring a reload
- [x] Confirm published Google sign-in reaches the username-claim step on tinki.lovable.app
- [x] Authorize id-preview--4298c200-b131-45d9-9756-df2793a16d49.lovable.app in Firebase Authentication
- [ ] Authorize 4298c200-b131-45d9-9756-df2793a16d49.lovableproject.com (the preview inside the Lovable editor) in Firebase Authentication — requires Firebase project owner access
- [x] Fix Firestore profile rules exceeding the 1,000-expression limit; claims and profile edits pass in the emulator
- [ ] Deploy the updated firestore.rules to the configured named database — requires Firebase project owner access
- [ ] Verify the real Google username claim, profile save, photos, and signed-out public readback after rules deployment
- [ ] Verify migration of existing Cloud accounts and media — requires access to the source and destination data; do not delete the old backend