# November 30 game rollout

The menu and progression changes merged in #88 and #86. The production Worker serves main at `a3b554a53bb8a4ebd120f22fbe54eb381458b3e1`, web edition `f23addf99c22`. Local lint, 722 tests, the production build, and the main Game checks run passed. PR #3 was closed as superseded with its branch preserved.

## Sculpt

The candidate fixes gesture cancellation, exact charges, river grading, natural arch clearance, legacy terrain preservation, and passive landscaping. The test harness checks all 22 browser cases, including a compound edit followed by an IndexedDB reload. A local Worker round-tripped the exact world and named-slot bytes containing arches and strata. The connected Android phone formed a hill, mountain, and arch. The same three shapes were visible after the browser reopened the updated private candidate. Raise also completed on the 328-element Switchyard City fixture on Android.

All twelve formations were built through the Sculpt engine and captured using the game renderer at two angles. The canyon test follows the visible floor from overhead. Narrow river strokes benefit from that camera angle. Busy-city frame timings in the local synthetic profile cover CPU phases. They leave physical device frame pacing and iPhone Safari/WebView checks open.

[Landforms](sculpt/landforms.webp) · [Alternate views](sculpt/alternate-views.webp) · [Canyon comparison](sculpt/canyon-comparison.webp)

## Shared Islands

The current editor opens authenticated rooms with owner, builder, and visitor roles. It supports invitations, connection recovery, revision-fenced edits, compact terrain deltas, group operations, live Sculpt, activity, project markers, and service starts. The Region pilot validates both ferry landings and requires the two owners to approve the shared timetable. The islands retain their own treasuries and passenger simulation.

An isolated local Worker applied migrations 0012 and 0013. Its smoke tests exercised membership, role checks, single-use invites and revocation, conflicting edits, reconnect receipts, paid Sculpt, projects, and both ferry approvals. The integrated browser test exercised the existing game menus, room creation, invitation, a builder placing a house, owner activity, and the Region tab.

A separate hosted Cloudflare Worker and D1 database passed the two-account room and placement flow. The hosted ferry rehearsal required both owners to approve, kept both treasuries unchanged and closed the route on both sides. Turning the flags off blocked access. Restoring the active version recovered the same room and its committed house.

Shared Islands and Region use independent activation controls. The final candidate also routes Quick Sculpt stamps and edits to existing rail routes and formations through room authority. These follow-ups passed local checks. Physical iPhone coverage and a hosted rerun of the final changes remain release checks.
