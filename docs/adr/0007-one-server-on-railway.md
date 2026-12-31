# One server on Railway runs the site and the Rooms

The website and the Room server are one program, with Rooms in memory and Takes and Clip videos on its disk. It runs as a single Railway service. On the Free plan it may sleep when nobody is connected, which is fine because there are no Rooms to lose then. [ADR 0009](./0009-free-always.md) keeps that service on Railway Free.

ADR 0003 planned Vercel with Supabase, because Vercel functions couldn't hold live connections. They now can, but separate copies of a function don't share memory or a disk, and uploads through them are limited to a few megabytes. Rooms, Takes and uploads would all need rebuilding. Splitting the site onto Vercel and keeping the Room server elsewhere was also rejected: it still needs the second host, and adds a second thing to deploy.

## Consequences

- A deploy or restart ends every open Room.
- It cannot run as more than one copy. Growing past one server means moving Rooms out of memory first.
