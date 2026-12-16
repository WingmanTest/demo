# Still Here audio

| File | Track | Author | Source | License |
| --- | --- | --- | --- | --- |
| gothic_lullaby.m4a (AAC 128 kbps stereo, 48 kHz) + gothic_lullaby.mp3 fallback | "Gothic Lullaby", ambient walking track (2:33) | The user | Made by the user with Suno | The user's own track |

Encoded from the user's walk_loop_pick_B.wav; 0.04 s of leading near-silence trimmed. Looped in-game with a 3.5 s equal-power crossfade (src/music.js). ?music=0 mutes.

| qg_intro.m4a (AAC 80 kbps mono, 48 kHz) + qg_intro.mp3 fallback | Prologue quest giver (Homesteader) intro speech, one take (30 s) | The user | Made by the user with ElevenLabs | The user's own generated voice |

Encoded from the user's qg_intro_full.wav. Played by src/voice.js when the Homesteader's intro dialogue opens; text chunks are synced to cue times in src/quest.js (INTRO_CUES). ?music=0 or ?voice=0 mutes it (timed auto-advance still runs).
