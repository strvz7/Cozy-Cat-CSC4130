# Cozy Cat — Complete Transformation & Unlock Guide (No Cheats)

This guide gives **exact, discrete steps** to transition Cozy Cat from **any starting state `A` to any target state `B`** using only normal gameplay (zero cheats), even if the cat's 12-tag memory buffer is completely full of its current variation.

---

## Quick Rule Refresher

- Cozy Cat remembers your **last `12` trait tags** (`default`, `fat`, `energetic`, `pampered`).
- **Tag values per action**:
  - **`+1 default`**: `Feed` (kibble), `Sleep`, `Pet`
  - **`+2 fat`**: `Fish` (snack), `Play` with **Fish doll**
  - **`+1 energetic`**: `Play` with **Yarn ball** or **Mouse toy**
  - **`+2 energetic`**: `Play` with **Mouse rod**
  - **`+1 pampered`**: `Bath`, `Toilet`, `Wash Hands`
  - **`+2 pampered`**: `Play` with **Teddy bear**
- **When a transition fires**:
  - From **Default** → any variation: needs **`≥ 4` tags** of the target variation.
  - From an **active variation `A`** → any other variation `B` (including `Default`): needs **`≥ 4` tags** of `B` **and** `B` must lead `A` by **`+2` tags**.
  - **Worst-case rule (full 12/12 buffer of `A`)**: pushing **`7` tags of `B`** leaves `5` of `A` and `7` of `B` (`7 ≥ 5 + 2`) → **guaranteed transformation!**
- **How to keep bars open without ruining your tags**:
  - Need lower **Mood** so you can `Play` or `Pet`? Use **Bath** (`Mood -2`, adds `+1 pampered`—note it only helps toward `Pampered`, or wait ~4.5 min/bar for natural decay).
  - Need lower **Hunger** so you can `Feed` or `Fish`? Use **Sleep** (`Hunger -1`, adds `+1 default`) or **Toilet** (`Hunger -1`, adds `+1 pampered`).
  - Need lower **Energy** so you can `Sleep`, `Bath`, or `Wash Hands`? Use **Play** with **Yarn ball** / **Mouse** (`Energy -1`) or **Mouse rod** (`Energy -2`).

---

## Step-by-Step Transition Matrix (Any State A → Any State B)

### Starting from **Default (`Cozy Cat`)**

| Target State | Fastest Discrete Steps (No Cheats) | Notes |
| --- | --- | --- |
| **→ Fat (`Chonky Cat`)** | Click **Fish** **`2×`** *(or **Play** with **Fish doll** `2×`)* | `2 × (+2 fat) = 4 fat` → transforms immediately |
| **→ Energetic (`Zoomie Cat`)** | Equip **Mouse rod** & click **Play** **`2×`** *(or with free **Yarn ball**: click **Play** `4×`)* | `4 energetic` tags → transforms immediately |
| **→ Pampered (`Fancy Cat`)** | Equip **Teddy bear** & click **Play** **`2×`** *(or go to Bathroom and do **Bath / Toilet / Wash Hands** `4×` total)* | `4 pampered` tags → transforms immediately |

---

### Starting from **Fat (`Chonky Cat`)** *(worst case: 12/12 `fat` buffer)*

> **Rule**: Do **NOT** click `Fish` or play with `Fish doll` while transitioning out of Fat.

| Target State | Guaranteed Discrete Steps (Full Buffer) | Notes |
| --- | --- | --- |
| **→ Default (`Cozy Cat`)** | Do **`7` balanced actions** in any mix of **Feed**, **Sleep**, and **Pet** | Example: `Sleep` (drops Hunger) → `Feed` → `Pet` repeated until 7 total (`7 default` vs `5 fat`) |
| **→ Energetic (`Zoomie Cat`)** | **With Mouse rod**: click **Play** **`4×`** (`+8 energetic`)<br>**With free Yarn ball / Mouse toy**: click **Play** **`7×`** (`+7 energetic`) | If Mood hits `10`, wait ~4–9 min for natural decay (or use `Bath` `-2 Mood` once, then add 1 extra `Play`) |
| **→ Pampered (`Fancy Cat`)** | **With Teddy bear**: click **Play** **`4×`** (`+8 pampered`)<br>**Without Teddy bear**: go to Bathroom and do **`7` bathroom actions** (e.g. `Bath` → `Toilet` → `Wash Hands` cycle) | Bathroom combo (`Bath` `-2 Mood`, `Toilet` `+1 Mood, -1 Hunger`, `Wash Hands` `+1 Energy`) cycles cleanly |

