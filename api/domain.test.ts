import { describe, expect, it } from "vitest";
import { demoOffers } from "./demo-data";
import { parseQuery, rankOffers, searchShopping } from "./domain";

describe("FR-01: разбор запроса", () => {
  it("выделяет категорию, бюджет и приоритеты", () => {
    const parsed = parseQuery("Нужен смартфон до 80 000 ₽, важна гарантия и быстрая доставка");
    expect(parsed.category).toBe("electronics");
    expect(parsed.budget).toBe(80000);
    expect(parsed.priorities).toEqual(expect.arrayContaining(["speed", "warranty"]));
  });
});

describe("FR-03—FR-07: нормализация и ранжирование", () => {
  it("не считает неизвестную доставку нулевой", () => {
    const result = rankOffers(demoOffers.filter((offer) => offer.category === "electronics"), ["price"]);
    expect(result.find((offer) => offer.id === "phone-pvz")?.fullCost).toBeNull();
    expect(result.find((offer) => offer.id === "phone-market")?.fullCost).toBe(74990);
  });
  it("меняет рекомендацию при приоритете скорости", () => {
    const offers = demoOffers.filter((offer) => offer.category === "electronics");
    expect(rankOffers(offers, ["speed"])[0]?.id).toBe("phone-tech");
  });
  it("исключает отказавший источник, сохраняя остальные результаты", () => {
    const result = searchShopping({ query: "смартфон", region: "Екатеринбург", simulateSourceError: true });
    expect(result.offers).toHaveLength(2);
    expect(result.sources.some((source) => source.status === "error")).toBe(true);
    expect(result.recommendation).not.toBeNull();
  });
  it("просит уточнить неоднозначный запрос", () => {
    const result = searchShopping({ query: "что-нибудь хорошее", region: "Екатеринбург" });
    expect(result.offers).toHaveLength(0);
    expect(result.clarification).toContain("Уточните категорию");
  });
});
