# Research: Can Mouthful stay free forever?

Researched 2026-12-31. Claims cite their sources inline. Unless a claim is marked **[inferred]** or **[unverified]**, the source is primary: the vendor's official pricing page, docs, terms, or a first-party HTTP response fetched that day. **[inferred]** means I applied a published rate or limit to Mouthful's own code and hosting facts; it is my reading, not a vendor statement. Live production behaviour of `https://mouthful.up.railway.app` was checked with a read-only fetch of the homepage.

This note does not change application code. It answers whether the current shape of Mouthful can stay free with no payment method and no charges.

---

## Verdict

Mouthful can stay at $0 with no card if the owner leaves Railway Hobby or Pro, switches the workspace to Railway's lasting Free plan, and accepts sleep, a 0.5 GB volume, 0.5 GB RAM, and the `mouthful.up.railway.app` address. Railway Free does not expire, needs no credit card, and stops the service when the monthly $5 of usage is gone. Always-on Railway is Hobby at $5 a month, which the owner does not want. Supabase Free can keep accounts and Workshop rows with no card, inside published quotas, and it pauses after a week of low activity. If Railway Free's $5, 0.5 GB RAM, or 0.5 GB volume cannot hold this game, the smallest no-rewrite pivot that can stay free is one Oracle Cloud Always Free VM: same Node process, WebSockets, local disk, HTTPS. That path needs a card on file for identity, with Oracle stating the card is charged only after the account is upgraded. Render Free, Koyeb Free, Fly.io without a card, Cloudflare Workers, Cloud Run, and Vercel can host pieces of this game for free; they drop disk, sleep through Rooms, or need a rewrite of Rooms and Takes.

A hosting pivot is optional for remaining at $0 on Railway Free. A pivot is required if "free forever" also means always-on, a custom domain on the Railway container, or usage above Railway Free's monthly $5.

---

## What this app needs from a host

Mouthful is one Node process: Next.js plus a WebSocket Room service (`server/index.ts`). Rooms live in memory. Takes and Room Clip videos live on disk under `RAILWAY_VOLUME_MOUNT_PATH`, `DATA_DIR`, or `.data`. Production is one Railway replica (`railway.json`: RAILPACK, `npm run build`, `npm start`, healthcheck `/`, `numReplicas: 1`). README asks for a volume at `/app/.data`. ADR 0007 chose that one server because Vercel functions could not hold Rooms, Takes, and uploads well.

Accounts and the Workshop use Supabase when `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` are set. Kept Dub Takes go to the Supabase Storage bucket `dub-takes` (`src/server/supabaseAccounts.ts`). Phones need HTTPS for the microphone (README; ADR 0001). YouTube Clips play in YouTube's player; the server checks a video with `https://www.youtube.com/oembed` (`src/server/workshop.ts`, `src/lib/youtubeClip.ts`). Sign-in is Google or Discord OAuth (`src/lib/account.ts`). The homepage at `https://mouthful.up.railway.app` loaded on 2026-12-31.

When this note was written, the Room server allowed up to 800 MB of Takes and Room videos together, one Room up to 400 MB of Clip media, and one Take up to 20 MB. Those caps sat above Railway Free's 0.5 GB volume. ADR 0009 later lowered them to 400 MB stored, 160 MB of Room videos, 80 MB of Room Takes, and 40 MB for one Clip video.

The server pings every WebSocket every 15 seconds (`server/index.ts`). README says an open Room keeps Railway awake because the server pings every device.

---

## 1. Railway after a trial, Hobby, or Pro period

### Can it keep running on Free with no payment method and no charges?

**Yes, if the workspace is on the Free plan.** Railway's Free plan costs $0 a month, includes $5 of resource usage each month, and needs no credit card. The $5 resets every billing cycle and does not roll over. The Free plan does not expire (https://docs.railway.com/pricing/free-plan; https://railway.com/pricing).

