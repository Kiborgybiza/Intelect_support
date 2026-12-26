const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
let cookie = "";
let checks = 0;

async function request(path, options = {}) {
  const response = await fetch(`${base}/api${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}), ...(options.headers ?? {}) },
  });
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const body = await response.json();
  return { status: response.status, body };
}
function assert(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  checks += 1;
  console.log(`OK ${message}`);
}

try {
  const health = await request("/health");
  assert(health.status === 200 && health.body.status === "ok", "healthcheck");

  const search = await request("/search", { method: "POST", body: JSON.stringify({ query: "Смартфон до 80000 ₽, важна гарантия", region: "Екатеринбург", priorities: [] }) });
  assert(search.status === 200 && search.body.offers.length === 3, "FR-01—FR-07: публичный поиск и рекомендация");
  assert(search.body.request.budget === 80000 && search.body.recommendation, "бюджет распознан, рекомендация объяснена");
  assert(search.body.offers.find((offer) => offer.id === "phone-pvz").fullCost === null, "неизвестная доставка не считается нулевой");

  const degraded = await request("/search", { method: "POST", body: JSON.stringify({ query: "смартфон", region: "Екатеринбург", simulateSourceError: true }) });
  assert(degraded.body.offers.length === 2 && degraded.body.sources.some((source) => source.status === "error"), "частичный отказ источника");

  const denied = await request("/favorites");
  assert(denied.status === 401, "личные данные защищены аутентификацией");

  const email = `smoke-${Date.now()}@example.test`;
  const registration = await request("/auth/register", { method: "POST", body: JSON.stringify({ email, name: "Проверка", password: "Test-password-42" }) });
  assert(registration.status === 201 && registration.body.user.email === email, "регистрация и сессия");
  await request("/search", { method: "POST", body: JSON.stringify({ query: "кроссовки до 10000 ₽", region: "Екатеринбург", priorities: ["price"] }) });

  const saved = await request("/favorites", { method: "POST", body: JSON.stringify({ offerId: "phone-tech" }) });
  assert(saved.status === 201 && saved.body.favorites.length === 1, "FR-08: сохранение избранного");
  const repeated = await request("/favorites", { method: "POST", body: JSON.stringify({ offerId: "phone-tech" }) });
  assert(repeated.body.favorites.length === 1, "повторное сохранение идемпотентно");

  const changed = await request("/favorites/phone-tech/simulate-price-change", { method: "POST" });
  assert(changed.status === 200 && changed.body.favorite.currentPrice < changed.body.favorite.previousPrice, "имитация снижения цены");
  const notes = await request("/notifications");
  assert(notes.body.notifications.length === 1, "уведомление об изменении цены создано");
  await request("/notifications/read", { method: "POST" });

  const profile = await request("/profile", { method: "PUT", body: JSON.stringify({ region: "Москва", budget: 90000, priorities: ["speed", "reliability"], notifyThreshold: 500, notifyFrequency: "instant" }) });
  assert(profile.status === 200 && profile.body.profile.region === "Москва", "профиль и приоритеты сохраняются");
  const history = await request("/history");
  assert(history.body.history.length >= 1, "история доступна только в профиле");
  await request("/history", { method: "DELETE" });

  const removed = await request("/profile", { method: "DELETE" });
  assert(removed.status === 200, "удаление профиля и связанных данных");
  console.log(`\n${checks} проверок пройдено.`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
