/** Workshop listings kept on this machine, for a server with no Supabase. */
import fs from "node:fs";
import path from "node:path";
import type { Listing, Pack, Report, WorkshopStore } from "./workshop";

interface Disk {
  listings: Listing[];
  packs: Pack[];
  reports: Report[];
  votes: { listing: string; voter: string }[];
}

const empty = (): Disk => ({ listings: [], packs: [], reports: [], votes: [] });

export function createFileWorkshopStore(file: string): WorkshopStore {
  let disk: Disk | null = null;

  async function load(): Promise<Disk> {
    if (disk) return disk;
    try {
      disk = { ...empty(), ...(JSON.parse(await fs.promises.readFile(file, "utf8")) as Disk) };
    } catch {
      disk = empty();
    }
    return disk;
  }

  async function save() {
    if (!disk) return;
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(disk));
    await fs.promises.rename(tmp, file);
  }

  return {
    async listings() {
      return [...(await load()).listings];
    },
    async listing(id) {
      return (await load()).listings.find((listing) => listing.id === id) ?? null;
    },
    async putListing(listing) {
      const data = await load();
      data.listings = [...data.listings.filter((item) => item.id !== listing.id), listing];
      await save();
    },
    async removeListing(id) {
      const data = await load();
      data.listings = data.listings.filter((listing) => listing.id !== id);
      data.reports = data.reports.filter((report) => report.listing !== id);
      data.votes = data.votes.filter((vote) => vote.listing !== id);
      await save();
    },
    async packs() {
      return [...(await load()).packs];
    },
    async pack(id) {
      return (await load()).packs.find((pack) => pack.id === id) ?? null;
    },
    async putPack(pack) {
      const data = await load();
      data.packs = [...data.packs.filter((item) => item.id !== pack.id), pack];
      await save();
    },
    async removePack(id) {
      const data = await load();
      data.packs = data.packs.filter((pack) => pack.id !== id);
      await save();
    },
    async reports(listing) {
      return (await load()).reports.filter((report) => report.listing === listing);
    },
    async putReport(report: Report) {
      const data = await load();
      data.reports = [...data.reports.filter((item) => item.listing !== report.listing || item.reporter !== report.reporter), report];
      await save();
    },
    async voted(listing, voter) {
      return (await load()).votes.some((vote) => vote.listing === listing && vote.voter === voter);
    },
    async vote(listing, voter) {
      const data = await load();
      if (!data.votes.some((vote) => vote.listing === listing && vote.voter === voter)) data.votes.push({ listing, voter });
      await save();
    },
    async unvote(listing, voter) {
      const data = await load();
      data.votes = data.votes.filter((vote) => vote.listing !== listing || vote.voter !== voter);
      await save();
    },
  };
}
