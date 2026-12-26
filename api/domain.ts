import type { Category, Offer, Priority, RankedOffer, SearchResponse } from "@contracts/shopping";
import { demoOffers } from "./demo-data";

const categoryTerms: [Category, RegExp, string][] = [
  ["electronics", /смартфон|телефон|iphone|айфон|android|андроид/i, "смартфон"],
  ["clothing", /кроссовк|обувь|кеды|sneaker/i, "кроссовки"],
  ["appliances", /стирал|бытов|машин|пылесос/i, "стиральная машина"],
];

const priorityTerms: [Priority, RegExp][] = [
  ["price", /дешев|недорог|минимальн.{0,12}цен|эконом|бюджет/i],
  ["speed", /быстр|срочн|завтра|сегодня|доставк/i],
  ["reliability", /над[её]жн|рейтинг|проверен|отзыв/i],
  ["warranty", /гаранти/i],
  ["returns", /возврат|вернуть/i],
];

export function parseQuery(query: string) {
  const normalized = query.replace(/(\d)\s(?=\d{3}\b)/g, "$1");
  const budgetMatch = normalized.match(/(?:до|бюджет(?:ом)?|не дороже|за)\s*(\d{2,7})(?:\s*(?:руб(?:лей|я)?|₽|р\.?))?/i)
    ?? normalized.match(/(\d{2,7})\s*(?:руб(?:лей|я)?|₽)/i);
  const category = categoryTerms.find(([, pattern]) => pattern.test(query));
  const priorities = priorityTerms.filter(([, pattern]) => pattern.test(query)).map(([priority]) => priority);
  return {
    product: category?.[2] ?? null,
    category: category?.[0] ?? null,
    budget: budgetMatch ? Number(budgetMatch[1]) : null,
    priorities,
  };
}

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function rankOffers(offers: Offer[], priorities: Priority[]): RankedOffer[] {
  const selected = priorities.length ? priorities : (["price"] as Priority[]);
  const knownCosts = offers.filter((offer) => offer.deliveryCost !== null).map((offer) => offer.price + offer.deliveryCost!);
  const minCost = Math.min(...knownCosts, ...offers.map((offer) => offer.price));
  const maxCost = Math.max(...knownCosts, ...offers.map((offer) => offer.price));
  const knownDays = offers.map((offer) => offer.deliveryDays).filter((days): days is number => days !== null);
  const minDays = Math.min(...knownDays, 1);
  const maxDays = Math.max(...knownDays, 7);

  const ranked = offers.map((offer) => {
    const fullCost = offer.deliveryCost === null ? null : offer.price + offer.deliveryCost;
    const comparableCost = fullCost ?? offer.price;
    const metrics: Record<Priority, number> = {
      price: clamp(1 - (comparableCost - minCost) / Math.max(1, maxCost - minCost)),
      speed: offer.deliveryDays === null ? 0 : clamp(1 - (offer.deliveryDays - minDays) / Math.max(1, maxDays - minDays)),
      reliability: offer.rating === null ? 0 : clamp(offer.rating / 5),
      warranty: offer.warrantyMonths === null ? 0 : clamp(offer.warrantyMonths / 36),
      returns: offer.returnDays === null ? 0 : clamp(offer.returnDays / 60),
    };
    const score = selected.reduce((sum, priority) => sum + metrics[priority], 0) / selected.length;
    const reasons: string[] = [];
    if (fullCost !== null) reasons.push(`полная стоимость ${fullCost.toLocaleString("ru-RU")} ₽`);
    else reasons.push("стоимость доставки не указана, полная стоимость не рассчитана");
    if (offer.deliveryDays !== null) reasons.push(`доставка ${offer.deliveryDays} дн.`);
    if (offer.rating !== null) reasons.push(`рейтинг продавца ${offer.rating}`);
    if (selected.includes("warranty") && offer.warrantyMonths !== null) reasons.push(`гарантия ${offer.warrantyMonths} мес.`);
    if (selected.includes("returns") && offer.returnDays !== null) reasons.push(`возврат ${offer.returnDays} дн.`);
    return { ...offer, fullCost, score: Math.round(score * 100), recommended: false, reasons };
  });

  ranked.sort((a, b) => b.score - a.score || (a.fullCost ?? a.price) - (b.fullCost ?? b.price));
  if (ranked[0]) ranked[0].recommended = true;
  return ranked;
}

export function searchShopping(input: {
  query: string;
  region: string;
  priorities?: Priority[];
  budget?: number | null;
  simulateSourceError?: boolean;
}): SearchResponse {
  const started = Date.now();
  const parsed = parseQuery(input.query);
  const priorities = input.priorities?.length ? input.priorities : parsed.priorities;
  const budget = input.budget ?? parsed.budget;
  const fetchedAt = new Date().toISOString();
  if (!parsed.category) {
    return {
      request: { query: input.query, ...parsed, priorities, region: input.region },
      offers: [], recommendation: null, explanation: null, sources: [], demo: true,
      durationMs: Date.now() - started, fetchedAt,
      clarification: "Уточните категорию: смартфон, кроссовки или стиральная машина.",
    };
  }

  const allOffers = demoOffers.filter((offer) => offer.category === parsed.category);
  const baseOffers = input.simulateSourceError ? allOffers.filter((offer) => offer.store !== "Демо ПВЗ") : allOffers;
  const offers = rankOffers(baseOffers.map((offer) => ({ ...offer, region: input.region, fetchedAt })), priorities);
  const recommendation = offers[0] ?? null;
  const explanation = recommendation
    ? `Выбран вариант «${recommendation.store}»: ${recommendation.reasons.join(", ")}. Учтены приоритеты: ${priorities.length ? priorities.join(", ") : "минимальная цена"}. Данные демонстрационные.`
    : null;
  return {
    request: { query: input.query, ...parsed, budget, priorities, region: input.region },
    offers, recommendation, explanation,
    sources: ["Демо Маркет", "Демо Техника", "Демо ПВЗ"].map((name, index) => ({
      name, status: input.simulateSourceError && index === 2 ? "error" : "ok",
      offers: input.simulateSourceError && index === 2 ? 0 : baseOffers.filter((offer) => offer.store === name).length,
    })),
    demo: true, durationMs: Date.now() - started, fetchedAt, clarification: null,
  };
}
