import { expect, test } from "vitest";
import { readClipLink } from "./clipLink";

const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";

test("Google Drive links are read however they were copied", () => {
  const url = `https://drive.google.com/file/d/${ID}/view`;
  for (const raw of [`${url}?usp=sharing`, `  drive.google.com/file/d/${ID}/edit `, `http://drive.google.com/open?id=${ID}&usp=drive_fs`, `https://drive.google.com/uc?id=${ID}&export=download`, `https://drive.google.com/file/u/1/d/${ID}/view`]) {
    expect(readClipLink(raw), raw).toMatchObject({ site: "Google Drive", url });
  }
  expect(readClipLink(`${url}?resourcekey=0-abc`)?.download).toBe(`https://drive.google.com/uc?export=download&id=${ID}&resourcekey=0-abc`);
});

test("Dropbox links keep the key that opens them", () => {
  const link = readClipLink("https://www.dropbox.com/scl/fi/abc123/My%20Clip.mp4?rlkey=k3y&st=zz&dl=0");
  expect(link?.url).toBe("https://www.dropbox.com/scl/fi/abc123/My%20Clip.mp4?rlkey=k3y&dl=0");
  expect(link?.download).toBe("https://www.dropbox.com/scl/fi/abc123/My%20Clip.mp4?rlkey=k3y&dl=1");
  expect(readClipLink(link!.url)).toEqual(link);
});

test("anything else is refused", () => {
  for (const raw of [
    "",
    null,
    "not a link",
    "javascript:alert(1)",
    "https://example.com/clip.mp4",
    `https://drive.google.com.evil.com/file/d/${ID}/view`,
    `https://drive.google.com@evil.com/file/d/${ID}/view`,
    `https://evil.com/?u=https://drive.google.com/file/d/${ID}/view`,
    `https://drive.google.com:8443/file/d/${ID}/view`,
    `https://drive.google.com/drive/folders/${ID}`,
    "https://www.dropbox.com/scl/fo/abc123/folder?rlkey=k3y",
    'https://www.dropbox.com/s/abc123/x.mp4?rlkey="><script>',
  ]) expect(readClipLink(raw), String(raw)).toBeNull();
});