New accounts start with a 30-day Trial: a one-time $5 grant, higher limits, no sleep, and custom domains. After 30 days or when that $5 is spent, the trial ends and services stop. The owner can then switch to the Free plan from the Plans page and redeploy, or upgrade to Hobby or Pro (https://docs.railway.com/pricing/free-plan; https://railway.com/pricing). Railway's deployments docs also mention "Being demoted from Hobby to free" as a reason a deploy may need a redeploy (https://docs.railway.com/deployments/reference).

Hobby is $5 a month and includes $5 of usage. Even unused, the $5 subscription is charged. Pro is $20 a month and includes $20 of usage. Both need a credit card (https://docs.railway.com/pricing/plans; https://docs.railway.com/pricing/faqs; https://railway.com/pricing). Hobby is the plan Railway names for always-on services (https://docs.railway.com/pricing).

If the owner stays on Hobby or Pro after a trial, Railway will charge. The lasting $0 path is Free.

### What is free now

| Item | Free plan | Source |
|---|---|---|
| Price | $0 / month | https://railway.com/pricing |
| Credit card | Not required | https://docs.railway.com/pricing/free-plan |
| Monthly credit | $5 of usage, resets each cycle, does not roll over | https://docs.railway.com/pricing/free-plan |
| Hours | No separate hour cap. Usage is billed by the minute while awake, against the $5 | https://docs.railway.com/pricing/free-plan |
| Sleep | Yes. Sleeps after 5 to 10 minutes without outbound traffic; wakes on the next request. Sleeping compute is not charged | https://docs.railway.com/pricing/free-plan; https://docs.railway.com/deployments/serverless |
| Always-on | No. Hobby and above run always-on | https://railway.com/pricing; https://docs.railway.com/pricing |
| RAM / CPU | Up to 0.5 GB RAM and 1 vCPU per service | https://docs.railway.com/pricing/plans; https://railway.com/pricing |
| Volume | 1 volume, 0.5 GB | https://docs.railway.com/pricing/free-plan; https://docs.railway.com/volumes/reference |
| Ephemeral disk | 1 GB | https://docs.railway.com/pricing/plans; https://docs.railway.com/deployments/reference |
| Railway domain | A `*.up.railway.app` domain per service | https://docs.railway.com/pricing/free-plan |
| Custom domain | Container services: no. Static Websites: 1. Trial: yes | https://docs.railway.com/pricing/free-plan |
| Outbound bandwidth | Container egress is $0.05 / GB and draws from the same $5. $5 alone is about 100 GB | https://docs.railway.com/pricing/free-plan; https://docs.railway.com/pricing |
| Static Website bandwidth | Unmetered, and does not count against the $5 | https://docs.railway.com/pricing/free-plan |
| HTTPS | Railway issues Let's Encrypt certificates on custom domains; the Railway domain is served over HTTPS | https://docs.railway.com/networking/domains/working-with-domains |
| Projects / services | 1 project, up to 3 services, 1 replica | https://railway.com/pricing; https://docs.railway.com/pricing/plans |

Usage rates that the $5 buys: RAM $10 / GB / month, CPU $20 / vCPU / month, egress $0.05 / GB, volume $0.15 / GB / month (https://docs.railway.com/pricing; https://docs.railway.com/pricing/plans). Railway's Free plan page says $5 covers about a month of 500 MB RAM around the clock, or 0.25 vCPU around the clock, or 100 GB egress, and that real usage draws from all of them at once (https://docs.railway.com/pricing/free-plan).

**[inferred]** A Free Mouthful container that stays awake all month at the 0.5 GB RAM cap uses the whole $5 on RAM before CPU, egress, or the volume. Sleep is what makes Free last. An open Room keeps the process awake, so a busy month can exhaust the $5 even with sleep the rest of the time.

Sleep is based on outbound traffic. A service that keeps sending, including a WebSocket, stays awake (https://docs.railway.com/pricing/free-plan; https://railway.com/pricing). Next.js telemetry is listed as outbound traffic that can prevent sleep (https://docs.railway.com/deployments/serverless). The first request after sleep can be slow, and may return 502 (https://docs.railway.com/deployments/serverless).

### What happens when free credit runs out

When the $5 runs out, services stop until the next billing cycle or until the owner upgrades. Volumes and bucket files are kept (https://docs.railway.com/pricing/free-plan). Free needs no credit card (https://docs.railway.com/pricing/free-plan). **[inferred]** With no card on file, Railway has no payment method to charge for overage, so the site goes offline for the rest of the cycle.

Trial volumes are deleted 30 days after trial credits expire unless the account upgrades (https://docs.railway.com/pricing/free-plan). After leaving a paid plan, Railway says it deletes data on this timeline after warning: Free or Trial, 30 days after expiry; Hobby, 60 days after cancellation; Pro, 90 days after cancellation (https://docs.railway.com/pricing/plans). **[unverified]** I did not confirm whether "expiry" on Free means the monthly $5 running out, or leaving the Free plan.

Hobby and Pro bill usage above the included credit. The Hobby FAQ on the pricing page says usage above $5 is charged as total usage; the plans doc says the extra charge is the delta above $5 (https://railway.com/pricing; https://docs.railway.com/pricing/plans). Canceling Hobby or Pro stops deployments to prevent further charges; the plan stays active until the end of the billing cycle, and usage for that cycle is still charged (https://docs.railway.com/pricing/faqs; https://railway.com/pricing). A hard usage limit can take workloads offline (https://docs.railway.com/pricing/cost-control).

### Fit for this exact app

Railway Free can run the same container, WebSocket server, volume, and HTTPS Railway domain. Limits that bite this game:

- 0.5 GB RAM on Free, versus 1 GB on Trial (https://docs.railway.com/pricing/plans). **[unverified]** I did not measure Mouthful's resident memory.
- 0.5 GB volume. At the time of writing, the server's stored-media cap was 800 MB (`src/server/live.ts`). ADR 0009 later lowered that cap to 400 MB.
- Sleep, with a cold start, unless a Room or other outbound traffic keeps it awake.
- No custom domain on a Free container service. Production today is `mouthful.up.railway.app`, which Free still provides.
- $5 monthly usage. Always-on is paid.

---

## 2. Supabase lasting free tier

**Yes.** The Free plan is $0 / month. Free projects pause after 1 week of inactivity. Limit of 2 active projects (https://supabase.com/pricing). Paid plans require a credit card on file (https://supabase.com/docs/guides/platform/get-set-up-for-billing). The Free plan listing does not ask for a card.

Accounts and Workshop rows fit this product: Postgres, Auth, and Storage. Mouthful stores Scripts, Workshop listings, and Kept Dub Takes in Supabase. Takes for Kept Dubs go to Storage (`dub-takes`). ADR 0008 already records that a free project pauses after a week without activity, and that Rooms still work while accounts do not.

### Pause and inactivity

Supabase pauses Free Plan projects that show low activity over a 7-day period. A project is inactive if it does not receive sufficient user database activity. Typically a few user requests to the database each day over the previous week is enough to keep it from being paused. Visiting the dashboard or making API calls can prevent a pause after the warning email. A paused project can be restored from the dashboard for up to 1 year. Paid projects are not paused for inactivity (https://supabase.com/docs/guides/platform/free-project-pausing; https://supabase.com/pricing).

On the Free Plan, a paused project can be resumed only if its database is 1 GB or smaller (https://supabase.com/docs/guides/platform/project-transfer/pause-project).

### Quotas that matter for Mouthful

| Item | Free | Source |
|---|---|---|
| Database size | 500 MB per project | https://supabase.com/pricing; https://supabase.com/docs/guides/platform/billing-on-supabase |
| File storage | 1 GB | https://supabase.com/pricing |
| Max upload | 50 MB | https://supabase.com/pricing |
| Egress | 5 GB, plus 5 GB cached egress on the pricing page | https://supabase.com/pricing |
| Monthly active users | 50,000 | https://supabase.com/pricing |
| API requests | Unlimited | https://supabase.com/pricing |
| Realtime messages | 2 million / month | https://supabase.com/pricing |
| Realtime peak connections | 200 | https://supabase.com/pricing |
| Edge Function invocations | 500,000 | https://supabase.com/docs/guides/platform/billing-on-supabase |
| Custom domains | Not included | https://supabase.com/pricing |
| Automatic backups | Not included | https://supabase.com/pricing |

Mouthful's Rooms use this server's WebSockets, so Supabase Realtime is unused unless that changes. Auth, database rows, and `dub-takes` Storage are the live Free quotas. A Kept Dub is capped at 8 MB (`MAX_DUB_BYTES` in `src/server/accounts.ts`). **[inferred]** 1 GB of Storage holds on the order of a hundred such Dubs if they sit near the cap, and more if they are smaller. ADR 0008 already treats 1 GB as too small for Clip videos, which is why videos stay off Supabase.

### What happens at the quota

On Free, exceeding quota brings a notice. Continued excess leads to service restrictions under the Fair Use Policy: pausing projects, read-only database, or HTTP 402. Restrictions for usage limits lift when the quota refills at the next billing cycle, or immediately by upgrading to Pro (https://supabase.com/docs/guides/platform/billing-faq). On Free, that excess leads to a service stop. Charges start after the organization is upgraded.

Pro starts at $25 / month. Spend caps on Pro are on by default (https://supabase.com/pricing).

---

## 3. Always-free or free-forever alternatives

Checked against this shape: one long-lived Node process, WebSockets, local disk or a free persistent store, HTTPS, custom domain optional.

| Host | Stay free with no card? | Sleeps? | Disk persists? | Host this app without a rewrite? |
|---|---|---|---|---|
| Railway Free | Yes. $5 / month usage, no card | Yes, 5–10 min without outbound traffic | Yes, 0.5 GB volume | Yes, with Free limits |
| Railway Trial | Yes, 30 days, $5 once, no card | No | Yes, 0.5 GB | Yes, then it ends |
| Railway Hobby / Pro | No. $5 or $20 / month plus usage | No | Yes, larger volumes | Yes, paid |
| Render Free | Yes, if no payment method is added | Yes, 15 min without inbound traffic, including WebSocket messages | No. Free cannot attach a disk; local files vanish on spin-down, restart, or deploy | Process can start. Takes and Room videos do not survive. Needs a store rewrite, or paid disk |
| Fly.io Free, no card | $1 once, expires in 7 days. Machines stop after 5 minutes of runtime | Forced stop after 5 min without a card | Volumes exist, but the no-card credit does not last | Lasts 7 days, then stops |
| Fly.io Free, with card | Lasting $5 / month only with a card. Over $5 auto-moves to Developer and bills the whole month | Machines can stop when idle if configured; always-on costs money | Yes, volumes up to 5 GB on Free | Can run the process. Lasting free needs a card, and overage charges |
| Oracle Cloud Always Free | Always Free resources last for the life of the account. Signup asks for a card; Oracle says it is not charged unless the account is upgraded | No platform sleep. Idle VMs may be reclaimed | Yes. 200 GB block volume in the home region | Yes. One VM can run the same Node process, disk, and WebSockets. HTTPS and a public IP are the operator's job |
| Google Cloud Free Tier, Compute Engine | Free Tier needs a billing account. Trial signup asks for a card. After trial, a paid billing account is required to keep resources | No | Yes, 30 GB-months standard persistent disk on the free e2-micro | Process can run. 1 GB / month outbound from North America cannot serve this game's video and Takes |
| Google Cloud Run | Same billing-account requirement | Scales to zero when idle | No. Filesystem is in-memory and gone when the instance stops | WebSockets work, with a request timeout up to 60 minutes. Disk and one long-lived Room process need a rewrite or paid always-on |
| Cloudflare Workers Free | Workers Free exists by default | Workers are request-scoped. The current Node process cannot run as-is | Local disk is unavailable. Durable Objects SQLite is 5 GB on Free | Hosting this shape needs a rewrite onto Workers / Durable Objects / R2 |
| Cloudflare Containers | Free column is N/A. Included usage is on Workers Paid, $5 / month minimum | Can sleep after a timeout | Instance disk is listed; persistence model is not a mounted volume like Railway | Closest Cloudflare container path, and it is paid |
| Koyeb Free Instance | Pricing FAQ says the `free` web Service is never charged. The same FAQ says Koyeb requires a credit card | Yes, after 1 hour without traffic | No. Free cannot attach Volumes | Process can start. Disk does not persist. Card required |
| Northflank Sandbox | "Start free", but a valid payment method is required | No. Always on | Volumes are listed | Can run a container. Card required, so it fails "no payment method" |
| Vercel Hobby | $0, usage caps, extra usage cannot be purchased | Functions are request-scoped | Shared disk across invocations is unavailable | ADR 0007 already rejected this shape. Function max duration is 300 s on Hobby |

### Railway

Covered in section 1. Sources: https://railway.com/pricing, https://docs.railway.com/pricing/free-plan, https://docs.railway.com/pricing/plans, https://docs.railway.com/volumes/reference, https://docs.railway.com/deployments/serverless.

### Render Free

Free web services cost $0 / month with 512 MB RAM (https://render.com/pricing). The first-deploy tutorial says no payment is required (https://render.com/docs/your-first-deploy). Free services spin down after 15 minutes without inbound traffic, including WebSocket messages, and take about a minute to spin up. Local filesystem changes are lost on spin-down, restart, or redeploy. Free web services cannot attach persistent disks. 750 Free instance hours per workspace per calendar month; spun-down time does not count. Hobby includes 5 GB outbound bandwidth; with no payment method, exceeding bandwidth suspends Free services for the rest of the month (https://render.com/docs/free; https://render.com/docs/faq; https://render.com/pricing). Custom domains and managed TLS are supported on Free web services (https://render.com/docs/free).

Render can run Node and WebSockets. It cannot keep Mouthful's disk Takes for free.

### Fly.io

Every new account starts on Free: $1 of credit with no card, expiring after 7 days, and $5 of usage every month once a card is added. Without a card, each Machine is stopped after 5 minutes of continuous runtime. When the $5 with a card runs out, the organization moves to Developer automatically and the whole month is billed at standard rates (https://fly.io/docs/about/free-trial/; https://fly.io/docs/about/pricing/). Smallest always-on Machine is $2.19 per 30 days. Volumes are $0.15 / GB / month. First 10 single-hostname certificates are free (https://fly.io/docs/about/pricing/).

Fly.io can run this app. Lasting free use needs a card, and crossing $5 starts charges. The smallest always-on Machine is 256 MB RAM at $2.19 per 30 days; 512 MB is $3.69 (https://fly.io/docs/about/pricing/). Mouthful is a Next.js server, so 256 MB may be too small. **[unverified]** I did not measure Mouthful's resident memory.

### Oracle Cloud Always Free

Always Free resources last for the life of the account, in the home region (https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm). Compute: up to two `VM.Standard.E2.1.Micro` AMD VMs (1 GB RAM, 1/8 OCPU) and Ampere A1 capacity equivalent to 2 OCPUs and 12 GB RAM. 200 GB block volume. 10 TB / month outbound. Signup asks for a credit card; Oracle says the card is not charged unless the account is upgraded (https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm). After a trial, Always Free resources remain. Free accounts stay active if used within the past 60 days (https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-What_Happens_When_the_Promotion_Expires.htm). Idle Always Free VMs may be reclaimed if, over 7 days, CPU 95th percentile, network, and (for A1) memory all stay under 20% (https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm). Ampere A1 capacity can fail with "out of host capacity".

A VM can run `npm start`, keep files on the boot volume, accept WebSockets, and terminate HTTPS with a free Let's Encrypt certificate (https://letsencrypt.org/). That is a host move, plus process supervision, firewall, and certificate renewal. Game code can stay as it is.

### Google Cloud free tier

The Free Tier does not expire, and a billing account is required (https://docs.cloud.google.com/free/docs/free-cloud-features). Trial signup requires a credit card. If the trial ends without upgrade, resources stop and are deleted after a grace period (same page). Compute Engine Free Tier: one non-preemptible e2-micro in `us-west1`, `us-central1`, or `us-east1`, 30 GB-months standard persistent disk, and 1 GB outbound from North America per month (https://docs.cloud.google.com/free/docs/free-cloud-features; https://cloud.google.com/products/compute). Cloud Run Free Tier includes 2 million requests, with 1 GB outbound from North America on request-based billing (https://docs.cloud.google.com/free/docs/free-cloud-features; https://cloud.google.com/run/pricing). Cloud Run WebSockets are long-running requests, timeout default 5 minutes and max 60 minutes, and an open WebSocket makes the instance bill as instance-based (https://docs.cloud.google.com/run/docs/triggering/websockets). Cloud Run's filesystem is in-memory and does not persist when the instance stops (https://docs.cloud.google.com/run/docs/container-contract).

e2-micro can run the Node process. 1 GB monthly egress cannot carry Room videos and Takes. Cloud Run cannot keep local Takes.

### Cloudflare

Workers Free: 100,000 requests / day, 10 ms CPU per invocation (https://developers.cloudflare.com/workers/platform/pricing/; https://developers.cloudflare.com/workers/platform/limits/). Durable Objects are on Free with SQLite only: 100,000 requests / day, 13,000 GB-s / day, 5 GB SQLite (https://developers.cloudflare.com/durable-objects/platform/pricing/). Incoming WebSocket messages bill at 20:1; outgoing messages are free (same page). R2 Free: 10 GB-month, 1 million Class A, 10 million Class B, free egress (https://developers.cloudflare.com/r2/pricing/). Containers have no Free allotment; included usage is on Workers Paid at $5 / month (https://developers.cloudflare.com/containers/pricing/).

Cloudflare can host a rewritten Mouthful for free at small scale. It cannot run the current Node server as-is.

### Koyeb

One `free` web Service: 512 MB RAM, 0.1 vCPU, 2 GB SSD, Frankfurt or Washington, D.C. Volumes are unavailable on Free. It scales to zero after 1 hour without traffic (https://www.koyeb.com/docs/reference/instances; https://www.koyeb.com/docs/faqs/pricing; https://www.koyeb.com/docs/run-and-scale/scale-to-zero). Koyeb requires a credit card, with a $29 pre-authorization hold. The pricing FAQ also says that entering a card charges the prorated amount for the selected plan, and that the selected plan at signup is Pro, after which the owner can downgrade to Starter (https://www.koyeb.com/docs/faqs/pricing). The marketing pricing page currently emphasizes paid Pro / Scale plans (https://www.koyeb.com/pricing); the lasting free instance is documented in the Instances and pricing FAQ pages.

Koyeb Free cannot keep disk Takes, and it asks for a card.

### Northflank

Sandbox is listed as Free, always on, no sleeping, up to $20 / month of resources, 2 services. "A valid payment method is required to help prevent abuse." Entering a card verifies it; charges apply on Pay as you go (https://northflank.com/pricing). Custom domains and TLS are listed on Sandbox.

Northflank can run this container shape. It requires a payment method, so it does not meet no-card free forever.

### Vercel

Vercel Hobby is $0 with monthly caps, including 4 CPU-hours and function duration of 300 s. Exceeding Hobby limits pauses the feature until 30 days pass. Hobby accounts cannot purchase additional usage (https://vercel.com/docs/plans/hobby; https://vercel.com/pricing). ADR 0007 already rejected Vercel for Rooms, Takes, and uploads. Vercel remains connected on GitHub; the owner says it is disabled.

---

## 4. Smallest pivot that keeps the game free forever

Prefer one server if a free host can do that.

### First choice: stay on Railway, on Free

No rewrite. After Trial, Hobby, or Pro, switch to Free, keep one replica, keep the volume, keep `*.up.railway.app`. Accept sleep, 0.5 GB RAM, 0.5 GB disk, and a monthly stop if $5 is used up. Keep Supabase on Free. Keep YouTube embeds. Skip a custom domain, or accept that a Free Railway container cannot attach one.

This is the smallest change. It stays free only while usage fits $5 and the volume fits 0.5 GB.

### If Railway Free cannot hold the game: one Oracle Always Free VM

Same process: `npm run build` and `npm start`. Rooms stay in memory. Takes and Room videos stay on the VM disk. Workshop and accounts stay on Supabase Free. HTTPS comes from Let's Encrypt on the VM or a free certificate in front of it. Custom domain is optional.

What changes: deploy target, process manager, firewall, certificate renewal, backups of the disk. Game rules, WebSocket protocol, Workshop, and accounts stay.

Card: Oracle asks for one at signup and says the card is charged only after the account is upgraded. A small temporary verification hold may appear (https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm). Idle reclaim and the 60-day unused-account rule still apply.

Google e2-micro is the other always-on VM, and its 1 GB monthly egress rules it out for this game.

### If a rewrite is required

Needed when the host has no persistent disk, or cannot run a long-lived Node process:

| Part | Today | Rewrite if the free host cannot keep it |
|---|---|---|
| Rooms in memory | One Node process, one replica | Move Room state to a Durable Object, Redis, or database, or pin Cloud Run to one instance and accept timeout reconnects |
| Disk Takes and Room videos | Local `.data` | Store in R2, Supabase Storage, or another free object store. Room media is capped at 160 MB per Room so it fits Railway Free's volume. Supabase Free's 1 GB would still fill quickly if those videos moved there |
| Workshop | Supabase rows, or a local file store without Supabase | Can stay on Supabase Free |
| Accounts | Supabase Auth plus Postgres, Kept Dub Takes in `dub-takes` | Can stay on Supabase Free. Watch 1 GB Storage and 5 GB egress |

Render Free and Koyeb Free force the disk rewrite. Cloudflare Workers force the Rooms and disk rewrite. Cloud Run forces disk off the instance and WebSocket reconnects. Vercel forces the same split ADR 0007 already rejected.

Do not split the site onto Vercel and keep a second Room host unless the second host is itself free. That split still needs a long-lived server.

---

## 5. Hard spending risks already in this stack

### Railway usage

Hobby is $5 / month even at zero usage. Pro is $20 / month. Usage above included credit is billed: RAM, CPU, egress, volume (https://docs.railway.com/pricing/plans; https://railway.com/pricing). A card on Hobby or Pro is how overage gets charged. Free stops instead of charging, and only while the workspace stays on Free. Agent usage is a separate meter with a default hard limit of $5 on Hobby and $20 on Pro (https://docs.railway.com/pricing/cost-control). Builds are free (https://docs.railway.com/pricing/plans). PR deploys, if enabled, run extra copies that are billed (https://docs.railway.com/pricing/faqs).

### Supabase overage

Free excess leads to restriction (https://supabase.com/docs/guides/platform/billing-faq). Spend starts if the organization is upgraded to Pro ($25 / month) or if paid add-ons are turned on. Custom domains on Supabase are a paid add-on: $10 / month per domain per project on Pro, and unavailable on Free (https://supabase.com/pricing). The same pricing page also lists a Custom Domain add-on starting from $100 / month in the add-on strip; the plan comparison table is the figure used here. Kept Dub audio uses Storage and egress. Pausing is an availability risk. Paused projects are not charged (https://supabase.com/docs/guides/platform/billing-faq).

### Custom domain

A domain name is bought from a registrar. I did not price registrars here. On Railway Free, a container service cannot use a custom domain; Hobby includes 2 custom domains (https://docs.railway.com/pricing/free-plan; https://docs.railway.com/networking/domains/working-with-domains). Railway issues Let's Encrypt certificates at no extra Railway fee on plans that allow custom domains (https://docs.railway.com/networking/domains/working-with-domains). Render Hobby includes 2 custom domains, then $0.25 / domain / month (https://render.com/pricing). Production today uses the free Railway hostname, so a custom domain is optional spend.

### YouTube

Mouthful plays YouTube Clips in YouTube's iframe player and checks availability with `https://www.youtube.com/oembed`. A live oEmbed request on 2026-12-31 returned JSON with no API key. The IFrame Player API does not require authorization (https://developers.google.com/youtube/terms/developer-policies). YouTube may set quotas on YouTube API Services (https://developers.google.com/youtube/terms/api-services-terms-of-service). I did not find a first-party page that prices oEmbed or iframe playback. The spending risk is policy and availability: YouTube can stop embedding, and a taken-down video breaks that Clip (ADR 0005). If the YouTube Data API is enabled, projects get a default quota of 100 `search.list` calls, 100 `videos.insert` calls, and 10,000 units per day combined for all other endpoints (https://developers.google.com/youtube/v3/getting-started). Mouthful's Workshop check uses oEmbed, and playback uses the iframe player.

YouTube Developer Policies forbid charging users to watch embedded content (https://developers.google.com/youtube/terms/developer-policies). Mouthful is already free to play.

### GitHub

GitHub Free includes unlimited public repositories (https://docs.github.com/en/get-started/learning-about-github/githubs-plans). Standard GitHub-hosted Actions runners are free in public repositories. Private repositories on Free include $12 of compute usage per month; with no payment method, usage stops when that is consumed (https://docs.github.com/en/billing/concepts/product-billing/github-actions). This repo has no `.github` workflows in the tree I checked. Railway builds from GitHub; Railway builds are free (https://docs.railway.com/pricing/plans). GitHub spend appears if the repo is private and Actions run past the included amount with a card on file, or if a paid GitHub plan is chosen.

### Email

Current sign-in is Google or Discord OAuth. The privacy page says those providers share name, email, and profile picture. Mouthful does not send its own mail.

Supabase's built-in Auth SMTP sends only to the project's team addresses, at 2 emails per hour, on every plan. Custom SMTP works on Free (https://supabase.com/docs/guides/auth/auth-smtp). Email sign-in would need a mail provider. I did not price those providers. Oracle Always Free includes 3,000 emails / month if that path were used (https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm). Render Free blocks outbound SMTP ports 25, 465, and 587 (https://render.com/docs/free).

### Other spend already adjacent

- Vercel Hobby is $0 with hard caps. Hobby accounts cannot purchase additional usage. Pro is paid (https://vercel.com/pricing; https://vercel.com/docs/plans/hobby). **[unverified]** I did not inspect the Vercel dashboard, so I cannot confirm whether any Vercel project is still deploying.
- Let's Encrypt certificates are free (https://letsencrypt.org/).
- Google STUN `stun.l.google.com` is used for Clip peer connections (`src/lib/clipPeer.ts`). I did not find a Google page that prices that public STUN endpoint.

---

## Unverified or open items

- Mouthful's actual RAM use on Railway Free's 0.5 GB cap.
- Whether production Railway is currently Trial, Free, Hobby, or Pro, and whether a card is on file. The live site answered on 2026-12-31; the plan is not visible from the homepage.
- Whether Railway Free volume data is deleted 30 days after the monthly $5 runs out, or only after leaving Free.
- Whether Next.js telemetry on this deploy keeps Railway Free from sleeping.
- Oracle Always Free capacity in a chosen home region.
- YouTube oEmbed quota: the endpoint worked without a key on 2026-12-31; YouTube does not publish an oEmbed price on the developer pages I read.
- Registrar prices for a custom domain.
- Whether the connected Vercel project still deploys.
