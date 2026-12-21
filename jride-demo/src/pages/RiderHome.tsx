import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapPin, Navigation, Clock, ChevronRight, Crosshair, XCircle, LocateFixed, Pencil } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useNearbyDrivers } from "@/hooks/useNearbyDrivers";
import {
  CAPE_TOWN_CENTER,
  isServiceableCapeTownDestination,
  type GeoPoint,
} from "@/lib/map";
import { demoService, nearestPlace, PLACES, searchPlaces } from "@/data";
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
}

interface SavedPlaceValue {
  address: string;
  location: DestinationLocation;
}

const SAVED_PLACE_STORAGE_KEY = "jrides.savedPlaces";

const CAPE_TOWN_RIDE_MESSAGE = "JRides currently supports rides within the Western Cape.";
const UNKNOWN_PLACE_MESSAGE = "Pick a place from the list, or pin it on the map.";
/** A dropped pin takes the name of a seeded place this close to it. */
const PIN_SNAP_KM = 0.5;

const toSuggestion = (place: (typeof PLACES)[number], index: number): DestinationSuggestion => ({
  name: place.name,
  address: place.address,
  location: { lat: place.lat, lng: place.lng },
  icon: index === 0 ? <Navigation className="w-4 h-4" /> : <Clock className="w-4 h-4" />,
});

const destinationPresets: DestinationSuggestion[] = PLACES.map(toSuggestion);

const getPresetMatches = (query: string): DestinationSuggestion[] => searchPlaces(query).map(toSuggestion);

const formatPinnedLabel = (location: DestinationLocation, prefix: "Pickup" | "Destination") =>
  `${prefix} pin (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`;

/** The seeded place at a point, or a pin label when none is close. */
const describeLocation = (location: DestinationLocation, fallbackPrefix: "Pickup" | "Destination") =>
  nearestPlace(location, PIN_SNAP_KM)?.address ?? formatPinnedLabel(location, fallbackPrefix);

/** A typed address resolves to the first seeded place that matches it. */
const resolveSuggestionLocation = (destination: string, location?: DestinationLocation) => {
  if (location) return { location, label: destination };
  const match = searchPlaces(destination)[0];
  return match ? { location: { lat: match.lat, lng: match.lng }, label: match.address } : null;
};

