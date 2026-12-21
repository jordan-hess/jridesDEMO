import { memo, useEffect, useMemo, useRef } from "react";
import L, { type CircleMarker, type LatLngBoundsExpression, type Map as LeafletMap, type Marker, type Polyline } from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  CAPE_TOWN_BOUNDS,
  CAPE_TOWN_CENTER,
  clampToCapeTown,
  getEffectiveMapCenter,
  getDistanceKm,
  isServiceableCapeTownDestination,
  isWithinCapeTownBounds,
} from "@/lib/map";

interface DriverLocation {
  lat: number;
  lng: number;
  heading: number;
}

interface NearbyDriverLocation {
  driver_id: string;
  lat: number;
  lng: number;
  heading: number | null;
}

interface UserPosition {
  lat: number;
  lng: number;
}

interface DestinationLocation {
  lat: number;
  lng: number;
}

interface MapViewProps {
  rideState: string;
  driverLocation?: DriverLocation | null;
  availableDrivers?: NearbyDriverLocation[];
  availableDriverCount?: number;
  userPosition?: UserPosition | null;
  pickupLocation?: DestinationLocation | null;
  pickupLabel?: string | null;
  destinationLocation?: DestinationLocation | null;
  focusPickupKey?: number;
  isExpanded?: boolean;
  pinMode?: "pickup" | "destination" | null;
  onPinLocation?: (mode: "pickup" | "destination", location: DestinationLocation) => void;
}

const routeStates = new Set(["options", "confirm", "searching", "matched", "arriving", "in-trip"]);
const driverStates = new Set(["matched", "arriving", "in-trip"]);
const inspectableStates = new Set(["options", "confirm", "searching", "matched", "arriving", "in-trip"]);

const createPinIcon = (variant: "pickup" | "destination") =>
  L.divIcon({
    className: "jrides-pin-wrapper",
    html: `<div class="jrides-pin jrides-pin-${variant}"><span class="jrides-pin-dot"></span></div>`,
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    tooltipAnchor: [0, -36],
  });

const createMarker = (
  map: LeafletMap,
  lat: number,
  lng: number,
  options: { radius: number; color: string; fillColor: string; fillOpacity?: number; weight?: number }
) =>
  L.circleMarker([lat, lng], {
    radius: options.radius,
    color: options.color,
    fillColor: options.fillColor,
    fillOpacity: options.fillOpacity ?? 1,
    weight: options.weight ?? 2,
  }).addTo(map);

