// Legacy helper that built placeholder Starter Set scenes with macOS `say`.
// The shipped Starter Set is now trimmed from CC Blender open movies in public/clips.
// Running this script would overwrite that set, so it exits unless FORCE_SAY_CLIPS=1.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

if (process.env.FORCE_SAY_CLIPS !== "1") {
  console.error("Starter Set clips are CC Blender trims in public/clips. Set FORCE_SAY_CLIPS=1 to rebuild the old say placeholders.");
  process.exit(1);
}

const OUT = path.resolve("public/clips");
const TMP = path.resolve(".data/clip-build");
const W = 1280;
const H = 720;
const FONT = "/System/Library/Fonts/Supplemental/Arial Bold.ttf";

const SCENES = [
  {
    id: "the-last-donut",
    title: "The Last Donut",
    bg: "0x2b1d3a",
    roles: [
      { id: "r1", name: "Mara", color: "#f472b6", voice: "Samantha" },
      { id: "r2", name: "Gus", color: "#38bdf8", voice: "Fred" },
    ],
    lines: [
      ["r1", "Okay. Nobody panic. Who ate the last donut?"],
      ["r2", "Define ate."],
      ["r1", "Gus. There are crumbs on your shirt."],
      ["r2", "Those are decorative crumbs. It's a fashion thing."],
      ["r1", "That donut had my name on it."],
      ["r2", "Then it should have said so louder."],
      ["r1", "You're buying a whole new box."],
      ["r2", "Fine. But I'm naming every donut after me."],
    ],
  },
  {
    id: "robot-performance-review",
    title: "Robot Performance Review",
    bg: "0x102a33",
    roles: [
      { id: "r1", name: "Unit 7", color: "#a3e635", voice: "Zarvox" },
      { id: "r2", name: "Manager", color: "#f59e0b", voice: "Daniel" },
    ],
    lines: [
      ["r2", "Unit Seven, please sit. Or stand. Whatever robots do."],
      ["r1", "I am standing. I am always standing."],
      ["r2", "Right. Your numbers are great, but the team says you're cold."],
      ["r1", "My cooling fan is set to maximum. This is a compliment."],
      ["r2", "They mean emotionally cold."],
      ["r1", "Understood. Activating warm mode."],
      ["r2", "Why are your eyes glowing red?"],
      ["r1", "Warm mode. Would you like a hug? My arms can lift a car."],
      ["r2", "Let's revisit this next quarter."],
    ],
  },
  {
    id: "the-heist-meeting",
    title: "The Heist Meeting",
    bg: "0x331a1a",
    roles: [
      { id: "r1", name: "Boss", color: "#fb7185", voice: "Karen" },
      { id: "r2", name: "Vinny", color: "#facc15", voice: "Ralph" },
      { id: "r3", name: "Doc", color: "#2dd4bf", voice: "Moira" },
    ],
    lines: [
      ["r1", "Listen up. Tonight we steal the world's largest rubber duck."],
      ["r2", "Finally. A job with some weight to it."],
      ["r3", "It's rubber, Vinny. It weighs almost nothing."],
      ["r2", "Then why do we need three people?"],
      ["r1", "Because it's twelve meters tall and it squeaks when squeezed."],
      ["r3", "So nobody squeezes it."],
      ["r2", "I'm going to squeeze it."],
      ["r1", "Vinny, I swear."],
      ["r2", "Just once. For science."],
      ["r3", "I'm not a scientist, but I'd also like to squeeze it."],
      ["r1", "New plan. Nobody touches the duck."],
    ],
  },
];

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ["ignore", "pipe", "inherit"] });
const duration = (file) =>
  Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString());

fs.rmSync(TMP, { recursive: true, force: true });