const RiderHome = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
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
  const [rideFailureReason, setRideFailureReason] = useState<string | null>(null);
  const [savedPlaces, setSavedPlaces] = useState<Record<SavedPlaceKey, SavedPlaceValue | null>>({
    home: null,
    work: null,
  });
  const [savedPlaceEditor, setSavedPlaceEditor] = useState<SavedPlaceKey | null>(null);
  const [savedPlaceDraft, setSavedPlaceDraft] = useState("");
  const [savingSavedPlace, setSavingSavedPlace] = useState(false);
  const [savedPlaceSuggestions, setSavedPlaceSuggestions] = useState<DestinationSuggestion[]>([]);
  const [prefilledDestinationQuery, setPrefilledDestinationQuery] = useState("");
  const { position: userPosition, error: geolocationError } = useGeolocation(true);

  // Outside the Western Cape there are no demo drivers, so visitors elsewhere start in Cape Town.
  const devicePickupLocation = useMemo<DestinationLocation>(
    () =>
      userPosition && isServiceableCapeTownDestination(userPosition)
        ? { lat: userPosition.lat, lng: userPosition.lng }
        : { lat: CAPE_TOWN_CENTER.lat, lng: CAPE_TOWN_CENTER.lng },
    [userPosition]
  );

  const livePickupLocation = manualPickupLocation ?? devicePickupLocation;
  const effectivePickupLocation = lockedMapPosition ?? livePickupLocation;

  const { nearbyDrivers, nearbyDriverCount } = useNearbyDrivers(effectivePickupLocation);
  const effectiveDriverLocation = currentRide?.driverLocation ?? null;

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
      return;
    }

    setSavedPlaceSuggestions(getPresetMatches(savedPlaceDraft).slice(0, 5));
  }, [savedPlaceDraft, savedPlaceEditor]);

  const routeEstimate = useMemo(() => {
    if (!destinationLocation) return null;
    return estimateRoute(effectivePickupLocation, destinationLocation);
  }, [destinationLocation, effectivePickupLocation]);

  const fareEstimates = useMemo<Record<VehicleType, FareEstimate> | null>(() => {
    if (!routeEstimate) return null;

    return {
      economy: calculateFare(routeEstimate, "economy", nearbyDriverCount),
      comfort: calculateFare(routeEstimate, "comfort", nearbyDriverCount),
      premium: calculateFare(routeEstimate, "premium", nearbyDriverCount),
    };
  }, [nearbyDriverCount, routeEstimate]);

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

  const handleSaveSavedPlace = async (preferredAddress?: string, preferredLocation?: DestinationLocation) => {
    if (!user || !savedPlaceEditor) {
      return;
    }

    const draft = (preferredAddress ?? savedPlaceDraft).trim();
    if (!draft) {
      toast.error(`Enter your ${savedPlaceEditor} address first.`);
      return;
    }

    const result = resolveSuggestionLocation(draft, preferredLocation);
    if (!result) {
      toast.error(UNKNOWN_PLACE_MESSAGE);
      return;
    }
    if (!isServiceableCapeTownDestination(result.location)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return;
    }

    const { location: resolvedLocation, label: resolvedAddress } = result;
    setSavingSavedPlace(true);

    try {
      await demoService.profiles.update(
        user.id,
        savedPlaceEditor === "home"
          ? { home_address: resolvedAddress, home_lat: resolvedLocation.lat, home_lng: resolvedLocation.lng }
          : { work_address: resolvedAddress, work_lat: resolvedLocation.lat, work_lng: resolvedLocation.lng }
      );
      setSavedPlaces((current) => ({
        ...current,
        [savedPlaceEditor]: { address: resolvedAddress, location: resolvedLocation },
      }));
      setSavedPlaceDraft(resolvedAddress);
      setSavedPlaceSuggestions([]);
      setSavedPlaceEditor(null);
      toast.success(`${savedPlaceEditor === "home" ? "Home" : "Work"} address saved`);
      void refreshProfile();
    } catch {
      toast.error("We couldn't save that address. Please try again.");
    } finally {
      setSavingSavedPlace(false);
    }
  };

  /** A chosen place: from the list (with a location) or typed and matched to a seeded place. */
  const resolveStop = (label: string, location?: DestinationLocation) => {
    const result = resolveSuggestionLocation(label, location);
    if (!result) {
      toast.error(UNKNOWN_PLACE_MESSAGE);
      return null;
    }
    if (!isServiceableCapeTownDestination(result.location)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return null;
    }
    return result;
  };

  const handlePickupSelect = async (pickup: string, location?: DestinationLocation) => {
    const result = resolveStop(pickup, location);
    if (!result) return;

    setPickupLabel(result.label);
    setManualPickupLocation(result.location);
    setLockedMapPosition(result.location);
    setFocusPickupKey((value) => value + 1);
    setPinMode(null);
  };

  const handleDestinationSelect = async (destination: string, location?: DestinationLocation) => {
    const result = resolveStop(destination, location);
    if (!result) return;

    setDropoff(result.label);
    setDestinationLocation(result.location);
    setPrefilledDestinationQuery(result.label);
    setPinMode(null);
    setRideState("options");
  };

  const handleMapPin = async (mode: "pickup" | "destination", location: DestinationLocation) => {
    if (!isServiceableCapeTownDestination(location)) {
      toast.error(CAPE_TOWN_RIDE_MESSAGE);
      return;
    }

    const label = describeLocation(location, mode === "pickup" ? "Pickup" : "Destination");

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
    if (manualPickupLocation || pickupLabel !== "Current Location") return;
    setPickupLabel(describeLocation(devicePickupLocation, "Pickup"));
  }, [devicePickupLocation, manualPickupLocation, pickupLabel]);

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
    <div className="relative h-app w-full overflow-hidden bg-secondary">
      <MapView
        rideState={rideState}
        driverLocation={effectiveDriverLocation}
        availableDrivers={nearbyDrivers}
        availableDriverCount={nearbyDriverCount}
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
                      Pick a place to save, then tap the button anytime to drop it into your destination search.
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
                    </div>
                    <div className="space-y-2">
                      {savedPlaceSuggestions.map((suggestion) => (
                        <button
                          key={`${suggestion.name}-${suggestion.address}`}
                          type="button"
                          onClick={() =>
                            void handleSaveSavedPlace(suggestion.address, suggestion.location)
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
                      {savedPlaceSuggestions.length === 0 && (
                        <p className="rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
                          No matching places. Try a suburb or landmark, like Sea Point or Kirstenbosch.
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

                  setPickupLabel(describeLocation(devicePickupLocation, "Pickup"));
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
                nearbyDriverCount={nearbyDriverCount}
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
                driver={currentRide?.driver ?? undefined}
                target={rideState === "in-trip" ? destinationLocation : effectivePickupLocation}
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
  onSelectPickup: (pickup: string, location?: DestinationLocation) => Promise<void>;
  onSelectDestination: (dest: string, location?: DestinationLocation) => Promise<void>;
}) => {
  const [pickupQuery, setPickupQuery] = useState(pickup === "Current Location" ? "" : pickup);
  const [destinationQuery, setDestinationQuery] = useState(initialDestinationQuery);
  const [activeField, setActiveField] = useState<"pickup" | "destination">("destination");

  useEffect(() => {
    setPickupQuery(pickup === "Current Location" ? "" : pickup);
  }, [pickup]);

  useEffect(() => {
    setDestinationQuery(initialDestinationQuery);
    if (initialDestinationQuery.trim()) {
      setActiveField("destination");
    }
  }, [initialDestinationQuery]);

  const query = activeField === "pickup" ? pickupQuery : destinationQuery;
  const suggestions = useMemo(
    () => (query.trim() ? getPresetMatches(query) : destinations),
    [destinations, query]
  );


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
        {suggestions.length === 0 && (
          <p className="px-1 text-xs text-muted-foreground">
            No matching places. JRides demo rides go between {destinations.length} places around Cape Town.
          </p>
        )}
        {suggestions.map((place) => (
          <button
            key={`${place.name}-${place.address}`}
            onClick={() =>
              void (activeField === "pickup"
                ? onSelectPickup(place.address, place.location)
                : onSelectDestination(place.address, place.location))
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
