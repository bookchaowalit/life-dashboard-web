// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CERTS, CONTENT, TRACKS } from "../modules/learn/catalog";
import Explorer, { type CardData, type TrackData } from "../modules/learn/explorer";
import { check, click, type Mounted, mount, text, type } from "./support/dom";

// FL-038: search and filter the course list. The real catalog is used, so a change to the
// catalog (a chapter opened, a cert added) shows up here.
const tracks: TrackData[] = TRACKS.map((t) => ({
  id: t.id, title: t.title, en: t.en, blurb: t.blurb,
  chapters: t.chapters.map((c): CardData => {
    const content = CONTENT[c.slug];
    return { ...c, diagrams: content ? Object.keys(content.flows).length : 0, labs: content?.labs ?? 0, answers: content ? content.quiz.map((q) => (q as [string, string[], number])[2]) : [] };
  }),
}));
const all = tracks.flatMap((t) => t.chapters);
const open = all.filter((c) => c.status === "open");

let view: Mounted;
const shownTitles = () => [...view.container.querySelectorAll(".track h4, .track .plan-t")].map((n) => n.textContent);
const heading = () => view.container.querySelector("#learn .sec-head p")!.textContent;
const search = () => view.container.querySelector("#q") as HTMLInputElement;
const certChip = (label: string) => [...view.container.querySelectorAll("fieldset.chips button")].find((b) => b.textContent === label) ?? null;
const openOnly = () => view.container.querySelector("#openOnly") as HTMLInputElement;

beforeEach(async () => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  view = await mount(<Explorer tracks={tracks} certs={CERTS} saved={{}} />);
});
afterEach(async () => { await view.unmount(); });

describe("FL-038 search and filter lessons", () => {
  it("lists every chapter and says how many are readable before any filter", () => {
    expect(shownTitles()).toHaveLength(all.length);
    expect(heading()).toBe(`${open.length} บทอ่านได้ จาก ${all.length} บท`);
  });

  it("has one chip per cert (7) plus 'all', with 'all' pressed first", () => {
    const chips = [...view.container.querySelectorAll("fieldset.chips button")];
    expect(CERTS).toHaveLength(7);
    expect(chips.map((c) => c.textContent)).toEqual(["ทุก cert", ...CERTS.map((c) => c.short)]);
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual(["true", ...CERTS.map(() => "false")]);
  });

  it("narrows the list by the words typed, ignoring case and spaces around them, and counts the matches", async () => {
    await type(search(), "  JWT  ");
    const expected = all.filter((c) => [c.title, c.en, c.summary, c.no, ...c.topics, ...c.certs.map((id) => CERTS.find((x) => x.id === id)!.short)].join(" ").toLowerCase().includes("jwt"));
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(all.length);
    expect(shownTitles()).toEqual(expect.arrayContaining(expected.map((c) => c.title)));
    expect(shownTitles()).toHaveLength(expected.length);
    expect(heading()).toBe(`ตรงกับตัวกรอง ${expected.length} บท`);
  });

  it("finds a chapter by its number and by a cert name", async () => {
    await type(search(), "12");
    expect(shownTitles()).toContain(all.find((c) => c.no === "12")!.title);
    await type(search(), "cks");
    const cks = all.filter((c) => c.certs.includes("cks"));
    expect(shownTitles()).toHaveLength(cks.length);
  });

  it("filters by cert when a chip is pressed, and the chip shows as pressed", async () => {
    await click(certChip("CKS"));
    const expected = all.filter((c) => c.certs.includes("cks"));
    expect(shownTitles()).toHaveLength(expected.length);
    expect(certChip("CKS")?.getAttribute("aria-pressed")).toBe("true");
    expect(certChip("ทุก cert")?.getAttribute("aria-pressed")).toBe("false");
    await click(certChip("ทุก cert"));
    expect(shownTitles()).toHaveLength(all.length);
  });

  it("filters by cert from the cert section and brings the list into view", async () => {
    let scrolled = 0;
    Element.prototype.scrollIntoView = () => { scrolled += 1; };
    await click(view.container.querySelector("#certs button.cert"));
    expect(scrolled).toBe(1);
    expect(heading()).toContain("ตรงกับตัวกรอง");
  });

  it("'readable only' keeps just the open chapters", async () => {
    await check(openOnly(), true);
    expect(shownTitles()).toEqual(open.map((c) => c.title));
    expect(view.container.querySelector(".plan-list")).toBeNull();
    expect(heading()).toBe(`ตรงกับตัวกรอง ${open.length} บท`);
  });

  it("combines the search, the cert and 'readable only' (all must match)", async () => {
    await check(openOnly(), true);
    await click(certChip("Security+"));
    await type(search(), "auth");
    const expected = open.filter((c) => c.certs.includes("secplus") && [c.title, c.en, c.summary, c.no, ...c.topics].join(" ").toLowerCase().includes("auth"));
    expect(expected.length).toBeGreaterThan(0);
    expect(shownTitles()).toEqual(expected.map((c) => c.title));
  });

  it("says nothing matches, and 'clear filters' brings everything back and resets all three controls", async () => {
    await type(search(), "zzzz-no-such-lesson");
    expect(shownTitles()).toHaveLength(0);
    expect(text(view.container)).toContain("ไม่มีบทที่ตรงกับตัวกรองนี้");
    await check(openOnly(), true);
    await click(certChip("OSCP / CRTP"));
    await click([...view.container.querySelectorAll("button")].find((b) => b.textContent === "ล้างตัวกรอง") ?? null);
    expect(search().value).toBe("");
    expect(openOnly().checked).toBe(false);
    expect(certChip("ทุก cert")?.getAttribute("aria-pressed")).toBe("true");
    expect(shownTitles()).toHaveLength(all.length);
    expect(heading()).toBe(`${open.length} บทอ่านได้ จาก ${all.length} บท`);
  });

  it("hides a track with no match, and each shown track counts its readable chapters out of all of its chapters", async () => {
    await check(openOnly(), true);
    const shownTracks = [...view.container.querySelectorAll(".track")];
    const withOpen = tracks.filter((t) => t.chapters.some((c) => c.status === "open"));
    expect(shownTracks).toHaveLength(withOpen.length);
    for (const [i, t] of withOpen.entries()) {
      expect(shownTracks[i].querySelector(".track-meter span")?.textContent).toBe(`อ่านได้ ${t.chapters.filter((c) => c.status === "open").length} จาก ${t.chapters.length} บท`);
    }
  });

  it("links open chapters to their page and planned ones to the overview section, or shows them as plain rows", () => {
    const openLink = view.container.querySelector(`a.card[href="/learn/${open[0].slug}"]`);
    expect(openLink).not.toBeNull();
    const withOverview = all.find((c) => c.status !== "open" && c.overview)!;
    expect(view.container.querySelector(`a.plan-row[href="/learn/00-auth-architecture#${withOverview.overview}"]`)).not.toBeNull();
    const plain = all.find((c) => c.status !== "open" && !c.overview);
    if (plain) expect(view.container.querySelectorAll("div.plan-row").length).toBeGreaterThan(0);
  });
});

describe("FL-038 course list does not break on odd storage", () => {
  it("still renders when browser storage throws", async () => {
    await view.unmount();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    view = await mount(<Explorer tracks={tracks} certs={CERTS} saved={{}} />);
    expect(shownTitles()).toHaveLength(all.length);
    vi.restoreAllMocks();
  });
});