for (const scene of SCENES) {
  const dir = path.join(TMP, scene.id);
  fs.mkdirSync(dir, { recursive: true });
  const roleById = Object.fromEntries(scene.roles.map((r) => [r.id, r]));

  // 1. Speak every line and measure it.
  const spoken = scene.lines.map(([roleId, text], i) => {
    const aiff = path.join(dir, `line${i}.aiff`);
    run("say", ["-v", roleById[roleId].voice, "-o", aiff, text]);
    return { roleId, text, aiff, seconds: duration(aiff) };
  });

  // 2. Lay lines out on a timeline with gaps.
  let t = 1.2;
  const lines = spoken.map((s, i) => {
    const startMs = Math.round(t * 1000);
    t += s.seconds + 0.7;
    return { id: `l${i + 1}`, roleId: s.roleId, startMs, endMs: Math.round((t - 0.7) * 1000), text: s.text };
  });
  const total = Math.ceil(t + 0.8);

  // 3. Mix the voices, plus a quiet original music bed (a soft chord), into one track.
  const inputs = [];
  const filters = [];
  spoken.forEach((s, i) => {
    inputs.push("-i", s.aiff);
    filters.push(`[${i}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${lines[i].startMs}|${lines[i].startMs}[v${i}]`);
  });
  const bed = spoken.length;
  inputs.push("-f", "lavfi", "-i", `aevalsrc=0.04*sin(2*PI*220*t)+0.03*sin(2*PI*277.18*t)+0.03*sin(2*PI*329.63*t):s=44100:d=${total}`);
  filters.push(`[${bed}:a]aformat=channel_layouts=stereo,afade=t=in:d=1,afade=t=out:st=${total - 1}:d=1[bed]`);
  const mixIns = spoken.map((_, i) => `[v${i}]`).join("") + "[bed]";
  filters.push(`${mixIns}amix=inputs=${spoken.length + 1}:normalize=0,apad=whole_dur=${total}[mix]`);
  const audio = path.join(dir, "mix.wav");
  run("ffmpeg", ["-y", ...inputs, "-filter_complex", filters.join(";"), "-map", "[mix]", "-t", String(total), audio]);

  // 4. Draw the picture: title card, then each speaker's name and line while they talk.
  const esc = (s) => s.replace(/\\/g, "\\\\").replace(/'/g, "’").replace(/:/g, "\\:").replace(/,/g, "\\,");
  const wrap = (s) => {
    const words = s.split(" ");
    const rows = [""];
    for (const w of words) {
      if ((rows.at(-1) + " " + w).trim().length > 34) rows.push(w);
      else rows[rows.length - 1] = (rows.at(-1) + " " + w).trim();
    }
    return rows;
  };
  const draws = [
    `drawtext=fontfile=${FONT}:text='${esc(scene.title)}':fontcolor=white:fontsize=72:x=(w-text_w)/2:y=(h-text_h)/2:enable='lt(t,1.2)'`,
  ];
  lines.forEach((line) => {
    const role = roleById[line.roleId];
    const from = (line.startMs / 1000).toFixed(3);
    const to = (line.endMs / 1000 + 0.3).toFixed(3);
    const on = `enable='between(t,${from},${to})'`;
    const color = role.color.replace("#", "0x");
    draws.push(`drawbox=x=0:y=0:w=${W}:h=14:color=${color}:t=fill:${on}`);
    draws.push(`drawbox=x=${W / 2 - 160}:y=150:w=320:h=320:color=${color}@0.85:t=fill:${on}`);
    draws.push(`drawtext=fontfile=${FONT}:text='${esc(role.name[0])}':fontcolor=black:fontsize=200:x=(w-text_w)/2:y=200:${on}`);
    draws.push(`drawtext=fontfile=${FONT}:text='${esc(role.name)}':fontcolor=${color}:fontsize=48:x=(w-text_w)/2:y=500:${on}`);
    wrap(line.text).forEach((row, r) => {
      draws.push(`drawtext=fontfile=${FONT}:text='${esc(row)}':fontcolor=white:fontsize=40:x=(w-text_w)/2:y=${570 + r * 50}:${on}`);
    });
  });
  const outDir = path.join(OUT, scene.id);
  fs.mkdirSync(outDir, { recursive: true });
  run("ffmpeg", [
    "-y", "-f", "lavfi", "-i", `color=c=${scene.bg}:s=${W}x${H}:r=30:d=${total}`, "-i", audio,
    "-vf", draws.join(","), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
    "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", path.join(outDir, "video.mp4"),
  ]);

  const clip = {
    id: scene.id,
    title: scene.title,
    durationMs: Math.round(duration(path.join(outDir, "video.mp4")) * 1000),
    videoUrl: `/clips/${scene.id}/video.mp4`,
    backing: { kind: "duck" },
    roles: scene.roles.map(({ id, name, color }) => ({ id, name, color })),
    lines,
  };
  fs.writeFileSync(path.join(outDir, "clip.json"), JSON.stringify(clip, null, 2));
  console.log(`${scene.title}: ${lines.length} lines, ${(clip.durationMs / 1000).toFixed(1)} s`);
}

fs.writeFileSync(
  path.join(OUT, "index.json"),
  JSON.stringify(SCENES.map((s) => s.id), null, 2),
);
