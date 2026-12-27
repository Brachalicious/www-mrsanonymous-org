# Roadmap — pre-production full test

## Current page and departure checks
- [x] Confirmed all four previously shared pages remain public and visible in preview at desktop/phone sizes and on the live Board; no private pages were newly shared. Select Pages and All topics to see all four.
- [x] Added optional native Android App pause/background listeners and computer focus departure protection, with an internal-iframe exception. Desktop/phone browser checks exercised native-bridge simulations, hidden/return and focus departure; Resources/Tools/Board and Pages/Notebooks stay unlocked. All 229 automated tests passed. Actual Android Home/recent-apps is not verified.
- [ ] Verify real Android Home/recent-apps behavior; requires the Android source and a real-device check, including whether its App plugin is installed.

## Undo sharing and Board organization
- [x] Removed all four public notebook listings only; retained all four shared pages and all 27 private notebooks / 23 pages. Phone/desktop checks verified empty Notebooks, four Pages and topic filtering. Independent page visibility requires publishing to reach the live site; native app not exercised.
- [x] Move pushpins and notebook clips outside clipped paper/cover surfaces and space post rows. Desktop/phone browser checks passed for full board pins, reveal/blur, topic filtering and no horizontal overflow; private notebook cover was not exercised signed in.

## Separate community boards
- [x] Separate Pages and Notebooks with preserved warning/anonymous protections, database topic filtering, posting-date sorting, refresh and 12-post screens.
- [x] Desktop and phone-sized browser checks: latest shared notebook/page present, reveal/blur, topic/reload, oldest/newest ordering, empty filter/clear, refresh and Tell Your Story boards. Independent review found no high/critical issues; native Play app not exercised.

## Launch protection and all-country verification
- [x] Keep privacy-mode internal links in the router (replace history without a full-document departure); relock only on hidden screen, page departure or sign-out, not visible focus changes. Verified repeated Resources/Tools clicks, unchanged history length, simulated background/return and sign-out lock signals on desktop and Android WebView-sized visits; all 223 tests pass. Real Android Home/recent-apps and authenticated sign-out were not exercised.
- [x] Relock Calculator synchronously on hidden screen and page departure; returning remains locked until passcode entry. Browser verified simulated departure/return and repeated unlock on home and Resources at desktop/phone sizes; 220 tests pass. Shared root covers every route, including agreement and legal pages. Full-document departures also lock; native phone background notifications and recent-app snapshots remain unverified.
- [x] Inline black/hidden document protection before downloaded styling or hydration; calculator URL, saved disguise and simulated Android WebView verified with failed styles and held scripts, then normal calculator/unlock. Ordinary browser remains available. Real native splash remains unverified.
- [x] Phone and desktop checked all 73 country choices, region reset and mascot shelter replies. Automated shelter/funding checks covered all 2,608 region options; all 217 tests pass. Does not verify provider eligibility, vacancies or real-world service availability.
- [ ] Verify real Play app splash and launch behavior; requires Android source and a real-device check.

## Resource region filters
- [x] Share the session-selected region with the common saved/unsaved reply generator; browser verified unsaved guide on phone and desktop: NY funding, California next reply with previous NY message untouched, Ontario shelter, return to Resources and country reset. All 214 tests pass. Saved-account persistence and native Play app not rechecked.
- [x] Add state, province and district options for all 73 listed countries; preserve country-level listings and filter explicitly regional services. Reset incompatible choices on country changes and keep the region in the Resources URL.
- [x] Desktop and phone: all 73 country choices expose regions; verified NY local listings, Australia/UK filtering, national listings retained, country-change reset and reload persistence. All 210 tests pass; build OK. Native Play app not exercised.

## Evidence files and folders
- [x] Journal: evidence folders, add files or a whole folder (device file menu incl. Drive/iCloud), send one file or a whole folder out via share menu or download/zip, move, rename, delete. Phone check as a temporary test user: add, send, zip, move, reload, delete; test files cleaned up.
- [ ] Android Play app: confirm file picking and sending/downloading work inside the WebView (needs native file-chooser and download handling); awaiting user's choice on Drive connection method.

## Guide answer quality
- [x] Replace mixed US/Israel answers with Israel-specific crisis, danger, shelter, financial, legal, youth, LGBTQ+ and faith-community guidance when Israel is selected; preserve explicitly requested other countries. Show labeled resource links instead of long raw addresses, with safe external-opening confirmation unchanged. All 199 tests and typecheck pass; phone/desktop chat checks confirmed local answers, clean labels and safe-link confirmation with no page errors. Await user examples for any remaining weak answers.

