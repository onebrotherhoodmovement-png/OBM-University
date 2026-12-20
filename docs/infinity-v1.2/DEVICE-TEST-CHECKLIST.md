# Physical-device test checklist (not yet run)

I have no physical Android or iOS device, so these checks could not be done. Please run them on the review deployment (`/infinity/v1.2/`) and send back the results. A failed row is useful information, not a problem.

Devices: ☐ Android phone (Chrome) ☐ iPhone (Safari) ☐ Desktop Chrome ☐ Desktop Safari ☐ Desktop Firefox ☐ Desktop Edge

## Audio (Audio tab)
| # | Step | Expected | Android | iPhone | Desktop |
|---|---|---|---|---|---|
| A1 | Tap "Test my device's voice" | You hear a sentence | | | |
| A2 | Tap "Read my plan aloud" | Reading starts; progress shows "part N of M" | | | |
| A3 | Tap Pause, wait 5 s, tap Play | Stops; resumes from the start of the current sentence | | | |
| A4 | Tap Stop | Stops; shows idle | | | |
| A5 | Change Speed while reading | Next sentence speaks at the new speed | | | |
| A6 | Pick a different voice | Next sentence uses it; choice still selected after reload | | | |
| A7 | Skip ⏭ and ⏮ | Jumps one part | | | |
| A8 | Lock the screen mid-read | Note what happens (many phones stop speech) | | | |
| A9 | Device with all voices removed / speech disabled | Clear message, no crash | | | |
| A10 | Paste a transcript, "Find key concepts", "Read it aloud" | Concepts listed; reads aloud | | | |

## Mobile and slow networks
| # | Step | Expected | Android | iPhone |
|---|---|---|---|---|
| M1 | Run the water example on Wi-Fi | Completes; note seconds | | |
| M2 | Same on mobile data | Completes; note seconds and data used | | |
| M3 | Tap Cancel mid-search | Stops at once; no results | | |
| M4 | Switch to airplane mode mid-search | Clear error, no partial plan | | |
| M5 | Open Knowledge map, tap fields | One branch opens at a time; labels readable | | |
| M6 | Rotate the phone | Layout adapts, no sideways scrolling | | |
| M7 | Repeat the same search | "Loaded from this device's cache" and fast | | |
| M8 | Does the page ever freeze or reload itself (memory)? | No | | |

## Saved plans
| # | Step | Expected |
|---|---|---|
| S1 | Set level/format/size to non-defaults, Save, reload, change all controls, Open | Controls return to the saved values; same plan shown |
| S2 | Export JSON, open the file | Shows settings, catalog revision and cost info |