const MapView = ({
  rideState,
  driverLocation,
  availableDrivers = [],
  availableDriverCount = 0,
  userPosition,
  pickupLocation,
  pickupLabel,
  destinationLocation,
  focusPickupKey = 0,
  isExpanded = false,
  pinMode = null,
  onPinLocation,
}: MapViewProps) => {
  const mapRootRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const userMarkerRef = useRef<CircleMarker | null>(null);
  const pickupMarkerRef = useRef<Marker | null>(null);
  const pickupHaloRef = useRef<CircleMarker | null>(null);
  const driverMarkerRef = useRef<CircleMarker | null>(null);
  const nearbyDriverMarkersRef = useRef<Map<string, CircleMarker>>(new Map());
  const routeLineRef = useRef<Polyline | null>(null);
  const destinationMarkerRef = useRef<Marker | null>(null);
  const hasUserAdjustedViewRef = useRef(false);
  const lastAutoFocusedPickupKeyRef = useRef<string | null>(null);
  const lastForcedFocusPickupKeyRef = useRef<number>(0);
  const lastPickupKeyRef = useRef<string | null>(null);
  const lastDestinationKeyRef = useRef<string | null>(null);
  const lastAutoFocusedDestinationKeyRef = useRef<string | null>(null);
  const lastIdleCenterRef = useRef<DestinationLocation | null>(null);

  const safeUserPosition = useMemo(() => {
    if (!userPosition) return null;
    return isWithinCapeTownBounds(userPosition) ? userPosition : clampToCapeTown(userPosition);
  }, [userPosition]);

  const safePickupPosition = useMemo(() => {
    if (!pickupLocation) return null;
    return isWithinCapeTownBounds(pickupLocation) ? pickupLocation : clampToCapeTown(pickupLocation);
  }, [pickupLocation]);

  const safeDriverPosition = useMemo(() => {
    if (!driverLocation) return null;
    return isWithinCapeTownBounds(driverLocation) ? driverLocation : clampToCapeTown(driverLocation);
  }, [driverLocation]);

  const safeAvailableDrivers = useMemo(
    () =>
      availableDrivers.map((driver) => ({
        ...driver,
        ...(isWithinCapeTownBounds(driver) ? driver : clampToCapeTown(driver)),
      })),
    [availableDrivers]
  );

  const safeDestination = useMemo(() => {
    if (!destinationLocation) return null;
    return isWithinCapeTownBounds(destinationLocation) ? destinationLocation : clampToCapeTown(destinationLocation);
  }, [destinationLocation]);

  const effectiveCenter = useMemo(
    () => getEffectiveMapCenter((safePickupPosition ?? safeUserPosition) ?? undefined),
    [safePickupPosition, safeUserPosition]
  );

  const destinationBounds = useMemo<LatLngBoundsExpression | null>(() => {
    if (!safeDestination) return null;

    const [centerLat, centerLng] = effectiveCenter as [number, number];

    return [
      [Math.min(centerLat, safeDestination.lat), Math.min(centerLng, safeDestination.lng)],
      [Math.max(centerLat, safeDestination.lat), Math.max(centerLng, safeDestination.lng)],
    ];
  }, [effectiveCenter, safeDestination]);

  useEffect(() => {
    const destinationKey = safeDestination
      ? `${safeDestination.lat.toFixed(5)}:${safeDestination.lng.toFixed(5)}`
      : null;
    const pickupKey = safePickupPosition
      ? `${safePickupPosition.lat.toFixed(5)}:${safePickupPosition.lng.toFixed(5)}`
      : null;

    if (pickupKey !== lastPickupKeyRef.current) {
      hasUserAdjustedViewRef.current = false;
      lastPickupKeyRef.current = pickupKey;
      lastAutoFocusedPickupKeyRef.current = null;
    }

    if (destinationKey !== lastDestinationKeyRef.current) {
      hasUserAdjustedViewRef.current = false;
      lastDestinationKeyRef.current = destinationKey;
      lastAutoFocusedDestinationKeyRef.current = null;
    }
  }, [safeDestination, safePickupPosition]);

  useEffect(() => {
    if (!mapRootRef.current || mapRef.current) return;

    const [centerLat, centerLng] = effectiveCenter as [number, number];
    const map = L.map(mapRootRef.current, {
      zoomControl: false,
      attributionControl: false,
      maxBounds: CAPE_TOWN_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: 12,
      maxZoom: 18,
      dragging: isExpanded,
      touchZoom: isExpanded,
      doubleClickZoom: isExpanded,
      scrollWheelZoom: isExpanded,
      boxZoom: false,
      keyboard: false,
      tap: isExpanded,
    });

    // OpenStreetMap's standard tiles need no key. Their usage policy asks for a
    // visible credit, drawn below so it sits above the map's overlays.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      className: "jrides-map-tiles",
    }).addTo(map);

    if (isExpanded) {
      L.control.zoom({ position: "bottomright" }).addTo(map);
    }

    map.setView([centerLat, centerLng], safePickupPosition || safeUserPosition ? 14 : 13, { animate: false });

    const markUserControlled = () => {
      hasUserAdjustedViewRef.current = true;
    };

    map.on("dragstart", markUserControlled);
    map.on("zoomstart", markUserControlled);

    mapRef.current = map;

    return () => {
      map.off("dragstart", markUserControlled);
      map.off("zoomstart", markUserControlled);
      map.remove();
      mapRef.current = null;
    };
  }, [effectiveCenter, isExpanded, safeUserPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isExpanded) {
      map.dragging.enable();
      map.touchZoom.enable();
      map.doubleClickZoom.enable();
      map.scrollWheelZoom.enable();
      map.tap?.enable();
    } else {
      map.dragging.disable();
      map.touchZoom.disable();
      map.doubleClickZoom.disable();
      map.scrollWheelZoom.disable();
      map.tap?.disable();
    }

    const frame = requestAnimationFrame(() => {
      map.invalidateSize(false);
    });

    return () => cancelAnimationFrame(frame);
  }, [isExpanded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const destinationKey = safeDestination
      ? `${safeDestination.lat.toFixed(5)}:${safeDestination.lng.toFixed(5)}`
      : null;

    if (safeDestination && inspectableStates.has(rideState) && destinationBounds) {
      if (hasUserAdjustedViewRef.current) return;
      if (destinationKey === lastAutoFocusedDestinationKeyRef.current) return;

      map.flyToBounds(destinationBounds, {
        duration: 0.75,
        paddingTopLeft: [28, 90],
        paddingBottomRight: [28, 260],
        maxZoom: 15,
      });
      lastAutoFocusedDestinationKeyRef.current = destinationKey;
      return;
    }

    if (isExpanded && safePickupPosition && !safeDestination) {
      const pickupKey = `${safePickupPosition.lat.toFixed(5)}:${safePickupPosition.lng.toFixed(5)}`;

      if (focusPickupKey > lastForcedFocusPickupKeyRef.current) {
        map.setView([safePickupPosition.lat, safePickupPosition.lng], 15, { animate: false });
        map.panBy([0, -140], { animate: false });
        lastForcedFocusPickupKeyRef.current = focusPickupKey;
        lastAutoFocusedPickupKeyRef.current = pickupKey;
        hasUserAdjustedViewRef.current = false;
        return;
      }

      if (hasUserAdjustedViewRef.current) return;
      if (pickupKey === lastAutoFocusedPickupKeyRef.current) return;

      map.setView([safePickupPosition.lat, safePickupPosition.lng], 15, { animate: false });
      map.panBy([0, -140], { animate: false });
      lastAutoFocusedPickupKeyRef.current = pickupKey;
      return;
    }

    if (isExpanded) return;

    const [centerLat, centerLng] = effectiveCenter as [number, number];
    const nextCenter = { lat: centerLat, lng: centerLng };
    const lastCenter = lastIdleCenterRef.current;
    const movedDistanceKm = lastCenter ? getDistanceKm(lastCenter, nextCenter) : Number.POSITIVE_INFINITY;

    if (movedDistanceKm < 0.08) return;

    map.setView([centerLat, centerLng], safePickupPosition || safeUserPosition ? 14 : 13, {
      animate: false,
    });
    lastIdleCenterRef.current = nextCenter;
  }, [destinationBounds, effectiveCenter, focusPickupKey, rideState, safeDestination, safePickupPosition, safeUserPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isExpanded || !pinMode || !onPinLocation) return;

    const handleMapClick = (event: L.LeafletMouseEvent) => {
      const location = {
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      };

      if (!isServiceableCapeTownDestination(location)) return;

      hasUserAdjustedViewRef.current = false;
      onPinLocation(pinMode, location);
    };

    map.on("click", handleMapClick);

    return () => {
      map.off("click", handleMapClick);
    };
  }, [isExpanded, onPinLocation, pinMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const isSameAsPickup =
      safeUserPosition &&
      safePickupPosition &&
      getDistanceKm(safeUserPosition, safePickupPosition) < 0.05;

    if (!safeUserPosition || (rideState !== "idle" && isSameAsPickup)) {
      if (userMarkerRef.current) {
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
      return;
    }

    if (!userMarkerRef.current) {
      userMarkerRef.current = createMarker(map, safeUserPosition.lat, safeUserPosition.lng, {
        radius: 7,
        color: "#ffffff",
        fillColor: "#2563eb",
        weight: 2,
      });
      return;
    }

    userMarkerRef.current.setLatLng([safeUserPosition.lat, safeUserPosition.lng]);
  }, [rideState, safePickupPosition, safeUserPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!safePickupPosition) {
      if (pickupMarkerRef.current) {
        pickupMarkerRef.current.remove();
        pickupMarkerRef.current = null;
      }
      if (pickupHaloRef.current) {
        pickupHaloRef.current.remove();
        pickupHaloRef.current = null;
      }
      return;
    }

    if (!pickupHaloRef.current) {
      pickupHaloRef.current = createMarker(map, safePickupPosition.lat, safePickupPosition.lng, {
        radius: 14,
        color: "#f59e0b",
        fillColor: "#facc15",
        fillOpacity: 0.28,
        weight: 3,
      });
    } else {
      pickupHaloRef.current.setLatLng([safePickupPosition.lat, safePickupPosition.lng]);
    }

    if (!pickupMarkerRef.current) {
      pickupMarkerRef.current = L.marker([safePickupPosition.lat, safePickupPosition.lng], {
        icon: createPinIcon("pickup"),
        keyboard: false,
        zIndexOffset: 2000,
      }).addTo(map);
      return;
    }

    pickupMarkerRef.current.setLatLng([safePickupPosition.lat, safePickupPosition.lng]);
  }, [safePickupPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers = nearbyDriverMarkersRef.current;
    const activeDriverIds = new Set<string>();

    for (const driver of safeAvailableDrivers) {
      activeDriverIds.add(driver.driver_id);

      const existingMarker = markers.get(driver.driver_id);
      if (existingMarker) {
        existingMarker.setLatLng([driver.lat, driver.lng]);
        continue;
      }

      const marker = createMarker(map, driver.lat, driver.lng, {
        radius: 8,
        color: "#0f766e",
        fillColor: "#2dd4bf",
        fillOpacity: 0.95,
        weight: 3,
      });

      marker.bindTooltip("Available driver", {
        permanent: true,
        direction: "top",
        offset: [0, -12],
        className: "jrides-map-tooltip",
      });

      markers.set(driver.driver_id, marker);
    }

    for (const [driverId, marker] of markers.entries()) {
      if (activeDriverIds.has(driverId)) continue;
      marker.remove();
      markers.delete(driverId);
    }
  }, [safeAvailableDrivers]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!safeDriverPosition || !driverStates.has(rideState)) {
      if (driverMarkerRef.current) {
        driverMarkerRef.current.remove();
        driverMarkerRef.current = null;
      }
      return;
    }

    if (!driverMarkerRef.current) {
      driverMarkerRef.current = createMarker(map, safeDriverPosition.lat, safeDriverPosition.lng, {
        radius: 7,
        color: "#1d4ed8",
        fillColor: "#60a5fa",
        fillOpacity: 0.95,
      });
      return;
    }

    driverMarkerRef.current.setLatLng([safeDriverPosition.lat, safeDriverPosition.lng]);
  }, [rideState, safeDriverPosition]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeLineRef.current) {
      routeLineRef.current.remove();
      routeLineRef.current = null;
    }

    const [fallbackLat, fallbackLng] = effectiveCenter as [number, number];
    const routeOrigin = safePickupPosition ?? { lat: fallbackLat, lng: fallbackLng };
    const destination = safeDestination ?? clampToCapeTown({
      lat: routeOrigin.lat + 0.03,
      lng: routeOrigin.lng + 0.025,
    });

    if (destinationMarkerRef.current) {
      destinationMarkerRef.current.remove();
      destinationMarkerRef.current = null;
    }

    if (safeDestination) {
      destinationMarkerRef.current = L.marker([destination.lat, destination.lng], {
        icon: createPinIcon("destination"),
        keyboard: false,
        zIndexOffset: 1500,
      }).addTo(map);
    }

    if (!routeStates.has(rideState)) return;

    routeLineRef.current = L.polyline(
      [
        [routeOrigin.lat, routeOrigin.lng],
        [destination.lat, destination.lng],
      ],
      {
        color: "#111111",
        weight: 4,
        opacity: 0.85,
        dashArray: rideState === "searching" ? "10 10" : undefined,
      }
    ).addTo(map);
  }, [effectiveCenter, rideState, safeDestination, safePickupPosition]);

  return (
    <div
      className={`absolute inset-x-0 top-0 overflow-hidden ${
        isExpanded ? "bottom-0 z-0" : "bottom-[190px] z-0"
      }`}
    >
      <div ref={mapRootRef} className="h-full w-full" />
      {availableDriverCount > 0 && !driverStates.has(rideState) && (
        <div className="pointer-events-none absolute right-4 top-16 z-20">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-border/80 bg-card/95 px-3 py-2 shadow-lg backdrop-blur-sm">
            <div className="h-2.5 w-2.5 rounded-full bg-teal-400 shadow-[0_0_0_4px_rgba(45,212,191,0.18)]" />
            <p className="text-sm font-medium text-foreground">
              {availableDriverCount} driver{availableDriverCount === 1 ? "" : "s"} nearby
            </p>
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-background/35 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_38%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(0,0,0,0.02))]" />
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute right-1 top-0.5 z-20 rounded bg-card/80 px-1.5 py-0.5 text-[10px] leading-none text-muted-foreground"
      >
        © OpenStreetMap
      </a>
    </div>
  );
};

export default memo(MapView);
