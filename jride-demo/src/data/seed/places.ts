import type { Place } from "@/data/types";

/**
 * Seeded Cape Town places. These replace Google Places search, so the demo
 * needs no API key. Coordinates are approximate.
 */
export const PLACES: Place[] = [
  { id: "ct-airport", name: "Cape Town International Airport", address: "Cape Town International Airport, Matroosfontein", lat: -33.9696, lng: 18.5972 },
  { id: "va-waterfront", name: "V&A Waterfront", address: "V&A Waterfront, Cape Town", lat: -33.9036, lng: 18.4207 },
  { id: "ct-station", name: "Cape Town Station", address: "Cape Town Station, Adderley Street, Cape Town", lat: -33.9221, lng: 18.4251 },
  { id: "long-street", name: "Long Street", address: "Long Street, Cape Town City Centre", lat: -33.925, lng: 18.418 },
  { id: "bo-kaap", name: "Bo-Kaap", address: "Bo-Kaap, Cape Town", lat: -33.92, lng: 18.415 },
  { id: "cableway", name: "Table Mountain Aerial Cableway", address: "Table Mountain Aerial Cableway, Tafelberg Road", lat: -33.9483, lng: 18.4031 },
  { id: "kirstenbosch", name: "Kirstenbosch National Botanical Garden", address: "Kirstenbosch National Botanical Garden, Newlands", lat: -33.9881, lng: 18.4325 },
  { id: "camps-bay", name: "Camps Bay Beach", address: "Camps Bay Beach, Victoria Road, Camps Bay", lat: -33.9507, lng: 18.3776 },
  { id: "clifton", name: "Clifton 4th Beach", address: "Clifton 4th Beach, Clifton", lat: -33.9395, lng: 18.377 },
  { id: "sea-point", name: "Sea Point Promenade", address: "Sea Point Promenade, Sea Point", lat: -33.9145, lng: 18.387 },
  { id: "dhl-stadium", name: "DHL Stadium", address: "DHL Stadium, Green Point", lat: -33.9035, lng: 18.4112 },
  { id: "uct", name: "University of Cape Town", address: "University of Cape Town, Rondebosch", lat: -33.9577, lng: 18.4612 },
  { id: "groote-schuur", name: "Groote Schuur Hospital", address: "Groote Schuur Hospital, Observatory", lat: -33.941, lng: 18.463 },
  { id: "cavendish", name: "Cavendish Square", address: "Cavendish Square, Claremont", lat: -33.9805, lng: 18.465 },
  { id: "constantia", name: "Constantia Village", address: "Constantia Village, Constantia", lat: -34.0217, lng: 18.4448 },
  { id: "canal-walk", name: "Canal Walk", address: "Canal Walk, Century City", lat: -33.8935, lng: 18.512 },
  { id: "tyger-valley", name: "Tyger Valley Centre", address: "Tyger Valley Centre, Bellville", lat: -33.874, lng: 18.634 },
  { id: "bloubergstrand", name: "Bloubergstrand", address: "Bloubergstrand Beach, Blouberg", lat: -33.807, lng: 18.463 },
  { id: "muizenberg", name: "Muizenberg Beach", address: "Muizenberg Beach, Muizenberg", lat: -34.1083, lng: 18.471 },
  { id: "kalk-bay", name: "Kalk Bay Harbour", address: "Kalk Bay Harbour, Kalk Bay", lat: -34.128, lng: 18.449 },
  { id: "boulders", name: "Boulders Beach", address: "Boulders Beach, Simon's Town", lat: -34.1975, lng: 18.451 },
  { id: "stellenbosch", name: "Stellenbosch", address: "Church Street, Stellenbosch", lat: -33.9346, lng: 18.8602 },
];
