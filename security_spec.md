# Firestore security and profile media

## Scope

`firestore.rules` controls requests from Firestore clients. Unmatched requests are denied. Trusted administrators and server credentials operate outside these rules and require separate access controls. The local fallback store has its own validation. A Git push alone does not verify the rules deployed to a database.

## Identity and visibility

- A signed-in owner can get their own `users/{uid}` and `accounts/{uid}` documents. Listing either collection is denied. The users collection uses its own UID, email and timestamp checks. Client account writes require a verified email.
- The optional `accounts/{uid}.website_theme` accepts midnight-purple, obsidian, slate-blue, soft-light or rosewood. Account preference changes use the owner update path. Media counter changes use a separate update path. Browser storage also remembers the last palette on the device.
- Profiles, custom links and social settings have public reads under their collection rules. Disabling a link in the interface does not make its stored URL confidential. Username claims allow individual public lookups and deny listing. Claims require a verified owner. A profile create or rename requires a matching claim after the write. The claim itself can exist without a profile.
- Profile events allow qualifying visitor submissions and reject signed-in self-events. Reading events requires a signed-in profile owner. The connection test document permits public get.

## Profile writes

Clients need a verified email and ownership of the profile ID. Creation validates the 57 base fields, optional personalization, request timestamps and a false verification flag. A trusted administrator must decide whether to grant or revoke a badge. Never infer verification from a username. Review historical badges against trusted records before deployment. Ordinary edits and renames preserve a stored boolean. Deleting and recreating a profile does not restore a badge automatically.

Updates allow only the named social, appearance, QR and identity fields, personalization and the server update timestamp. The profile ID, creation timestamp, verification state and unknown historical fields cannot change. No field may be removed. Only personalization may be added. The existing ID must match the owner, creation time must be a timestamp and verification must be boolean. Administrators must repair malformed protected fields.

Rules validate affected groups. They do not audit every untouched historical value. An invalid group can require repair together with the requested edit. Changed usernames are checked against the username rules. Changed avatar and cover paths must be null or match the owner's supported path format. Existing legacy paths may remain unchanged. Biographies allow up to 300 characters. The optional public personalization map validates its 12 fields, theme and color, visibility flags, text, sizing and icon references. Movie IDs span 1?100, Cat 1?120 and Aesthetic 1?434.

## Media

- Individual media metadata and chunk documents can be fetched publicly under their ID checks. Metadata listing requires ownership and chunk listing is denied. Keep private information out of these files.
- New metadata requires a verified owner, an owner path, matching filename, request creation time and an account counter increment. The pre-write counter must be below 20. Metadata and chunks cannot be updated in place. Chunk creation checks the post-write parent owner and index. Deletion checks the current owner.
- The global metadata ceiling is 6 MiB and 20 chunks. Avatar metadata allows images up to 3 MiB and seven chunks. Cover metadata allows images up to 5 MiB and twelve chunks. The storage image formats are JPEG, PNG, WebP and GIF. Backgrounds also accept MP4 and WebM. The profile cover picker uses static images.
- Each new encoded chunk is limited to 600,000 characters. The seventh avatar chunk and twelfth cover chunk have smaller limits. Rules check declared types, lengths and chunk bounds. They cannot decode the data, validate GIF frames or guarantee that all chunks exist and match the declared byte count.
- The avatar upload code and local upload handler check GIF structure, a maximum canvas of 512 ? 512 and up to 120 frames. The local upload handler also checks file signatures and declared types. Direct Firestore writes do not run application code.
- The Firestore media reader retains the previous 6 MiB limit and up to 20 chunks for existing files. The HTTP route checks detected signatures, bucket compatibility and declared MIME type, allowing missing or generic declarations. It does not reapply new avatar GIF limits to older images. Legacy reads require resolvable files and safe two-part paths. No files are migrated automatically.

## Verification

Run the project tests for static rule checks and media fixtures. To exercise actual authorization decisions, start a local Firestore emulator with this rules file and project ID `demo-tinki`. Set `FIRESTORE_EMULATOR_HOST` to `127.0.0.1:<port>` and run `npm test -- tests/profile-rules.emulator.test.ts`. The suite uses synthetic identities and an emulator-only administrative request to seed historical values. It skips when the variable is absent.
