import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Navigation, Clock, ChevronRight, Crosshair, XCircle, LocateFixed, Pencil } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDriverLocation } from "@/hooks/useDriverLocation";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useNearbyDrivers } from "@/hooks/useNearbyDrivers";
import {
  CAPE_TOWN_CENTER,
  isServiceableCapeTownDestination,
  type GeoPoint,
} from "@/lib/map";
import {
  geocodeWithGooglePlaces,
  getGooglePlaceDetails,
  getGooglePlaceSuggestions,
  hasGooglePlacesConfig,
} from "@/lib/googlePlaces";
import {
  calculateFare,
  estimateRoute,
  type FareEstimate,
  type VehicleType,
} from "@/lib/fare";
import { toast } from "sonner";
import MapView from "@/components/rider/MapView";
import BottomSheet from "@/components/rider/BottomSheet";
import WhereToInput from "@/components/rider/WhereToInput";
import RideOptions from "@/components/rider/RideOptions";
import RideConfirm from "@/components/rider/RideConfirm";
import SearchingDriver from "@/components/rider/SearchingDriver";
import DriverCard from "@/components/rider/DriverCard";
import TripSummary from "@/components/rider/TripSummary";
import { useActiveRide } from "@/hooks/useActiveRide";
import { useRiderAccount } from "@/hooks/useRiderAccount";

export type RideState =
  | "idle"
  | "selecting"
  | "options"
  | "confirm"
  | "searching"
  | "matched"
  | "arriving"
  | "in-trip"
  | "failed"
  | "completed";

type DestinationLocation = GeoPoint;
type SavedPlaceKey = "home" | "work";

interface DestinationSuggestion {
  name: string;
  address: string;
  location?: DestinationLocation;
  icon: React.ReactNode;
  placeId?: string;
}

interface SavedPlaceValue {
  address: string;
  location: DestinationLocation;
}

const SAVED_PLACE_STORAGE_KEY = "jrides.savedPlaces";

interface NominatimAddressDetails {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  municipality?: string;
  state?: string;
}

interface NominatimPlace {
  lat: string;
  lon: string;
  display_name?: string;
  name?: string;
  address?: NominatimAddressDetails;
}

const CAPE_TOWN_RIDE_MESSAGE = "JRides currently supports rides within the Western Cape.";
const ENABLE_DUMMY_DRIVER = true;
const DUMMY_DRIVER_ID = "11111111-1111-4111-8111-111111111111";
const DUMMY_DRIVER_NAME = "testDummy";
const DUMMY_DRIVER_START = { lat: -33.9249, lng: 18.4241, heading: 180 };

const capeTownPlaces = [
  {
    name: "V&A Waterfront",
    address: "19 Dock Rd, Cape Town",
    location: { lat: -33.9036, lng: 18.4204 },
  },
  {
    name: "Cape Town Station",
    address: "Adderley St, Cape Town City Centre",
    location: { lat: -33.9258, lng: 18.4241 },
  },
  {
    name: "Camps Bay",
    address: "Victoria Rd, Camps Bay",
    location: { lat: -33.9519, lng: 18.3773 },
  },
  {
    name: "UCT Upper Campus",
    address: "Rondebosch, Cape Town",
    location: { lat: -33.9576, lng: 18.4612 },
  },
  {
    name: "Cape Town International Airport",
    address: "Matroosfontein, Cape Town",
    location: { lat: -33.9696, lng: 18.5972 },
  },
  {
    name: "Canal Walk",
    address: "490 Century Blvd, Century City, Cape Town",
    location: { lat: -33.8921, lng: 18.5115 },
  },
  {
    name: "Table Mountain Aerial Cableway",
    address: "Tafelberg Rd, Gardens, Cape Town",
    location: { lat: -33.9628, lng: 18.4098 },
  },
  {
    name: "Sea Point Promenade",
    address: "Beach Rd, Sea Point, Cape Town",
    location: { lat: -33.9128, lng: 18.3896 },
  },
  {
    name: "Long Street",
    address: "Long St, Cape Town City Centre",
    location: { lat: -33.9241, lng: 18.4174 },
  },
  {
    name: "Khayelitsha Mall",
    address: "Cnr Steve Biko Rd & Walter Sisulu Rd, Khayelitsha, Cape Town",
    location: { lat: -34.0378, lng: 18.6794 },
  },
  {
    name: "Tyger Valley Centre",
    address: "Bill Bezuidenhout Ave, Bellville, Cape Town",
    location: { lat: -33.8758, lng: 18.6349 },
  },
  {
    name: "Muizenberg Beach",
    address: "Beach Rd, Muizenberg, Cape Town",
    location: { lat: -34.108, lng: 18.4692 },
  },
  {
    name: "Claremont Station",
    address: "Stegman Rd, Claremont, Cape Town",
    location: { lat: -33.9804, lng: 18.4654 },
  },
  {
    name: "Groote Schuur Hospital",
    address: "Main Rd, Observatory, Cape Town",
    location: { lat: -33.9406, lng: 18.4634 },
  },
  {
    name: "Cavendish Square",
    address: "1 Dreyer St, Claremont, Cape Town",
    location: { lat: -33.98, lng: 18.4659 },
  },
  {
    name: "Kirstenbosch Gardens",
    address: "Rhodes Dr, Newlands, Cape Town",
    location: { lat: -33.9882, lng: 18.4327 },
  },
  {
    name: "GrandWest Casino",
    address: "1 Vanguard Dr, Goodwood, Cape Town",
    location: { lat: -33.9024, lng: 18.5419 },
  },
  {
    name: "Somerset Hospital",
    address: "Main Rd, Green Point, Cape Town",
    location: { lat: -33.9075, lng: 18.4148 },
  },
];

