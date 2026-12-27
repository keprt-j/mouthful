import { describe, expect, test } from "vitest";
import { chunk, cleanRoomCode, clockTime, isRoomCode } from "./roomCode";

describe("Room Code input", () => {
  test("reads the code out of a pasted join link", () => {
    expect(cleanRoomCode("http://192.168.1.4:3000/play/wxyz?name=Sam")).toBe("WXYZ");
    expect(cleanRoomCode("https://mouthful.app/screen/ABCD")).toBe("ABCD");
  });

  test("cleans spaces, dashes, digits and lower case", () => {
    expect(cleanRoomCode(" wx-yz ")).toBe("WXYZ");
    expect(cleanRoomCode("w1x2y3z4q")).toBe("WXYZ");
  });

  test("is complete only at four letters", () => {
    expect(isRoomCode("WXY")).toBe(false);
    expect(isRoomCode("WXYZ")).toBe(true);
  });
});

describe("readable numbers", () => {
  test("chunks a key in fours", () => {
    expect(chunk("abcdefghij")).toEqual(["abcd", "efgh", "ij"]);
  });

  test("formats time as minutes and seconds", () => {
    expect(clockTime(83_500)).toBe("1:23");
    expect(clockTime(5_000)).toBe("0:05");
  });
});
