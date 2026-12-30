# Accounts hold Scripts and voices, not videos

An Account stores the Scripts of a person's Clips and the Dubs they keep. A Kept Dub is its Script, its assignments and its Takes. Video files are never stored, so Mouthful is still not a clip host (ADR 0004).

Storing everything was considered. Clips run to about 20 MB each, so Supabase's free 1 GB would hold about 50 across everybody, and we would be hosting video other people own. A minute of Takes is about 0.4 MB.

Our own server is the only thing that reads or writes the tables. The browser uses Supabase to sign in and nothing else, then sends its token to us. Row Level Security is on with no policies, so the public key opens nothing. The rules about Takes already live on this server, because that is where Takes are until the Room closes, and one gate is easier to check than two.

A Dub contains other people's voices, and they may have no account. So each Player's browser holds a key for its own voice, and the Account side stores only a hash of it. That key removes the voice from the Dub for everybody who kept it.

## Consequences

- A Kept Dub of a Video file Clip only plays on a device that has that Clip in My Clips. YouTube Clips and the Starter Set play anywhere.
- Someone who clears their browser's data can no longer remove their own voice themselves.
- Signing in is optional everywhere. Without Supabase settings the server runs as before, with accounts hidden.
- A free Supabase project pauses after a week without activity. While it is paused, Rooms still work and accounts don't.
