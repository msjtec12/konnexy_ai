import { getServerEnv } from "@/lib/env.server";

export interface PlaceCandidate {
  placeId: string;
  name: string;
  formattedAddress: string;
  phone: string;
  website: string;
  primaryCategory: string;
  categories: string[];
  openingHours: string[];
  rating: number | null;
  reviewCount: number | null;
  businessStatus: string;
  googleMapsUri: string;
  collectedAt: string;
  source: "Google Places API (New)";
  attribution: string;
}

export interface PlacesSearchResponse {
  configured: boolean;
  candidates: PlaceCandidate[];
  warning?: string;
}

const SEARCH_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.primaryTypeDisplayName",
  "places.types",
  "places.regularOpeningHours.weekdayDescriptions",
  "places.rating",
  "places.userRatingCount",
  "places.businessStatus",
  "places.googleMapsUri",
].join(",");

const DETAILS_FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "nationalPhoneNumber",
  "websiteUri",
  "primaryTypeDisplayName",
  "types",
  "regularOpeningHours.weekdayDescriptions",
  "rating",
  "userRatingCount",
  "businessStatus",
  "googleMapsUri",
].join(",");

type RawPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  primaryTypeDisplayName?: { text?: string };
  types?: string[];
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  googleMapsUri?: string;
};

function mapPlace(raw: RawPlace, collectedAt: string): PlaceCandidate {
  return {
    placeId: raw.id ?? "",
    name: raw.displayName?.text ?? "",
    formattedAddress: raw.formattedAddress ?? "",
    phone: raw.nationalPhoneNumber ?? "",
    website: raw.websiteUri ?? "",
    primaryCategory: raw.primaryTypeDisplayName?.text ?? "",
    categories: Array.isArray(raw.types) ? raw.types : [],
    openingHours: raw.regularOpeningHours?.weekdayDescriptions ?? [],
    rating: typeof raw.rating === "number" ? raw.rating : null,
    reviewCount: typeof raw.userRatingCount === "number" ? raw.userRatingCount : null,
    businessStatus: raw.businessStatus ?? "UNKNOWN",
    googleMapsUri: raw.googleMapsUri ?? "",
    collectedAt,
    source: "Google Places API (New)",
    attribution: "Dados públicos de estabelecimento fornecidos via Google Maps Platform.",
  };
}

export async function searchGooglePlaces(params: {
  query: string;
  category?: string;
  location?: string;
  maxResults?: number;
}): Promise<PlacesSearchResponse> {
  const apiKey = getServerEnv().GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return {
      configured: false,
      candidates: [],
      warning:
        "GOOGLE_PLACES_API_KEY não configurada no servidor. Utilize o preenchimento manual ou configure a chave no ambiente.",
    };
  }

  const textQuery = [params.query, params.category, params.location]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");

  if (textQuery.length < 2) {
    return { configured: true, candidates: [] };
  }

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    signal: AbortSignal.timeout(10_000),
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": SEARCH_FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery,
      languageCode: "pt-BR",
      pageSize: Math.min(Math.max(params.maxResults ?? 6, 1), 10),
    }),
  });

  if (response.status === 429) {
    throw new Error(
      "Limite de requisições do Google Places atingido. Tente novamente em instantes.",
    );
  }
  if (!response.ok) {
    throw new Error(`Falha ao consultar Google Places (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as { places?: RawPlace[] };
  const collectedAt = new Date().toISOString();
  const candidates = (payload.places ?? [])
    .filter((p) => Boolean(p.id))
    .map((p) => mapPlace(p, collectedAt));

  return {
    configured: true,
    candidates,
  };
}

export async function getGooglePlaceDetails(placeId: string): Promise<{
  configured: boolean;
  place: PlaceCandidate | null;
  warning?: string;
}> {
  const apiKey = getServerEnv().GOOGLE_PLACES_API_KEY;
  if (!apiKey) {
    return {
      configured: false,
      place: null,
      warning: "GOOGLE_PLACES_API_KEY não configurada no servidor.",
    };
  }

  const safeId = encodeURIComponent(placeId.trim());
  const response = await fetch(
    `https://places.googleapis.com/v1/places/${safeId}?languageCode=pt-BR`,
    {
      method: "GET",
      signal: AbortSignal.timeout(10_000),
      headers: {
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": DETAILS_FIELD_MASK,
      },
    },
  );

  if (response.status === 404) {
    return { configured: true, place: null };
  }
  if (response.status === 429) {
    throw new Error("Limite de requisições do Google Places atingido.");
  }
  if (!response.ok) {
    throw new Error(`Falha ao obter detalhes do estabelecimento (HTTP ${response.status}).`);
  }

  const raw = (await response.json()) as RawPlace;
  return {
    configured: true,
    place: mapPlace(raw, new Date().toISOString()),
  };
}
