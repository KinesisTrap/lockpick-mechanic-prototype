---
title: Lockpicking System
category: Heist Systems
status: Playtest Ready
version: 0.1
last_updated: 2026-06-21
---

# Lockpicking System

## Purpose

The Lockpicking System allows players to gain access to locked doors, chests, safes, archives, and other secured objects during exploration and heist scenarios.

The system is designed to:

- Create tension during infiltration.
- Reward investment into Lockpicking skill.
- Provide visible progress on every successful attempt.
- Avoid hard-locking the game due to failed rolls.
- Integrate with the Scene Noise system.
- Offer a fast and intuitive tabletop experience.

---

## Core Concept

Each lock consists of a number of pins represented by colored D6 dice.

When lockpicking begins, the Adventure Book reveals the lock combination. The player knows the target positions of all pins and must align them through successive attempts.

Example:

```text
Lock #17

Blue = 3
Green = 5
Yellow = 2
```

The objective is to fix all lock pins in their target positions.

---

## Components

### Lock Dice

The core game includes five colored D6 lock dice:

- Blue D6
- Green D6
- Yellow D6
- Red D6
- White D6

Each die represents a single lock pin.

Only the dice specified by the lock profile are used during a lockpicking attempt.

### Modifier Dice

Modifier Dice represent a character's lockpicking expertise.

These dice are provided by the character's Lockpicking Skill and are rolled during every lockpicking attempt.

Modifier Dice allow players to manipulate lock dice and accelerate progress.

---

## Lock Difficulty

Lock difficulty determines the number of pins required to open the lock.

| Difficulty | Pins |
|---|---:|
| Easy | 3 |
| Medium | 4 |
| Hard | 5 |

Examples:

### Easy Lock

- Blue
- Green
- Yellow

### Hard Lock

- Blue
- Green
- Yellow
- Red
- White

---

## Lockpicking Skill

Lockpicking Skill determines the number of Modifier Dice available to the character.

| Skill Level | Modifier Dice |
|---|---:|
| 0 | 0 |
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |

These values are subject to future balancing and playtesting.

---

## Modifier Dice

Modifier Dice are rolled together with all unresolved lock dice.

After resolving natural matches, players may apply the effects shown on their Modifier Dice.

Each Modifier Die may be used once per lockpicking attempt.

| Result | Effect |
|---:|---|
| 1 | No Effect |
| 2 | Adjust 1 unresolved lock die by ±1 |
| 3 | Re-roll all unresolved lock dice |
| 4 | Adjust up to 2 unresolved lock dice by ±1 each |
| 5 | Fix 1 unresolved pin |
| 6 | Fix 1 unresolved pin and adjust 1 additional unresolved lock die by ±1 |

After all effects are resolved, the player performs a second pin check and fixes any newly completed pins.

---

## Pin Fixation

Whenever a lock die matches its target value, that pin is considered fixed.

Fixed pins are removed from future rolls and set aside.

Example:

```text
Target:

Blue = 3
Green = 5
Yellow = 2

Roll:

Blue = 3
Green = 1
Yellow = 4

Result:

Blue pin fixed.
```

Only Green and Yellow are rolled during the next attempt.

A lock is successfully opened once all pins are fixed.

---

## Lockpicking Flow

### Step 1 — Start Lockpicking

The player declares a lockpicking attempt.

The Adventure Book provides:

- Lock Profile
- Pin Combination
- Failure Condition
- Noise Threshold

Example:

```text
Lock #17

Difficulty: Easy

Pins:
Blue = 3
Green = 5
Yellow = 2

Failure Condition:
Lock Pressure +1

Noise Threshold:
3
```

### Step 2 — Prepare Dice

The player takes all lock dice specified by the lock profile.

The player then adds all Modifier Dice provided by their Lockpicking Skill.

### Step 3 — Roll Dice

The player rolls:

- All unresolved lock dice.
- All available Modifier Dice.

### Step 4 — Check Pin Matches

Each lock die is compared to its target value.

Matching pins become fixed and are removed from future rolls.

### Step 5 — Resolve Modifier Dice

