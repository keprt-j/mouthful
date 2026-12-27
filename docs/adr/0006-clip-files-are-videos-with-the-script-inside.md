# A downloaded Clip is a normal video with its Script inside

My Clips live in browser storage, which can be cleared, so a Player needs a copy of their own. A downloaded Video file Clip is the edited video with the Script, and any music track, added after its end in a block that players skip. It plays anywhere, nothing is re-encoded, and opening it in the Clip editor brings back every Role and line. A YouTube Clip has no video to give, so its file is the Script as JSON.

We rejected a zip of video plus Script, which the research suggested, because the Player could not simply watch it. We rejected giving only the video, because every line would have to be marked again.

The cost: an app that re-encodes the video, as some chat apps do, drops the Script. The file is then an ordinary video. Files already downloaded must keep opening, so the format carries a version number.
