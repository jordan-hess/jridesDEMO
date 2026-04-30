import type { GeoPoint } from "@/lib/map";

export interface GooglePlaceSuggestion {
  placeId: string;
  name: string;
  address: string;
}

export interface GoogleAddressDetails {
  streetNumber: string | null;
  streetName: string | null;
  suburb: string | null;
  city: string | null;
  administrativeArea: string | null;
  formattedAddress: string;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
const GOOGLE_MAPS_SCRIPT_ID = "google-maps-jrides-sdk";

declare global {
  interface Window {
    google?: any;
  }
}

const readGoogleAddressComponent = (
  components: Array<{ long_name?: string; short_name?: string; types?: string[] }> | undefined,
  type: string,
  variant: "long_name" | "short_name" = "long_name"
) => components?.find((component) => component.types?.includes(type))?.[variant] ?? null;

export const formatGoogleAddressDetails = (details: GoogleAddressDetails) => {
  const streetLine = [details.streetNumber, details.streetName].filter(Boolean).join(" ").trim();
  const localityLine = [details.suburb, details.city].filter(Boolean).join(", ").trim();

  if (streetLine && localityLine) return `${streetLine}, ${localityLine}`;
  if (streetLine) return streetLine;
  if (localityLine) return localityLine;
  return details.formattedAddress;
};

const mapGoogleAddressDetails = (
  components: Array<{ long_name?: string; short_name?: string; types?: string[] }> | undefined,
  formattedAddress: string
): GoogleAddressDetails => ({
  streetNumber: readGoogleAddressComponent(components, "street_number"),
  streetName: readGoogleAddressComponent(components, "route"),
  suburb:
    readGoogleAddressComponent(components, "sublocality_level_1") ??
    readGoogleAddressComponent(components, "sublocality") ??
    readGoogleAddressComponent(components, "neighborhood"),
  city:
    readGoogleAddressComponent(components, "locality") ??
    readGoogleAddressComponent(components, "postal_town") ??
    readGoogleAddressComponent(components, "administrative_area_level_2"),
  administrativeArea: readGoogleAddressComponent(components, "administrative_area_level_1", "short_name"),
  formattedAddress,
});

const getGoogleMapsUrl = () => {
  const url = new URL("https://maps.googleapis.com/maps/api/js");
  url.searchParams.set("key", GOOGLE_MAPS_API_KEY ?? "");
  url.searchParams.set("libraries", "places");
  url.searchParams.set("loading", "async");
  return url.toString();
};

export const hasGooglePlacesConfig = () => Boolean(GOOGLE_MAPS_API_KEY);

export const loadGooglePlacesSdk = async () => {
  if (!GOOGLE_MAPS_API_KEY) return null;
  if (window.google?.maps?.places) return window.google;

  const existingScript = document.getElementById(GOOGLE_MAPS_SCRIPT_ID) as HTMLScriptElement | null;
  if (existingScript) {
    await new Promise<void>((resolve, reject) => {
      if (window.google?.maps?.places) {
        resolve();
        return;
      }

      existingScript.addEventListener("load", () => resolve(), { once: true });
      existingScript.addEventListener("error", () => reject(new Error("Google Maps SDK failed to load.")), { once: true });
    });

    return window.google ?? null;
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.id = GOOGLE_MAPS_SCRIPT_ID;
    script.src = getGoogleMapsUrl();
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google Maps SDK failed to load."));
    document.head.appendChild(script);
  });

  return window.google ?? null;
};

export const getGooglePlaceSuggestions = async (query: string) => {
  try {
    const google = await loadGooglePlacesSdk();
    if (!google?.maps?.places || !query.trim()) return [] as GooglePlaceSuggestion[];

    return await new Promise<GooglePlaceSuggestion[]>((resolve) => {
      const service = new google.maps.places.AutocompleteService();
      const bounds = new google.maps.LatLngBounds(
        new google.maps.LatLng(-34.95, 17.2),
        new google.maps.LatLng(-30.95, 24.95)
      );

      service.getPlacePredictions(
        {
          input: query,
          componentRestrictions: { country: "za" },
          bounds,
        },
        (predictions: any[] | null, status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions) {
            resolve([]);
            return;
          }

          resolve(
            predictions.map((prediction) => ({
              placeId: prediction.place_id,
              name: prediction.structured_formatting?.main_text ?? prediction.description,
              address: prediction.description,
            }))
          );
        }
      );
    });
  } catch {
    return [];
  }
};

export const getGooglePlaceDetails = async (placeId: string) => {
  try {
    const google = await loadGooglePlacesSdk();
    if (!google?.maps?.places || !placeId) return null;

    return await new Promise<{ name: string; address: string; location: GeoPoint; details: GoogleAddressDetails } | null>((resolve) => {
      const container = document.createElement("div");
      const service = new google.maps.places.PlacesService(container);

      service.getDetails(
        {
          placeId,
          fields: ["address_components", "formatted_address", "geometry", "name"],
        },
        (place: any, status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
            resolve(null);
            return;
          }

          const details = mapGoogleAddressDetails(
            place.address_components,
            place.formatted_address ?? place.name ?? "Suggested address"
          );

          resolve({
            name: place.name ?? details.formattedAddress ?? "Suggested address",
            address: formatGoogleAddressDetails(details),
            location: {
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng(),
            },
            details,
          });
        }
      );
    });
  } catch {
    return null;
  }
};

export const geocodeWithGooglePlaces = async (query: string) => {
  try {
    const google = await loadGooglePlacesSdk();
    if (!google?.maps || !query.trim()) return null;

    return await new Promise<{ label: string; location: GeoPoint; details: GoogleAddressDetails } | null>((resolve) => {
      const geocoder = new google.maps.Geocoder();
      geocoder.geocode(
        {
          address: query,
          componentRestrictions: { country: "ZA" },
        },
        (results: any[] | null, status: string) => {
          if (status !== "OK" || !results?.length || !results[0]?.geometry?.location) {
            resolve(null);
            return;
          }

          const details = mapGoogleAddressDetails(
            results[0].address_components,
            results[0].formatted_address ?? query
          );

          resolve({
            label: formatGoogleAddressDetails(details),
            location: {
              lat: results[0].geometry.location.lat(),
              lng: results[0].geometry.location.lng(),
            },
            details,
          });
        }
      );
    });
  } catch {
    return null;
  }
};