The player applies all available Modifier Dice effects.

After all effects have been resolved, pin matches are checked again and any newly completed pins become fixed.

### Step 6 — Check Lock Status

If all pins are fixed:

- The lock is opened.
- The procedure ends.

Otherwise:

- Resolve Failure Conditions.

### Step 7 — Resolve Failure Conditions

If at least one pin remains unresolved, the attempt is considered unsuccessful.

Apply the lock's Failure Condition.

Default:

```text
Lock Pressure +1
```

### Step 8 — Check Noise Threshold

If Lock Pressure reaches or exceeds the lock's Noise Threshold:

1. Increase Scene Noise by 1.
2. Reset Lock Pressure on this lock to 0.
3. Resolve any Scene Noise effects.

If Scene conditions allow, the player may continue lockpicking.

The process then returns to Step 3.

---

## Lock Pressure

Lock Pressure is a local tracker assigned to an individual lock.

It represents:

- Picking mistakes.
- Metal scraping.
- Wasted time.
- Mechanical clicks.
- Growing risk of attracting attention.

Unsuccessful attempts increase Lock Pressure according to the lock's Failure Condition.

Default:

```text
Lock Pressure +1
```

---

## Noise Threshold

Each lock has a Noise Threshold value.

Noise Threshold determines how much Lock Pressure can accumulate before generating 1 point of Scene Noise.

Recommended values:

| Difficulty | Recommended Noise Threshold |
|---|---|
| Easy | 2–3 |
| Medium | 2 |
| Hard | 1–2 |

The final value is determined individually for each lock.

Examples:

| Lock Type | Suggested Noise Threshold |
|---|---:|
| Cheap hotel room lock | 3 |
| Office archive lock | 2 |
| Sheriff's office lock | 1 |
| Bank safe lock | 1 |

---

## Lock Pressure Persistence

Lock Pressure is tracked separately for each lock.

If a player abandons a lock and returns later within the same scene, accumulated Lock Pressure remains.

Lock Pressure is removed when:

- The lock is successfully opened.
- The current scene ends.
- A scenario rule explicitly removes it.

This prevents players from bypassing consequences by repeatedly restarting lockpicking attempts.

---

## Scene Noise

Scene Noise is a separate system managed by the current scene.

Lockpicking does not directly generate Scene Noise.

Instead:

1. Failed attempts generate Lock Pressure.
2. Lock Pressure eventually generates Scene Noise.

Each scene defines its own consequences for accumulated Noise.

Examples:

- Patrol movement.
- Guard arrival.
- Increased suspicion.
- Alarm activation.
- Restricted access to locations.

Scene Noise rules are not part of the Lockpicking System and are defined by individual scenarios.

---

## Design Goals

The Lockpicking System should provide:

- Constant progress toward success.
- No complete progress resets.
- Clear relationship between skill and efficiency.
- Meaningful consequences for repeated failures.
- Integration with stealth and infiltration mechanics.
- Fast resolution at the table.

Players should feel that the challenge is not discovering the correct combination, but successfully opening the lock before accumulated mistakes attract unwanted attention.

---

## Current Balance Notes

Current playtest assumptions:

- Modifier strategy: greedy.
- Failure Condition: Lock Pressure +1.
- Noise Threshold recommendations:
  - Easy: 2–3
  - Medium: 2
  - Hard: 1–2
- Skill levels:
  - Skill 0: no modifier dice.
  - Skill 1: competent beginner.
  - Skill 2: reliable lockpicker.
  - Skill 3: expert lockpicker.

Target feel:

- A character with matching skill should usually open the lock with little or no Scene Noise.
- A character below the expected skill level may still open the lock, but will likely generate significant Scene Noise.
- A character above the expected skill level should feel efficient, but not completely immune to risk.

---

## Open Questions

- Should specific tools, such as high-quality lockpicks, interact with Lock Pressure or Modifier Dice?
- Should safes use this same system or receive a dedicated safecracking variant?
- Should some locks have special properties, such as rusty, silent, trapped, reinforced, or unstable?
- Should certain character abilities allow pre-fixing one pin before the first roll?