const destinationPresets: DestinationSuggestion[] = capeTownPlaces.map((place, index) => ({
  ...place,
  icon:
    index === 0 ? <Navigation className="w-4 h-4" /> : <Clock className="w-4 h-4" />,
}));

const normalizeQuery = (value: string) => value.trim().toLowerCase();
const extractStreetNumber = (value: string) => value.match(/\b\d+[A-Za-z]?\b/)?.[0]?.toLowerCase() ?? null;
const stripStreetNumber = (value: string) => value.replace(/\b\d+[A-Za-z]?\b/g, " ").replace(/\s+/g, " ").trim();

const formatPinnedLabel = (location: DestinationLocation, prefix: "Pickup" | "Destination") =>
  `${prefix} pin (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`;

const buildNominatimUrl = (path: "search" | "reverse", params: Record<string, string>) => {
  const url = new URL(`https://nominatim.openstreetmap.org/${path}`);

  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });

  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("countrycodes", "za");
  url.searchParams.set("accept-language", "en");

  return url.toString();
};

const buildCapeTownSearchQueries = (query: string) => {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const normalized = normalizeQuery(trimmed);
  const queries = [
    trimmed,
    `${trimmed}, Cape Town`,
    `${trimmed}, Cape Town, Western Cape`,
    `${trimmed}, Cape Town, Western Cape, South Africa`,
    `${trimmed}, Western Cape`,
    `${trimmed}, City of Cape Town, Western Cape`,
    `${trimmed}, Western Cape, South Africa`,
  ];

  if (normalized.includes("cape town") && !normalized.includes("western cape")) {
    queries.push(`${trimmed}, Western Cape`);
  }

  if (normalized.includes("western cape") && !normalized.includes("south africa")) {
    queries.push(`${trimmed}, South Africa`);
  }

  return [...new Set(queries)];
};

