export const PRIORITIES = ["price", "speed", "reliability", "warranty", "returns"] as const;
export type Priority = (typeof PRIORITIES)[number];
export type Category = "electronics" | "clothing" | "appliances";

export type Offer = {
  id: string;
  productId: string;
  productName: string;
  category: Category;
  store: string;
  sourceUrl: string;
  price: number;
  currency: "RUB";
  inStock: boolean;
  rating: number | null;
  reviewCount: number | null;
  payment: string[];
  returnDays: number | null;
  warrantyMonths: number | null;
  region: string;
  deliveryCost: number | null;
  deliveryDays: number | null;
  pickup: "courier" | "pickup" | "both" | "unknown";
  pickupAvailable: boolean | null;
  fetchedAt: string;
  demo: true;
};

export type RankedOffer = Offer & {
  fullCost: number | null;
  score: number;
  recommended: boolean;
  reasons: string[];
};

export type SearchResponse = {
  request: {
    query: string;
    product: string | null;
    category: Category | null;
    budget: number | null;
    priorities: Priority[];
    region: string;
  };
  offers: RankedOffer[];
  recommendation: RankedOffer | null;
  explanation: string | null;
  sources: { name: string; status: "ok" | "error"; offers: number }[];
  demo: true;
  durationMs: number;
  fetchedAt: string;
  clarification: string | null;
};

export type User = { id: string; email: string; name: string };
export type Profile = {
  region: string;
  budget: number | null;
  priorities: Priority[];
  notifyThreshold: number;
  notifyFrequency: "instant" | "daily" | "weekly";
};

export type Favorite = {
  offerId: string;
  productName: string;
  store: string;
  previousPrice: number;
  currentPrice: number;
  currency: "RUB";
  notifyEnabled: boolean;
  updatedAt: string;
  snapshot: RankedOffer;
};

export type NotificationItem = {
  id: string;
  offerId: string | null;
  message: string;
  read: boolean;
  createdAt: string;
};
