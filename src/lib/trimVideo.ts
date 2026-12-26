import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
} from "mediabunny";

/** Cut a video to [startMs, endMs) and return an MP4 blob. */
export async function trimVideo(file: Blob, startMs: number, endMs: number): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const conversion = await Conversion.init({
    input,
    output,
    trim: { start: startMs / 1000, end: endMs / 1000 },
  });
  await conversion.execute();
  if (!target.buffer) throw new Error("Trim failed");
  return new Blob([target.buffer], { type: "video/mp4" });
}