const searchNominatimPlaces = async (query: string, limit: string) => {
  const queryVariants = buildCapeTownSearchQueries(query);
  const results: NominatimPlace[] = [];
  const seen = new Set<string>();

  for (const variant of queryVariants) {
    const data = await safeFetchJson<NominatimPlace[]>(
      buildNominatimUrl("search", {
        q: variant,
        limit,
        addressdetails: "1",
      })
    );

    for (const item of data ?? []) {
      const key = `${item.lat}:${item.lon}:${item.display_name ?? item.name ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(item);
    }

    if (results.length >= Number(limit)) break;
  }

  return results;
};

const createTypedAddressSuggestion = (query: string): DestinationSuggestion => ({
  name: "Use typed address",
  address: query.trim(),
  icon: <MapPin className="w-4 h-4" />,
});

const formatFullDisplayAddress = (displayName?: string) =>
  displayName
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ") ?? "";

const formatAddressLabel = (place: Pick<NominatimPlace, "display_name" | "address">) => {
  const details = place.address;
  const streetName = details?.road || details?.pedestrian;
  const streetLine = [details?.house_number, streetName].filter(Boolean).join(" ").trim();
  const localityLine = [
    details?.neighbourhood || details?.suburb,
    details?.city || details?.town || details?.village || details?.municipality,
  ]
    .filter(Boolean)
    .join(", ")
    .trim();
  const displayAddress = formatFullDisplayAddress(place.display_name);

  if (details?.house_number && displayAddress) return displayAddress;
  if (streetLine && displayAddress) return displayAddress;

  if (streetLine && localityLine) return `${streetLine}, ${localityLine}`;
  return streetLine || localityLine || displayAddress || "Western Cape address";
};

const scoreNominatimPlace = (query: string, place: Pick<NominatimPlace, "display_name" | "address">) => {
  const normalizedQuery = normalizeQuery(query);
  const queryNumber = extractStreetNumber(query);
  const queryStreet = normalizeQuery(stripStreetNumber(query));
  const details = place.address;
  const label = formatAddressLabel(place);
  const normalizedLabel = normalizeQuery(label);
  const placeNumber = details?.house_number?.toLowerCase() ?? null;
  const streetName = normalizeQuery(details?.road || details?.pedestrian || "");

  let score = 0;

  if (normalizedLabel === normalizedQuery) score += 120;
  if (queryNumber && placeNumber === queryNumber) score += 80;
  if (queryStreet && streetName && streetName.includes(queryStreet)) score += 60;
  if (queryStreet && normalizedLabel.includes(queryStreet)) score += 30;
  if (placeNumber && streetName) score += 20;
  if (details?.suburb || details?.city || details?.town) score += 10;

  return score;
};

const safeFetchJson = async <T,>(url: string): Promise<T | null> => {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
    });

    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
};

const getPresetMatches = (query: string): DestinationSuggestion[] => {
  const normalized = normalizeQuery(query);

  if (!normalized) {
    return destinationPresets;
  }

  return destinationPresets.filter((preset) =>
    [preset.name, preset.address].some((value) => value.toLowerCase().includes(normalized))
  );
};

const geocodeDestinationInCapeTown = async (
  query: string
): Promise<{ location: DestinationLocation; label: string } | null> => {
  const presetMatch = getPresetMatches(query)[0];
  if (presetMatch) {
    return {
      location: presetMatch.location,
      label: presetMatch.address,
    };
  }

  const googleResult = await geocodeWithGooglePlaces(query);
  if (googleResult && isServiceableCapeTownDestination(googleResult.location)) {
    return {
      location: googleResult.location,
      label: googleResult.label,
    };
  }

  const data = await searchNominatimPlaces(query, "8");

  const scoredMatches = data
    .map((item) => ({
      location: { lat: Number(item.lat), lng: Number(item.lon) },
      label: formatAddressLabel(item),
      score: scoreNominatimPlace(query, item),
      isServiceable: isServiceableCapeTownDestination({ lat: Number(item.lat), lng: Number(item.lon) }),
    }))
    .sort((a, b) => {
      if (a.isServiceable !== b.isServiceable) {
        return a.isServiceable ? -1 : 1;
      }
      return b.score - a.score;
    });

  const firstMatch = scoredMatches.find((match) => match.isServiceable);
  return firstMatch ? { location: firstMatch.location, label: firstMatch.label } : null;
};

const searchCapeTownSuggestions = async (query: string): Promise<DestinationSuggestion[]> => {
  const presetMatches = getPresetMatches(query);
  const googleMatches = await getGooglePlaceSuggestions(query);
  const data = await searchNominatimPlaces(query, "10");
  const fallbackSuggestion = query.trim() ? [createTypedAddressSuggestion(query)] : [];

  const prioritizedGoogleMatches: DestinationSuggestion[] = googleMatches.map((item) => ({
    name: item.name,
    address: item.address,
    icon: <MapPin className="w-4 h-4" />,
    placeId: item.placeId,
  }));

  if (!data.length && prioritizedGoogleMatches.length === 0) {
    return [...presetMatches, ...fallbackSuggestion];
  }

  const remoteMatches = data
    .map((item) => ({
      name: item.name || formatAddressLabel(item).split(",")[0] || "Western Cape destination",
      address: formatAddressLabel(item),
      location: { lat: Number(item.lat), lng: Number(item.lon) },
      icon: <MapPin className="w-4 h-4" />,
      score: scoreNominatimPlace(query, item),
      isServiceable: isServiceableCapeTownDestination({ lat: Number(item.lat), lng: Number(item.lon) }),
    }))
    .sort((a, b) => {
      if (a.isServiceable !== b.isServiceable) {
        return a.isServiceable ? -1 : 1;
      }
      return b.score - a.score;
    });

  const mergedMatches = [...presetMatches];

  for (const match of prioritizedGoogleMatches) {
    const exists = mergedMatches.some(
      (preset) => normalizeQuery(preset.address) === normalizeQuery(match.address)
    );

    if (!exists) {
      mergedMatches.push(match);
    }
  }

  for (const match of remoteMatches) {
    const exists = mergedMatches.some(
      (preset) => normalizeQuery(preset.address) === normalizeQuery(match.address)
    );

    if (!exists) {
      mergedMatches.push(match);
    }
  }

  for (const fallback of fallbackSuggestion) {
    const exists = mergedMatches.some(
      (suggestion) => normalizeQuery(suggestion.address) === normalizeQuery(fallback.address)
    );
    if (!exists) {
      mergedMatches.push(fallback);
    }
  }

  return mergedMatches;
};

const reverseGeocodeDestination = async (
  location: DestinationLocation,
  fallbackPrefix: "Pickup" | "Destination"
): Promise<string> => {
  const nearestKnownPlace = destinationPresets.find(
    (place) => Math.abs(place.location.lat - location.lat) < 0.002 && Math.abs(place.location.lng - location.lng) < 0.002
  );

  const reverseLookup = await safeFetchJson<NominatimPlace>(
    buildNominatimUrl("reverse", {
      lat: String(location.lat),
      lon: String(location.lng),
      zoom: "18",
      addressdetails: "1",
    })
  );

  return reverseLookup ? formatAddressLabel(reverseLookup) : nearestKnownPlace?.address ?? formatPinnedLabel(location, fallbackPrefix);
};

const resolveSuggestionLocation = async (
  destination: string,
  location?: DestinationLocation,
  placeId?: string
) => {
  if (location && isServiceableCapeTownDestination(location)) {
    return { location, label: destination };
  }

  if (placeId) {
    const googlePlace = await getGooglePlaceDetails(placeId);
    if (googlePlace && isServiceableCapeTownDestination(googlePlace.location)) {
      return {
        location: googlePlace.location,
        label: googlePlace.address,
      };
    }
  }

  const geocodedLocation = await geocodeDestinationInCapeTown(destination);
  if (geocodedLocation && isServiceableCapeTownDestination(geocodedLocation.location)) {
    return geocodedLocation;
  }

  return null;
};

const RiderHome = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { currentRide, startRideRequest, cancelRide, resetRide } = useActiveRide();
  const { state: riderAccountState } = useRiderAccount();
  const [rideState, setRideState] = useState<RideState>("idle");
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const [pickupLabel, setPickupLabel] = useState("Current Location");
  const [dropoff, setDropoff] = useState("");
  const [destinationLocation, setDestinationLocation] = useState<DestinationLocation | null>(null);
  const [selectedTier, setSelectedTier] = useState<VehicleType>("economy");
  const [bookedFareEstimate, setBookedFareEstimate] = useState<FareEstimate | null>(null);
  const [bookedChargedTotal, setBookedChargedTotal] = useState<number | null>(null);
  const [manualPickupLocation, setManualPickupLocation] = useState<DestinationLocation | null>(null);
  const [pinMode, setPinMode] = useState<"pickup" | "destination" | null>(null);
  const [requestMessage, setRequestMessage] = useState("Waiting for a nearby driver to respond...");
  const [lockedMapPosition, setLockedMapPosition] = useState<DestinationLocation | null>(null);
  const [focusPickupKey, setFocusPickupKey] = useState(0);
  const [dummyDriverLocation, setDummyDriverLocation] = useState<{ lat: number; lng: number; heading: number } | null>(null);
  const [dummyDriverActive, setDummyDriverActive] = useState(false);
  const [rideFailureReason, setRideFailureReason] = useState<string | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<Record<SavedPlaceKey, SavedPlaceValue | null>>({
    home: null,
    work: null,
  });
  const [savedPlaceEditor, setSavedPlaceEditor] = useState<SavedPlaceKey | null>(null);
  const [savedPlaceDraft, setSavedPlaceDraft] = useState("");
  const [savingSavedPlace, setSavingSavedPlace] = useState(false);
  const [savedPlaceSuggestions, setSavedPlaceSuggestions] = useState<DestinationSuggestion[]>([]);
  const [searchingSavedPlaceSuggestions, setSearchingSavedPlaceSuggestions] = useState(false);
  const [prefilledDestinationQuery, setPrefilledDestinationQuery] = useState("");
  const driverLocation = useDriverLocation(dummyDriverActive ? null : activeRideId);
  const { position: userPosition, error: geolocationError } = useGeolocation(true);

  const devicePickupLocation = useMemo<DestinationLocation>(
    () =>
      userPosition
        ? { lat: userPosition.lat, lng: userPosition.lng }
        : { lat: CAPE_TOWN_CENTER.lat, lng: CAPE_TOWN_CENTER.lng },
    [userPosition]
  );

  const livePickupLocation = manualPickupLocation ?? devicePickupLocation;
  const effectivePickupLocation = lockedMapPosition ?? livePickupLocation;

  const { nearbyDrivers, nearbyDriverCount } = useNearbyDrivers(effectivePickupLocation);
  const availableDriversForMap = useMemo(
    () =>
      nearbyDrivers.length > 0 || !ENABLE_DUMMY_DRIVER
        ? nearbyDrivers
        : [
            {
              driver_id: DUMMY_DRIVER_ID,
              lat: DUMMY_DRIVER_START.lat,
              lng: DUMMY_DRIVER_START.lng,
              heading: DUMMY_DRIVER_START.heading,
            },
          ],
    [nearbyDrivers]
  );
  const effectiveNearbyDriverCount = availableDriversForMap.length;
  const effectiveDriverLocation = dummyDriverLocation ?? driverLocation;

  useEffect(() => {
    if (!currentRide) return;

    setRideState(currentRide.rideState);
    setActiveRideId(currentRide.id);
    setPickupLabel(currentRide.pickupLabel);
    setDropoff(currentRide.dropoff);
    setDestinationLocation(currentRide.destinationLocation);
    setBookedFareEstimate(currentRide.bookedFareEstimate);
    setBookedChargedTotal(currentRide.bookedChargedTotal);
    setRequestMessage(currentRide.requestMessage);
    setRideFailureReason(currentRide.rideFailureReason);
    setLockedMapPosition(currentRide.pickupLocation);
    setDummyDriverActive(currentRide.dummyDriverActive);
    setDummyDriverLocation(currentRide.dummyDriverLocation);
    setPinMode(null);
    setSavedPlaceEditor(null);
  }, [currentRide]);

  useEffect(() => {
    if (currentRide) return;
    if (rideState === "idle" || rideState === "selecting" || rideState === "options" || rideState === "confirm") {
      return;
    }

    setRideState("idle");
    setActiveRideId(null);
    setBookedFareEstimate(null);
    setBookedChargedTotal(null);
    setRequestMessage("Waiting for a nearby driver to respond...");
    setRideFailureReason(null);
    setDummyDriverActive(false);
    setDummyDriverLocation(null);
  }, [currentRide, rideState]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const rawValue = window.localStorage.getItem(SAVED_PLACE_STORAGE_KEY);
      if (!rawValue) return;

      const parsed = JSON.parse(rawValue) as Partial<Record<SavedPlaceKey, SavedPlaceValue | null>>;
      setSavedPlaces((current) => ({
        home: parsed.home ?? current.home,
        work: parsed.work ?? current.work,
      }));
    } catch {
      // Ignore malformed local cache in demo mode.
    }
  }, []);

  useEffect(() => {
    setSavedPlaces((current) => ({
      home:
        profile?.home_address && profile.home_lat != null && profile.home_lng != null
          ? {
              address: profile.home_address,
              location: { lat: profile.home_lat, lng: profile.home_lng },
            }
          : current.home,
      work:
        profile?.work_address && profile.work_lat != null && profile.work_lng != null
          ? {
              address: profile.work_address,
              location: { lat: profile.work_lat, lng: profile.work_lng },
            }
          : current.work,
    }));
  }, [profile]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(SAVED_PLACE_STORAGE_KEY, JSON.stringify(savedPlaces));
  }, [savedPlaces]);

  useEffect(() => {
    if (!savedPlaceEditor) {
      setSavedPlaceSuggestions([]);
      setSearchingSavedPlaceSuggestions(false);
      return;
    }

    const query = savedPlaceDraft.trim();
    if (!query) {
      setSavedPlaceSuggestions(destinationPresets.slice(0, 5));
      setSearchingSavedPlaceSuggestions(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearchingSavedPlaceSuggestions(true);
      try {
        const suggestions = await searchCapeTownSuggestions(query);
        setSavedPlaceSuggestions(suggestions.slice(0, 5));
      } catch {
        setSavedPlaceSuggestions(getPresetMatches(query).slice(0, 5));
      } finally {
        setSearchingSavedPlaceSuggestions(false);
      }
    }, 220);

    return () => window.clearTimeout(timer);
  }, [savedPlaceDraft, savedPlaceEditor]);

  const routeEstimate = useMemo(() => {
    if (!destinationLocation) return null;
    return estimateRoute(effectivePickupLocation, destinationLocation);
  }, [destinationLocation, effectivePickupLocation]);

  const fareEstimates = useMemo<Record<VehicleType, FareEstimate> | null>(() => {
    if (!routeEstimate) return null;

    return {
      economy: calculateFare(routeEstimate, "economy", effectiveNearbyDriverCount),
      comfort: calculateFare(routeEstimate, "comfort", effectiveNearbyDriverCount),
      premium: calculateFare(routeEstimate, "premium", effectiveNearbyDriverCount),
    };
  }, [effectiveNearbyDriverCount, routeEstimate]);

  const selectedFareEstimate = fareEstimates?.[selectedTier] ?? null;

  const handleWhereToFocus = () => {
    setLockedMapPosition(livePickupLocation);
    setPrefilledDestinationQuery("");
    setSavedPlaceEditor(null);
    setRideState("selecting");
  };

  const openSavedPlaceEditor = (placeKey: SavedPlaceKey) => {
    setSavedPlaceDraft(savedPlaces[placeKey]?.address ?? "");
    setSavedPlaceEditor(placeKey);
  };

  const handleSavedPlaceSelect = async (placeKey: SavedPlaceKey) => {
    const savedPlace = savedPlaces[placeKey];

    if (!savedPlace) {
      openSavedPlaceEditor(placeKey);
      return;
    }

    setLockedMapPosition(livePickupLocation);
    setPrefilledDestinationQuery(savedPlace.address);
    setSavedPlaceEditor(null);
    await handleDestinationSelect(savedPlace.address, savedPlace.location);
  };

  const handleSaveSavedPlace = async (
    preferredAddress?: string,
    preferredLocation?: DestinationLocation,
    preferredPlaceId?: string
  ) => {
    if (!user || !savedPlaceEditor) {
      return;
    }

    const draft = (preferredAddress ?? savedPlaceDraft).trim();
    if (!draft) {
      toast.error(`Enter your ${savedPlaceEditor} address first.`);
      return;
    }

    setSavingSavedPlace(true);

    try {
      const result = await resolveSuggestionLocation(
        draft,
        preferredLocation,
        preferredPlaceId
      );
      const resolvedLocation = result?.location ?? null;
      const resolvedAddress = result?.label ?? draft;

      if (!resolvedLocation || !isServiceableCapeTownDestination(resolvedLocation)) {
        toast.error(CAPE_TOWN_RIDE_MESSAGE);
        return;
      }

      const updatePayload =
        savedPlaceEditor === "home"
          ? {
              home_address: resolvedAddress,
              home_lat: resolvedLocation.lat,
              home_lng: resolvedLocation.lng,
            }
          : {
              work_address: resolvedAddress,
              work_lat: resolvedLocation.lat,
              work_lng: resolvedLocation.lng,
            };

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("user_id", user.id);

      if (error) {
        setSavedPlaces((current) => ({
          ...current,
          [savedPlaceEditor]: {
            address: resolvedAddress,
            location: resolvedLocation,
          },
        }));
        setSavedPlaceDraft(resolvedAddress);
        setSavedPlaceSuggestions([]);
        setSavedPlaceEditor(null);
        toast.success(`${savedPlaceEditor === "home" ? "Home" : "Work"} address saved on this device`);
        return;
      }

      setSavedPlaces((current) => ({
        ...current,
        [savedPlaceEditor]: {
          address: resolvedAddress,
          location: resolvedLocation,
        },
      }));
      setSavedPlaceDraft(resolvedAddress);
      setSavedPlaceSuggestions([]);
      toast.success(`${savedPlaceEditor === "home" ? "Home" : "Work"} address saved`);
      setSavedPlaceEditor(null);
    } finally {
      setSavingSavedPlace(false);
    }
  };

  const handlePickupSelect = async (
    pickup: string,
    location?: DestinationLocation,
    placeId?: string
  ) => {
    let resolvedLocation = location ?? null;

    if (!resolvedLocation) {
      try {
        const result = await resolveSuggestionLocation(pickup, location, placeId);
        resolvedLocation = result?.location ?? null;
        if (result?.label) {
          pickup = result.label;
        }
      } catch {
        toast.error("We couldn't verify that pickup location right now. Please try again.");
        return;
      }
    }

    if (!resolvedLocation || !isServiceableCapeTownDestination(resolvedLocation)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return;
    }

    setPickupLabel(pickup);
    setManualPickupLocation(resolvedLocation);
    setLockedMapPosition(resolvedLocation);
    setFocusPickupKey((value) => value + 1);
    setPinMode(null);
  };

  const handleDestinationSelect = async (
    destination: string,
    location?: DestinationLocation,
    placeId?: string
  ) => {
    let resolvedLocation = location ?? null;

    if (!resolvedLocation) {
      try {
        const result = await resolveSuggestionLocation(destination, location, placeId);
        resolvedLocation = result?.location ?? null;
        if (result?.label) {
          destination = result.label;
        }
      } catch {
        toast.error("We couldn't verify that destination right now. Please try again.");
        return;
      }
    }

    if (!resolvedLocation || !isServiceableCapeTownDestination(resolvedLocation)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return;
    }

    setDropoff(destination);
    setDestinationLocation(resolvedLocation);
    setPrefilledDestinationQuery(destination);
    setPinMode(null);
    setRideState("options");
  };

  const handleMapPin = async (mode: "pickup" | "destination", location: DestinationLocation) => {
    if (!isServiceableCapeTownDestination(location)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return;
    }

    try {
      const label = await reverseGeocodeDestination(
        location,
        mode === "pickup" ? "Pickup" : "Destination"
      );

      if (mode === "pickup") {
        setPickupLabel(label);
        setManualPickupLocation(location);
        setLockedMapPosition(location);
        setFocusPickupKey((value) => value + 1);
        toast.success("Pinned pickup selected");
      } else {
        setDropoff(label);
        setDestinationLocation(location);
        setRideState("options");
        toast.success("Pinned destination selected");
      }
    } catch {
      if (mode === "pickup") {
        setPickupLabel("Pinned pickup");
        setManualPickupLocation(location);
        setLockedMapPosition(location);
        setFocusPickupKey((value) => value + 1);
      } else {
        setDropoff(formatPinnedLabel(location, "Destination"));
        setDestinationLocation(location);
        setRideState("options");
      }
    }

    setPinMode(null);
  };

  const handleTierSelect = (tier: VehicleType) => {
    setSelectedTier(tier);
    setRideState("confirm");
  };

  const handleRequestRide = async () => {
    if (!selectedFareEstimate || !destinationLocation || !routeEstimate) {
      toast.error("Choose a valid destination before requesting a ride");
      return;
    }

    const requestStarted = await startRideRequest({
      pickupLabel,
      pickupLocation: effectivePickupLocation,
      dropoff,
      destinationLocation,
      selectedFareEstimate,
      effectiveNearbyDriverCount,
      nearbyDriversLength: nearbyDrivers.length,
    });

    if (!requestStarted) {
      setRideState("confirm");
    }
  };

  const handleBack = () => {
    if (rideState === "selecting") setRideState("idle");
    else if (rideState === "options") setRideState("selecting");
    else if (rideState === "confirm") setRideState("options");
  };

  const handleReset = () => {
    resetRide();
    setRideState("idle");
    setDropoff("");
    setDestinationLocation(null);
    setSelectedTier("economy");
    setBookedFareEstimate(null);
    setBookedChargedTotal(null);
    setPinMode(null);
    setRequestMessage("Waiting for a nearby driver to respond...");
    setRideFailureReason(null);
    setLockedMapPosition(null);
    setActiveRideId(null);
    setDummyDriverActive(false);
    setDummyDriverLocation(null);
    setSavedPlaceEditor(null);
    setSavedPlaceDraft("");
    setPrefilledDestinationQuery("");
  };

  const handleCancelRide = async () => {
    if (!activeRideId) {
      handleReset();
      return;
    }

    await cancelRide();
  };

  useEffect(() => {
    if (!userPosition || manualPickupLocation || pickupLabel !== "Current Location") return;

    void reverseGeocodeDestination(
      { lat: userPosition.lat, lng: userPosition.lng },
      "Pickup"
    ).then((label) => {
      setPickupLabel(label);
    });
  }, [manualPickupLocation, pickupLabel, userPosition]);

  const getSheetHeight = () => {
    switch (rideState) {
      case "idle":
        return savedPlaceEditor ? 360 : 240;
      case "selecting":
        return 460;
      case "options":
        return 420;
      case "confirm":
        return 520;
      case "searching":
        return 340;
      case "matched":
        return 320;
      case "arriving":
        return 320;
      case "in-trip":
        return 320;
      case "completed":
        return 520;
      case "failed":
        return 260;
      default:
        return 200;
    }
  };

  return (
    <div className="relative h-dvh min-h-dvh w-full overflow-hidden bg-secondary">
      <MapView
        rideState={rideState}
        driverLocation={effectiveDriverLocation}
        availableDrivers={availableDriversForMap}
        availableDriverCount={effectiveNearbyDriverCount}
        userPosition={userPosition}
        pickupLocation={rideState === "idle" ? null : effectivePickupLocation}
        pickupLabel={rideState === "idle" ? null : pickupLabel}
        destinationLocation={destinationLocation}
        focusPickupKey={focusPickupKey}
        isExpanded={rideState !== "idle"}
        pinMode={rideState === "selecting" || rideState === "options" || rideState === "confirm" ? pinMode : null}
        onPinLocation={handleMapPin}
      />

      <div className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate("/account")}
            className="h-10 w-10 rounded-full bg-card border border-border flex items-center justify-center shadow-sm"
            aria-label="Go to account page"
          >
            <span className="text-sm font-bold tracking-display text-foreground">J</span>
          </button>
          {rideState !== "idle" && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={handleBack}
              className="h-10 px-4 rounded-full bg-card border border-border flex items-center gap-1 shadow-sm text-sm font-medium text-foreground"
            >
              Back
            </motion.button>
          )}
        </div>
      </div>

      <BottomSheet height={getSheetHeight()}>
        <AnimatePresence mode="wait">
          {rideState === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <WhereToInput onFocus={handleWhereToFocus} />
              <div className="mt-4 flex gap-3">
                <SavedPlace
                  icon={<Navigation className="w-4 h-4" />}
                  label="Home"
                  subtitle={savedPlaces.home?.address ?? "Add home"}
                  onSelect={() => void handleSavedPlaceSelect("home")}
                  onChange={() => openSavedPlaceEditor("home")}
                />
                <SavedPlace
                  icon={<MapPin className="w-4 h-4" />}
                  label="Work"
                  subtitle={savedPlaces.work?.address ?? "Add work"}
                  onSelect={() => void handleSavedPlaceSelect("work")}
                  onChange={() => openSavedPlaceEditor("work")}
                />
              </div>
              {savedPlaceEditor && (
                <div className="mt-4 rounded-2xl border border-border bg-card p-4 space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-foreground tracking-display">
                      {savedPlaceEditor === "home" ? "Set home address" : "Set work address"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Save a Western Cape address here, then tap the button anytime to drop it into your destination search.
                    </p>
                  </div>
                  <input
                    value={savedPlaceDraft}
                    onChange={(event) => setSavedPlaceDraft(event.target.value)}
                    placeholder={savedPlaceEditor === "home" ? "Enter home address" : "Enter work address"}
                    className="w-full rounded-xl border border-border bg-secondary px-3 py-3 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                  />
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        Suggested addresses
                      </p>
                      {searchingSavedPlaceSuggestions && (
                        <p className="text-[11px] text-muted-foreground">
                          {hasGooglePlacesConfig() ? "Searching Google Places..." : "Searching Western Cape..."}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      {savedPlaceSuggestions.map((suggestion) => (
                        <button
                          key={`${suggestion.name}-${suggestion.address}`}
                          type="button"
                          onClick={() =>
                            void handleSaveSavedPlace(
                              suggestion.address,
                              suggestion.location,
                              suggestion.placeId
                            )
                          }
                          className="w-full rounded-xl border border-border bg-secondary/60 px-3 py-3 text-left transition-colors hover:border-foreground/20"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                              {suggestion.icon}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-foreground truncate">{suggestion.name}</p>
                              <p className="text-xs text-muted-foreground truncate">{suggestion.address}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                      {!searchingSavedPlaceSuggestions && savedPlaceSuggestions.length === 0 && (
                        <p className="rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                          No Western Cape matches found yet. Keep typing a street, suburb, or place name.
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setSavedPlaceEditor(null)}
                      className="flex-1 rounded-xl border border-border px-3 py-3 text-sm font-medium text-foreground"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveSavedPlace()}
                      disabled={savingSavedPlace}
                      className="flex-1 rounded-xl bg-foreground px-3 py-3 text-sm font-semibold text-background disabled:opacity-60"
                    >
                      {savingSavedPlace ? "Saving..." : "Save address"}
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {rideState === "selecting" && (
            <motion.div
              key="selecting"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <DestinationSelector
                pickup={pickupLabel}
                onUseCurrentLocation={() => {
                  if (!userPosition) {
                    toast.error("Turn on location services or set your pickup manually.");
                    return;
                  }

                  setManualPickupLocation(null);
                  setLockedMapPosition(devicePickupLocation);
                  setFocusPickupKey((value) => value + 1);
                  setPinMode(null);

                  void reverseGeocodeDestination(devicePickupLocation, "Pickup").then((label) => {
                    setPickupLabel(label);
                  });
                }}
                hasLocationServices={Boolean(userPosition)}
                pickupIsManual={Boolean(manualPickupLocation)}
                locationError={geolocationError}
                destinations={destinationPresets}
                initialDestinationQuery={prefilledDestinationQuery}
                pinMode={pinMode}
                onTogglePinMode={(mode) => setPinMode((current) => (current === mode ? null : mode))}
                onSelectPickup={handlePickupSelect}
                onSelectDestination={handleDestinationSelect}
              />
            </motion.div>
          )}

          {rideState === "options" && fareEstimates && (
            <motion.div
              key="options"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <RideOptions
                selectedTier={selectedTier}
                fareEstimates={fareEstimates}
                nearbyDriverCount={effectiveNearbyDriverCount}
                onSelect={handleTierSelect}
              />
            </motion.div>
          )}

          {rideState === "confirm" && selectedFareEstimate && (
            <motion.div
              key="confirm"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <RideConfirm
                tier={selectedTier}
                dropoff={dropoff}
                fareEstimate={selectedFareEstimate}
                chargedTotal={riderAccountState.freeRideCredits > 0 ? 0 : selectedFareEstimate.breakdown.total}
                onRequest={handleRequestRide}
              />
              
            </motion.div>
          )}

          {rideState === "searching" && (
            <motion.div
              key="searching"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <SearchingDriver
                message={requestMessage}
                statusHint="Drivers are nearby. Please wait while we look for the first driver to accept your request."
                onCancel={handleCancelRide}
              />
            </motion.div>
          )}

          {(rideState === "matched" || rideState === "arriving" || rideState === "in-trip") && (
            <motion.div
              key={rideState}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <DriverCard
                onCancel={handleCancelRide}
                driverLocation={effectiveDriverLocation}
                driverName={dummyDriverActive ? DUMMY_DRIVER_NAME : undefined}
                destinationLabel={dropoff}
                tripPhase={
                  rideState === "arriving"
                    ? "arrived"
                    : rideState === "in-trip"
                    ? "destination"
                    : "pickup"
                }
              />
            </motion.div>
          )}

          {rideState === "failed" && (
            <motion.div
              key="failed"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="space-y-4 py-2"
            >
              <div className="flex items-start gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4">
                <div className="h-10 w-10 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
                  <XCircle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-foreground tracking-display">Unable to match your trip</h3>
                  <p className="text-sm text-muted-foreground">{requestMessage}</p>
                  {rideFailureReason && rideFailureReason !== requestMessage ? (
                    <p className="text-xs text-muted-foreground">{rideFailureReason}</p>
                  ) : null}
                </div>
              </div>
              <button
                onClick={handleReset}
                className="w-full py-3.5 rounded-xl bg-foreground text-background font-semibold text-sm transition-all active:scale-[0.98]"
              >
                Done
              </button>
            </motion.div>
          )}

          {rideState === "completed" && activeRideId && bookedFareEstimate && (
            <motion.div
              key="completed"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <TripSummary
                rideId={activeRideId}
                pickup={pickupLabel}
                dropoff={dropoff}
                fareEstimate={bookedFareEstimate}
                chargedTotal={bookedChargedTotal ?? bookedFareEstimate.breakdown.total}
                onDone={handleReset}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </BottomSheet>
    </div>
  );
};

const SavedPlace = ({
  icon,
  label,
  subtitle,
  onSelect,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  subtitle: string;
  onSelect: () => void;
  onChange: () => void;
}) => (
  <div className="min-w-0 basis-0 flex-1 rounded-xl bg-secondary border border-border p-3">
    <button onClick={onSelect} className="flex w-full min-w-0 items-center gap-3 text-left">
      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
      </div>
    </button>
    <button
      type="button"
      onClick={onChange}
      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-action"
    >
      <Pencil className="h-3.5 w-3.5" />
      Change
    </button>
  </div>
);

const DestinationSelector = ({
  pickup,
  onUseCurrentLocation,
  hasLocationServices,
  pickupIsManual,
  locationError,
  destinations,
  initialDestinationQuery,
  pinMode,
  onTogglePinMode,
  onSelectPickup,
  onSelectDestination,
}: {
  pickup: string;
  onUseCurrentLocation: () => void;
  hasLocationServices: boolean;
  pickupIsManual: boolean;
  locationError: string | null;
  destinations: DestinationSuggestion[];
  initialDestinationQuery: string;
  pinMode: "pickup" | "destination" | null;
  onTogglePinMode: (mode: "pickup" | "destination") => void;
  onSelectPickup: (pickup: string, location?: DestinationLocation, placeId?: string) => Promise<void>;
  onSelectDestination: (dest: string, location?: DestinationLocation, placeId?: string) => Promise<void>;
}) => {
  const [pickupQuery, setPickupQuery] = useState(pickup === "Current Location" ? "" : pickup);
  const [destinationQuery, setDestinationQuery] = useState(initialDestinationQuery);
  const [activeField, setActiveField] = useState<"pickup" | "destination">("destination");
  const [suggestions, setSuggestions] = useState<DestinationSuggestion[]>(destinations);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setPickupQuery(pickup === "Current Location" ? "" : pickup);
  }, [pickup]);

  useEffect(() => {
    setDestinationQuery(initialDestinationQuery);
    if (initialDestinationQuery.trim()) {
      setActiveField("destination");
    }
  }, [initialDestinationQuery]);

  useEffect(() => {
    const query = activeField === "pickup" ? pickupQuery : destinationQuery;

    if (!query.trim()) {
      setSuggestions(destinations);
      setSearching(false);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setSuggestions(await searchCapeTownSuggestions(query.trim()));
      } catch {
        setSuggestions(getPresetMatches(query.trim()));
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [activeField, destinationQuery, destinations, pickupQuery]);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div
          className={`rounded-xl border px-3 py-2 text-sm ${
            pickupIsManual
              ? "border-action/30 bg-action/5 text-foreground"
              : hasLocationServices
              ? "border-border bg-card text-foreground"
              : "border-amber-300/50 bg-amber-50 text-amber-950"
          }`}
        >
          <p className="font-medium tracking-display">
            {pickupIsManual
              ? "Manual pickup set"
              : hasLocationServices
              ? "Using current location"
              : "Pickup location still needed"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pickupIsManual
              ? pickup
              : hasLocationServices
              ? pickup
              : locationError || "Location services are off. Type a pickup address or pin it on the map."}
          </p>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary border border-border">
          <div className="w-2.5 h-2.5 rounded-full bg-foreground" />
          <input
            placeholder="Pickup location"
            value={pickupQuery}
            onFocus={() => setActiveField("pickup")}
            onChange={(e) => setPickupQuery(e.target.value)}
            className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground text-foreground"
            onKeyDown={async (e) => {
              if (e.key === "Enter" && e.currentTarget.value) {
                await onSelectPickup(e.currentTarget.value);
              }
            }}
          />
          <button
            type="button"
            onClick={onUseCurrentLocation}
            className="h-9 w-9 rounded-full border border-border bg-card text-foreground flex items-center justify-center transition-colors"
            aria-label="Use current location as pickup"
            title="Use current location"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onTogglePinMode("pickup")}
            className={`h-9 w-9 rounded-full border flex items-center justify-center transition-colors ${
              pinMode === "pickup"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground"
            }`}
            aria-label={pinMode === "pickup" ? "Disable pickup pin mode" : "Enable pickup pin mode"}
            title="Pin pickup on the map"
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary border border-action/50 ring-2 ring-action/20">
          <div className="w-2.5 h-2.5 rounded-full border-2 border-action bg-transparent" />
          <input
            autoFocus
            placeholder="Where to?"
            value={destinationQuery}
            onFocus={() => setActiveField("destination")}
            onChange={(e) => setDestinationQuery(e.target.value)}
            className="flex-1 text-sm bg-transparent outline-none placeholder:text-muted-foreground text-foreground"
            onKeyDown={async (e) => {
              if (e.key === "Enter" && e.currentTarget.value) {
                await onSelectDestination(e.currentTarget.value);
              }
            }}
          />
          <button
            type="button"
            onClick={() => onTogglePinMode("destination")}
            className={`h-9 w-9 rounded-full border flex items-center justify-center transition-colors ${
              pinMode === "destination"
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-foreground"
            }`}
            aria-label={pinMode === "destination" ? "Disable destination pin mode" : "Enable destination pin mode"}
            title={pinMode === "destination" ? "Tap the map to pin a destination" : "Pin destination on the map"}
          >
            <Crosshair className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-1">
          {(activeField === "pickup" ? pickupQuery : destinationQuery).trim() ? "Nearby Matches" : "Western Cape Destinations"}
        </p>
        {searching && (
          <p className="px-1 text-xs text-muted-foreground">
            {hasGooglePlacesConfig() ? "Searching Google Places..." : "Searching within Western Cape..."}
          </p>
        )}
        {!searching && suggestions.length === 0 && (
          <p className="px-1 text-xs text-muted-foreground">
            No supported destinations found within the Western Cape.
          </p>
        )}
        {suggestions.map((place) => (
          <button
            key={`${place.name}-${place.address}`}
            onClick={() =>
              void (activeField === "pickup"
                ? onSelectPickup(place.address, place.location, place.placeId)
                : onSelectDestination(place.address, place.location, place.placeId))
            }
            className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-secondary transition-colors text-left"
          >
            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              {place.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">{place.name}</p>
              <p className="text-xs text-muted-foreground truncate">{place.address}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </button>
        ))}
        {(activeField === "pickup" ? pickupQuery : destinationQuery).trim() && (
          <p className="px-1 pt-2 text-[11px] text-muted-foreground">
            JRides currently supports destinations within the Western Cape.
          </p>
        )}
        <p className="px-1 pt-1 text-[11px] text-muted-foreground">
          {pinMode === "pickup"
            ? "Pickup pin mode is on. Tap the map once to set pickup."
            : pinMode === "destination"
            ? "Destination pin mode is on. Tap the map once to set destination."
            : "Use the target buttons to pin either the pickup or destination on the map."}
        </p>
      </div>
    </div>
  );
};

export default RiderHome;
