import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loginAs } from "../../../test/helpers.js";
import { app } from "../../app.js";
import { clearHolidayCache } from "./holidays.service.js";

const WEEK = "2027-06-07"; // a Monday

// What Nager.Date might send back
const fakeHolidays = [
  { date: "2027-06-07", localName: "Western Australia Day", global: false, counties: ["AU-WA"] },
  { date: "2027-06-08", localName: "A Victorian holiday", global: false, counties: ["AU-VIC"] },
  { date: "2027-06-09", localName: "A national holiday", global: true, counties: null },
  { date: "2027-06-20", localName: "Next fortnight", global: true, counties: null },
];

afterEach(() => {
  vi.restoreAllMocks(); // put the real fetch back
  clearHolidayCache();
});

describe("public holidays", () => {
  it("returns 401 when logged out", async () => {
    await request(app).get(`/api/public-holidays?week=${WEEK}`).expect(401);
  });

  it("returns WA and national holidays in the week", async () => {
    const manager = await loginAs("manager@example.com");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(fakeHolidays));

    const response = await manager.get(`/api/public-holidays?week=${WEEK}`).expect(200);

    expect(response.body).toEqual([
      { date: "2027-06-07", name: "Western Australia Day" },
      { date: "2027-06-09", name: "A national holiday" },
    ]);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://date.nager.at/api/v3/PublicHolidays/2027/AU",
      expect.anything(),
    );
  });

  it("only calls the API once per year", async () => {
    const manager = await loginAs("manager@example.com");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json(fakeHolidays));

    await manager.get(`/api/public-holidays?week=${WEEK}`).expect(200);
    await manager.get("/api/public-holidays?week=2027-06-14").expect(200);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("still works when the holiday API is down", async () => {
    const manager = await loginAs("manager@example.com");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network down"));
    vi.spyOn(console, "error").mockImplementation(() => {}); // keep the test output tidy

    const response = await manager.get(`/api/public-holidays?week=${WEEK}`).expect(200);
    expect(response.body).toEqual([]);
  });
});