## Translation meaning review
- [x] Follow-up flow sweep: fixed mascot creation/load errors being hidden behind disabled-query pending state; bounded all guide list/load/create/save/delete waits without automatic write retries; stopped identical DOM writes from causing translation request loops and restore source when switching to an unsupported translation. Read shared DOM/attribute translator, language context, auth, home/footer mascot entry points, workspace/thread/chat, all five guidance storage functions, disabled API, emergency custom/story translation and plan exports. Browser verified home/footer failure states, unsaved questions, language changes and AI-off response on phone/desktop in both system appearances; saved conversation create/ask/reload/delete rechecked. Emergency sending not exercised; exports remain English and full machine/native-language review remains unavailable. No existing user records or permission changes.
- [x] Repair translation failure handling: bounded requests, failure cooldown, successful-only caching, stale-text guards, and offline navigation/headings in all 24 languages. Show service-unavailable status rather than silently presenting English as translated. Guide no longer waits for optional profile reads; unsaved guide works during authentication. Phone/desktop verified with blocked profile reads and a real account: ask, save, reload/read back, delete, Hebrew fallback and return to English; no page errors. External Google translation still returns 429, so full automatic translation remains blocked outside our control.
- [x] Add contextual personal-safety terminology for all 24 language choices and a complete Hebrew homepage headline; check tools/plan headings in 96 phone/desktop page visits, no overflow, Hebrew regression tests pass.
- [x] Read safety-bearing UI/source paths: navigation/footer, home/about/audience, dashboard, journal/editor/bodycam, Board, resources/external-opening, agreement/privacy/signup/deletion/download, safety-plan fields/print/export, emergency SMS, guidance and server references. Add safe-state/code-word Hebrew terms and reject כספת mistranslations of personal-safety text in dynamic translation. Existing records, emergency numbers, permissions and financial/organization names unchanged; 184 tests pass. Browse 16 routes at phone/desktop in light/dark system preferences; some captures precede hydration and guidance remained loading, so these are not full translated-flow verification.
- [ ] Complete full-text meaning review across every language/page: automatic translation service is rejecting requests in this environment, leaving uncatalogued English text visible; full native-speaker validation is not available.

## Homepage purpose and pathways
- [x] Rewrite women, girls and storytelling paths; describe resources, phonebook, incident recordings and safety tools without inviting personal outreach. Phone/desktop presentation and Resources navigation checked; no page errors, build OK.

## Android installation and device reset
- [ ] Match the published Android link-verification file to package org.mrsanonymous.app with the upload and Google Play signing fingerprints.
- [x] Distinguish Chrome shortcuts from app installation without promising removal of browser badges.
- [x] Add confirmed device reset that removes local private data and locks without deleting online accounts.
- [x] Verify fresh direct-site opening after reset, calculator launch protection, phone layout and signed-in local sign-out; nine regression tests pass, no page errors.
- [ ] Badge-free Android package and automatic uninstall cleanup: requires native Android project changes; unavailable in this website checkout.

## Calculator disguise palette
- [x] Restore the calculator to theme red / black / white only: black shell, white number keys with black text, red operator column, black top-row keys with white outlines; gray number keys and gray label removed. Added calc theme tokens (red from the site primary) and a palette regression test.
- [x] Installed Calculator now launches on black (manifest theme/background #000000) and the browser address/status bar turns black while covered, restoring the site color on unlock. Phone and desktop verified: setup passcode, relock on relaunch, wrong code shows a normal result and stays locked, correct code unlocks; no page errors; 192 tests pass.
- [ ] Home-screen Calculator icon artwork: unchanged red/white artwork; only redo if the user asks.

## Videos & Articles
- [x] Add trusted video and reading links under Resources with existing sharing, phonebook saving and safe external opening.
- [x] Verify the section and external-opening confirmation on desktop and phone sizes.

## Hebrew display
- [x] Honor selected Hebrew regardless of country or location; verified selection, reload persistence, switching back to English, and unchanged US 911 numbers; 11 regression tests passed.

- [x] Run all automated tests (65 pass, 0 fail)
- [x] Confirm build is clean
- [x] Verify signed-out flows: terms gate, legal pages readable, mascot guide (unsaved), Quick Exit, emergency panel, resources, board, download page, footer warning
- [x] Verify signed-in flows: dashboard, journal save/persist, safety plan autosave/persist, notebook create/open, guidance workspace, board, tell-your-story, inbox, settings, delete-account, admin denial for non-admin
- [x] Check publish state / unpublished changes
- [x] Report pass/fail per feature

## Additional international and financial resources
- [x] Add supplied links to the relevant country lists and resource sections without duplicate entries in the same section.
- [x] Extend built-in guide answers and verify resource navigation and country matching (38 tests; all 20 links and signed-out UK guidance checked).

## Emergency panel country support
- [x] Sweep emergency surfaces: corrected Women/Girls emergency links, installation wording, safety-plan/export prompt and new guide responses; synchronized all Resources country choices with emergency profiles and fixed country-loading mismatch. Nine public pages checked in browser; journal, export and support handling read in source; 129 tests passed. Not an official-service verification or live call/text test.
- [x] Make the current country visible beside the safety controls; 58 tests passed, all 43 named countries checked in Hebrew and English through both call controls, Israel and Hebrew persist after reload, phone layout fits, and no page errors.
- [x] Remove leftover US-only 911 wording outside the US; 13 tests passed, seven country call destinations checked, Israel persists after reload, phone panel fits, and no page errors.
- [x] Country picker in the emergency panel (explicit device choice > profile country > locale guess), with persistence across reload.
- [x] Verify per country in the preview: US, GB, CA, AU, NZ, FR, IL, ES, DE — correct call numbers, text button only where genuinely available, accurate note otherwise, no page errors, panel fits at 390x844.
- [x] Keep the US-only National Domestic Violence Hotline box to the US.

## Calculator appearance confirmation
- [x] Match the home-screen calculator artwork to smooth red, black and white and make both installation manifests launch on black; phone-sized preview confirms Calculator title and icon loading. Native Google Play artwork and splash require an Android app update; site changes remain unpublished.
