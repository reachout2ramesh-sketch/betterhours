# MotionSites design notes

## Reference chosen
**Reelmark** from the free MotionSites Web Builder examples: https://motionsites.ai/?prompt=reelmark-v2

Why it fits: it is social by nature, gives the first viewport one clear focal point, and uses a curved row of moving cards as its signature. That maps naturally to a squad activity rail.

## What Better Hours takes from the method
- Start from one reference rather than mixing several unrelated templates.
- Keep the first screen to one headline, one short explanation, one main action and one signature visual.
- Give the card rail a gentle curved perspective, slow drift, pointer drag and clear mobile swipe behaviour.
- Use a narrow palette and a deliberate type pairing.
- Animate the entrance once, while respecting `prefers-reduced-motion`.
- Check desktop and mobile at real viewport sizes; fix overflow, readability and the two weakest areas.

## What is original here
The name, copy, product layout, card illustrations, palette and app interactions are Better Hours-specific. We did not copy Reelmark's brand, written prompt or media.

## Review status
The code includes the responsive styles and reduced-motion behaviour. A browser screenshot pass could not run in this environment because the installed browser is blocked from opening local preview URLs, so do not treat visual QA as complete.

## Source repository
https://github.com/Motionsites-AI/claude-skill
