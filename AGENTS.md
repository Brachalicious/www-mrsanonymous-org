<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Render the phone navigation overlay through a portal into document.body, with a viewport-height shell and independently scrolling links; the blurred sticky header otherwise confines fixed descendants to its own height.
- Keep both install manifests on the same URL-based identity and set calculator installation metadata globally, not through temporary page effects, so navigation cannot revert the launcher appearance.
- Anchor the emergency options panel independently to viewport top and bottom safe bounds, with internal scrolling, so trigger size and text wrapping cannot push its top off-screen.
- Reserve a fixed bottom emergency dock outside the independently scrolling app content, using one shared safe-area height token, so safety controls never cover reading text or links.
- Allow Terms and Privacy reading before acceptance, with a return-to-agreement action; all other content retains the agreement and calculator gates.
- Keep an emergency street address while the reader stays inside the uncertainty radius of the GPS fix that produced it, and re-look-up on a real move or a meaningful accuracy gain; requiring exact coordinate equality wipes a good address on ordinary GPS jitter.
- Guidance uses route-addressed threads, owner-scoped Cloud storage and recovery-lock checks; a browser-safe knowledge base under `src/lib/guidance/` ranks specific phrases above generic keywords so common site questions stay local. Any external AI fallback must fail closed until provider access, cost restrictions, and sensitive-data safeguards are verified.
- The AI guidance path stays switched off while the app is public: the guidance API route must answer without ever reaching the AI gateway so no credits can be spent.
- Resolve text parser dependencies per package without a global entities override or alias; email rendering and chat markdown require different compatible versions.
- Defer database queries outside auth-state callbacks so session-lock acquisition cannot deadlock sign-in.
- Board moderation requires authenticated server-side admin checks; remove public visibility without deleting private notebooks, and atomically deliver policy notices through existing owner-scoped support threads, deriving both writer and author inside the database function.
- Persist trigger warnings on notebooks and pages and display their union before reader reveal; pinned_at orders only owner-scoped notebook pages, preserving independent board ranking.
- Individual admin account deletion requires a server-verified admin, explicit confirmation, protected admin identities, and checked database/storage cleanup before deleting the auth identity.
- Account bans use server-verified admin actions, Auth bans, and minimal retained nickname/browser registration identifiers; do not fingerprint devices or claim anonymous people cannot evade bans.
- Board text screening runs in database write triggers, hides flags for human review, and never calls the AI gateway; private unshared content is not screened. Admin approval records exact-text hashes atomically with report resolution, so edited text is screened again without granting writers approval access.
- App support acknowledgments are generated atomically by database triggers with null authors; contact ownership is derived from a verified bearer token, never caller-supplied IDs.
- The public installation page bypasses the terms overlay but not the calculator lock; installation never requires an account.
- Assign immutable sequential account numbers through profile lifecycle triggers in a separate admin-only RLS table; admin-verified account, board, and support fetchers read references with the caller's RLS client, keeping identifiers out of public and owner profile responses. Delete references with profiles without resetting the sequence.
- Recover unfinished note text from owner/editor-scoped sessionStorage after hydration; write on input, clear on successful save, sign-out and Quick Exit, and never silently autosave private drafts to localStorage or Cloud.
- Board browsing filters only already-visible stories by existing topic tags and sorts by shared_at (creation fallback for legacy records); keep these browser-safe rules independent of page pinning and moderation.
- Country-specific guidance requires support intent or an exact country/organization query and ranks above generic resources, so unrelated geography questions do not receive survivor advice.
- Text-to-police buttons are offered only where texting emergency services is a general public service; registration-only, TTY-only or accessibility-desk lines must be hidden and explained in a note with the number to call instead.
- Resource video and article collections use the existing safe external-opening confirmation rather than embedded players, preventing unwanted playback and blocked third-party frames.
- Honor explicit language selection independently of country; country selection controls emergency numbers, not whether the selected language can display.
- Keep the emergency country picker visible in the shared navigation and protect changing emergency-number labels from DOM translation; all safety surfaces must use the same country selection rather than infer destinations from language.
- Resources and emergency selectors share the stored country; new guide answers apply that country without rewriting previously saved conversations, and safety-plan export labels must not assume a US destination.
- Device reset requires explicit confirmation, local auth sign-out and app-scoped storage clearing before reloading a clean URL; never infer uninstall or delete Cloud accounts automatically, since browser shortcuts share origin data and uninstall is not observable.
- Resolve ambiguous safety interface phrases through the browser-safe contextual dictionary before automatic translation, so isolated words do not become financial terms.
- Cache only successful translations; pause blocked requests and bound waits. Auth readiness precedes optional profile reads. Bound guide requests without replaying writes; disabled queries never imply active loading.

- Routes declare staticData.sitemap explicitly.
- Hide-history is on by default; only a stored "0" (explicit opt-out) disables it, in every reader including the inline root script.
- Hide the menu Download App entry inside the installed app (Capacitor/Android WebView/standalone), detected client-side after hydration.
