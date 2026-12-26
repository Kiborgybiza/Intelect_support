import type { Offer } from "@contracts/shopping";

const now = new Date().toISOString();
const offer = (value: Omit<Offer, "currency" | "region" | "fetchedAt" | "demo">): Offer => ({
  ...value, currency: "RUB", region: "Екатеринбург", fetchedAt: now, demo: true,
});

export const demoOffers: Offer[] = [
  offer({ id: "phone-market", productId: "phone-x120", productName: "Смартфон X120, 256 ГБ, чёрный", category: "electronics", store: "Демо Маркет", sourceUrl: "https://example.com/demo-market", price: 74990, inStock: true, rating: 4.8, reviewCount: 1284, payment: ["Карта на сайте", "При получении"], returnDays: 30, warrantyMonths: 24, deliveryCost: 0, deliveryDays: 3, pickup: "both", pickupAvailable: true }),
  offer({ id: "phone-tech", productId: "phone-x120", productName: "Смартфон X120, 256 ГБ, чёрный", category: "electronics", store: "Демо Техника", sourceUrl: "https://example.com/demo-tech", price: 77990, inStock: true, rating: 4.9, reviewCount: 842, payment: ["Карта на сайте"], returnDays: 14, warrantyMonths: 36, deliveryCost: 490, deliveryDays: 1, pickup: "courier", pickupAvailable: false }),
  offer({ id: "phone-pvz", productId: "phone-x120", productName: "Смартфон X120, 256 ГБ, чёрный", category: "electronics", store: "Демо ПВЗ", sourceUrl: "https://example.com/demo-pvz", price: 72990, inStock: true, rating: 4.5, reviewCount: 368, payment: ["Карта на сайте", "При получении"], returnDays: 30, warrantyMonths: 12, deliveryCost: null, deliveryDays: null, pickup: "pickup", pickupAvailable: true }),

  offer({ id: "shoes-market", productId: "shoes-run42", productName: "Кроссовки Run 42, размер 42, белые", category: "clothing", store: "Демо Маркет", sourceUrl: "https://example.com/demo-market", price: 8990, inStock: true, rating: 4.8, reviewCount: 1284, payment: ["Карта на сайте", "При получении"], returnDays: 60, warrantyMonths: 6, deliveryCost: 0, deliveryDays: 4, pickup: "both", pickupAvailable: true }),
  offer({ id: "shoes-tech", productId: "shoes-run42", productName: "Кроссовки Run 42, размер 42, белые", category: "clothing", store: "Демо Техника", sourceUrl: "https://example.com/demo-tech", price: 9490, inStock: true, rating: 4.9, reviewCount: 842, payment: ["Карта на сайте"], returnDays: 30, warrantyMonths: 12, deliveryCost: 390, deliveryDays: 2, pickup: "courier", pickupAvailable: false }),
  offer({ id: "shoes-pvz", productId: "shoes-run42", productName: "Кроссовки Run 42, размер 42, белые", category: "clothing", store: "Демо ПВЗ", sourceUrl: "https://example.com/demo-pvz", price: 8490, inStock: false, rating: 4.5, reviewCount: 368, payment: ["Карта на сайте"], returnDays: 30, warrantyMonths: 6, deliveryCost: 290, deliveryDays: 5, pickup: "pickup", pickupAvailable: true }),

  offer({ id: "washer-market", productId: "washer-a6", productName: "Стиральная машина A6, 6 кг", category: "appliances", store: "Демо Маркет", sourceUrl: "https://example.com/demo-market", price: 32990, inStock: true, rating: 4.8, reviewCount: 1284, payment: ["Карта на сайте", "При получении"], returnDays: 30, warrantyMonths: 24, deliveryCost: 790, deliveryDays: 3, pickup: "courier", pickupAvailable: false }),
  offer({ id: "washer-tech", productId: "washer-a6", productName: "Стиральная машина A6, 6 кг", category: "appliances", store: "Демо Техника", sourceUrl: "https://example.com/demo-tech", price: 34990, inStock: true, rating: 4.9, reviewCount: 842, payment: ["Карта на сайте"], returnDays: 14, warrantyMonths: 36, deliveryCost: 0, deliveryDays: 2, pickup: "both", pickupAvailable: true }),
  offer({ id: "washer-pvz", productId: "washer-a6", productName: "Стиральная машина A6, 6 кг", category: "appliances", store: "Демо ПВЗ", sourceUrl: "https://example.com/demo-pvz", price: 31990, inStock: true, rating: 4.5, reviewCount: 368, payment: ["Карта на сайте", "При получении"], returnDays: 30, warrantyMonths: 12, deliveryCost: 990, deliveryDays: 6, pickup: "courier", pickupAvailable: false }),
];
