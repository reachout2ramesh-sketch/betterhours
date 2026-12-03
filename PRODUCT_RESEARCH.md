# Better Hours: product and competitor research

**Reviewed:** 3 December 2026  
**Purpose:** Decide what Better Hours should become, using both competitor strengths and critical user feedback. This is qualitative product research, not a statistically representative survey.

## Product category

Better Hours belongs in the overlap between:
- social study / coworking spaces,
- lightweight accountability groups,
- daily planning and task follow-through,
- shared focus sessions.

It should not compete as a stopwatch or screen-time dashboard. Those functions are easy to copy and easy to replace with a phone's built-in tools.

## Products reviewed

| Product | Useful pattern | What Better Hours should take from it |
|---|---|---|
| [YPT / Yeolpumta](https://play.google.com/store/apps/details?id=com.pallo.passiontimerscoped) | Persistent study groups, friends' activity, subject-based progress, shared accountability | Give each small group a reason to check back during the week, not only while a timer is running |
| [Forest](https://www.forestapp.cc/) | A shared focus session has a visible stake; friends can join the same session | Make doing something together feel meaningful, but keep the controls simple |
| [StudyStream](https://www.studystream.live/) | Public study rooms, pinned partners, task lists, social feed, streaks and stats | Show that people are around and make it easy to reconnect with familiar people |
| [Focusmate](https://www.focusmate.com/) | A specific commitment at the beginning and a check-in after the session | Ask what someone intends to do, then let them mark it complete |

Sources include current product listings and descriptions. Feature availability, pricing, ratings and age restrictions can vary by platform and region.

## What critical feedback tells us

### Forest: don't make familiar actions harder

Public Forest community discussions in September and October 2026 include longtime users saying they changed earlier five-star reviews to two stars or one star after the redesign. Repeated complaints included extra taps to start another session, losing quick access to favourites, and difficulty finding familiar features. Other comments mention bugs and saved session data not behaving as expected.

Sources:
- https://www.reddit.com/r/forestapp/comments/1wdixkw/is_it_just_me_who_doesnt_like_the_new_aesthetic/
- https://www.reddit.com/r/forestapp/comments/1wai7cp/switching_back_to_old_ui/
- https://www.reddit.com/r/forestapp/comments/1wg761j/im_frustrated/
- https://play.google.com/store/apps/details?id=cc.forestapp

These are public user reports and self-reported review changes, not an independently verified sample of all one- and two-star ratings.

### StudyStream: reliability is part of the product

Recent negative written feedback on its Google Play listing describes an update loop after updating, crashes while typing messages, failed or delayed chat sends, difficult registration, repeated refreshes to enter a room, and room/profile statistics not updating. App Store feedback also mentions premium pricing being hard for students to afford and asks for more meaningful milestones.

Sources:
- https://play.google.com/store/apps/details?id=live.studystream.app
- https://apps.apple.com/in/app/studystream/id6461722416

The review extracts available for this pass did not reliably expose each review's individual star value, so these are classified as critical written feedback, not all labelled as one- or two-star reviews.

### YPT: small social details matter

YPT's store listing highlights groups and realtime rankings. One Google Play reviewer explicitly requested a separate friends list and direct friend comparison rather than relying only on groups. Recent third-party review analysis also identifies concerns around ads, UI changes, login loops and timer bugs.

Sources:
- https://play.google.com/store/apps/details?id=com.pallo.passiontimerscoped
- https://appinsider.io/apps/ypt-study-group-1441909643

## Open-source projects inspected

These are research references, not code copied into Better Hours.

| Repository | License / activity checked | Useful idea | Decision |
|---|---|---|---|
| [HabitSync](https://github.com/jofoerster/habitsync) | BSD-3-Clause; 350 stars; repo metadata updated Dec 2026 | Shared habits, friend challenges, weekly goals, progress comparisons | Best reference for cooperative accountability beyond a timer |
| [Bonfire](https://github.com/MinitJain/bonfire) | AGPL-3.0; 5 stars; updated Nov 2026 | Invite-code rooms, stable participant seats, presence, server-authoritative room state | Useful architectural reference; do not copy code into this differently licensed project |
| [Motixion](https://github.com/xevrion/Motixion) | MIT; 6 stars | Tasks, friends, points, weekly consistency, shared progress | Useful feature reference; avoid importing its large points/reward economy |
| [Cuppa](https://github.com/RenDev00/cuppa) | MIT; updated Feb 2026 | Fast entry, live room presence, clear status changes | Good interaction reference, but room data is in memory and disappears on restart |
| [Study XP](https://github.com/malakelsadek/studyxp) | No repository license found during review | Shared room tasks and visible member progress | Read for product inspiration only; do not copy code without a license |
| [StudySync](https://github.com/franc13e/StudySync) | No repository license found during review | Shared schedules, group chat, streaks and tasks | Read for product inspiration only; do not copy code without a license |

## Product decision

The retention loop should be:

1. **Make a small daily plan.** One intention is enough; it should take seconds.
2. **Let the squad see it.** Friends can see who has checked in, without exposing private task lists.
3. **Follow through.** Mark the plan done when it is done.
4. **Encourage each other.** A lightweight cheer is enough; no chat feed or public follower system is needed.
5. **Build a weekly rhythm.** A cooperative target of three check-ins per person each week gives the group a reason to return. Missed days do not break a streak or punish anyone.

Shared focus rooms remain a tool for doing the work together, not the whole reason to open the app.

## What not to build yet

- A global public feed, stranger matching, or open rooms.
- Always-on video, camera, microphone, or screen sharing.
- Noisy notifications or guilt-based streaks.
- A complex XP economy, shop, badges everywhere, or competitive screen-time rankings.
- A second timer mode before the squad loop proves useful.

These features increase moderation, privacy, reliability and support costs before the core value is validated.

## How to tell whether the change works

Watch a few simple product signals:
- How many squads add a second member?
- What share of squads reach three check-ins per person in a week?
- Do people return to the squad board after their first check-in?
- Do friends use cheers, and does that lead to a later check-in?

Use aggregate counts. Do not turn private intentions into public analytics or collect message contents for analytics.