---

### Starting from **Energetic (`Zoomie Cat`)** *(worst case: 12/12 `energetic` buffer)*

> **Rule**: Do **NOT** click `Play` with Yarn ball, Mouse toy, or Mouse rod. Remember **Zoomie Cat refuses `Sleep` when `Energy > 7`**.

| Target State | Guaranteed Discrete Steps (Full Buffer) | Notes |
| --- | --- | --- |
| **→ Default (`Cozy Cat`)** | Do **`7` balanced actions** using **Feed**, **Pet**, and **Sleep** (once `Energy ≤ 7`) | If `Energy > 7`, use `Feed` and `Pet` until Energy decays to `≤ 7` |
| **→ Fat (`Chonky Cat`)** | Click **Fish** **`4×`** (`+8 fat`) — or **Play** with **Fish doll** **`4×`** (`+8 fat`) | If Hunger is full (`10`), use **Sleep** (when `Energy ≤ 7`) or **Toilet** to drop Hunger by `-1` |
| **→ Pampered (`Fancy Cat`)** | **With Teddy bear**: click **Play** **`4×`** (`+8 pampered`)<br>**Without Teddy bear**: go to Bathroom and do **`7` bathroom actions** (`Bath` / `Toilet` / `Wash Hands`) | `Bath` lowers Mood by `-2` so you can keep doing `Toilet` (`+1 Mood`) |

---

### Starting from **Pampered (`Fancy Cat`)** *(worst case: 12/12 `pampered` buffer)*

> **Important Fancy Cat Quirks**:
> - Refuses `Feed` (kibble) when `Hunger ≥ 5`.
> - Refuses `Play` with **every toy except Teddy bear** (and Teddy bear adds `+2 pampered`, so you **cannot** go directly to `Energetic` via Play!).

| Target State | Guaranteed Discrete Steps (Full Buffer) | Notes |
| --- | --- | --- |
| **→ Default (`Cozy Cat`)** | Do **`7` balanced actions** using **Sleep**, **Pet**, and **Feed** (once `Sleep` brings `Hunger < 5`) | `Sleep` and `Pet` are never refused by Fancy Cat |
| **→ Fat (`Chonky Cat`)** | Click **Fish** **`4×`** (`+8 fat`) | Fancy Cat **always loves Fish** (never refuses Fish!). If Hunger is full, use `Sleep` (`Hunger -1`) between Fish snacks |
| **→ Energetic (`Zoomie Cat`)** | **2-Step Path (No Cheats)**:<br>1. First do **`Pampered → Default`**: `7` actions of **Sleep / Pet / Feed** (when `Hunger < 5`) → becomes **Cozy Cat**.<br>2. Now equip **Mouse rod** (`2× Play`) or **Yarn ball / Mouse toy** (`4× Play`) → becomes **Zoomie Cat**! | Returning to `Default` first removes Fancy Cat's toy-snob refusal so it will chase Yarn/Mouse/Rod again |

---

## How to Earn `pp` & Unlock All Shop Toys (No Cheats)

1. **Earn Paw Points (`pp`)**:
   - Let Hunger, Energy, or Mood decay naturally over time (`~0.67` combined bars/min).
   - Care for the cat to recover naturally decayed bars (`1 bar = 1 point`, using `max(0, gain_a, gain_b)` per action; `4` points in the hidden buffer = `+1 pp`, buffer resets to `0`).
   - Fastest `pp` cadence: `Feed` (`+2`) + `Feed` (`+2`) = `+1 pp`, or `Sleep` (`+3`) + `Pet` (`+1`) = `+1 pp`.
2. **Unlock Toys in Cozy Shop (`Shop` button in Title Bar → `Toys` tab)**:
   - **Yarn ball**: `0 pp` (Starter)
   - **Fish doll**: `10 pp`
   - **Mouse toy**: `10 pp`
   - **Teddy bear**: `12 pp`
   - **Mouse rod**: `14 pp`
   - Total to own all 4 paid toys: **`46 pp`**.
3. **Swap / Hold Toys**:
   - Open **Inventory → Toys** or hover the **Play** button on the left rail to equip/hold any unlocked toy (`Right-Click`, `Esc`, or `Put Away` restores normal cursor).
