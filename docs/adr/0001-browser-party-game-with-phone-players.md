# Browser party game with phones as Player devices

The game is a free web app hosted on Vercel, built like Jackbox: one Host Screen shows the game, and Players join from their phone's browser with a Room Code and record their Takes on the phone. We rejected the PC-to-PC online model Dub Night Live uses (every player needs a copy and a PC mic) and The Choicer Voicer's one-PC local model (its main complaint is the lack of online play). Only the Host Screen needs a computer, and the same setup works in a living room or over a stream.

## Consequences

- Every phone has its own microphone delay, so each Player's delay must be measured and corrected.
- Vercel functions can't hold long-lived connections, so real-time Room state needs a separate service.
- There's no voice chat between Players, which removes the safety risk The Choicer Voicer's developer cited for not shipping online play.
