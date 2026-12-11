import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const defaultCenter = { lat: 20.5937, lng: 78.9629 };
const locationIcon = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;background:#f97316;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 1px 5px #555"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

let lastReverseGeocodeAt = 0;
let reverseGeocodeQueue = Promise.resolve();

function reverseGeocode(location, signal) {
  const request = reverseGeocodeQueue.catch(() => {}).then(async () => {
    const delay = Math.max(0, 1000 - (Date.now() - lastReverseGeocodeAt));
    if (delay) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    if (signal.aborted) {
      throw new DOMException("Address lookup cancelled", "AbortError");
    }

    lastReverseGeocodeAt = Date.now();
    const params = new URLSearchParams({
      format: "jsonv2",
      lat: String(location.lat),
      lon: String(location.lng),
    });
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params}`,
      { headers: { Accept: "application/json" }, signal },
    );
    if (!response.ok) {
      throw new Error("Address lookup is temporarily unavailable.");
    }

    const result = await response.json();
    if (!result.display_name) {
      throw new Error("No address was found for this map location.");
    }
    return result.display_name;
  });

  reverseGeocodeQueue = request.catch(() => {});
  return request;
}

function LocationMap({ location, onSelect }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.flyTo([location.lat, location.lng], Math.max(map.getZoom(), 16));
    }
  }, [location, map]);

  useMapEvents({
    click(event) {
      onSelect({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      });
    },
  });

  return location ? (
    <Marker
      position={[location.lat, location.lng]}
      icon={locationIcon}
      draggable
      eventHandlers={{
        dragend(event) {
          const position = event.target.getLatLng();
          onSelect({ lat: position.lat, lng: position.lng });
        },
      }}
    />
  ) : null;
}

export default function MapLocationPicker({ value, onChange, label }) {
  const onChangeRef = useRef(onChange);
  const lookupControllerRef = useRef(null);
  const [isLookingUpAddress, setIsLookingUpAddress] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const selectedLocation = value.location;

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(
    () => () => {
      lookupControllerRef.current?.abort();
    },
    [],
  );

  const handleMapSelect = async (location) => {
    lookupControllerRef.current?.abort();
    const controller = new AbortController();
    lookupControllerRef.current = controller;
    setIsLookingUpAddress(true);
    setErrorMessage("");
    onChangeRef.current({ address: "", location });

    try {
      const address = await reverseGeocode(location, controller.signal);
      if (!controller.signal.aborted) {
        onChangeRef.current({ address, location });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to look up this address.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLookingUpAddress(false);
      }
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Location access is not supported by this browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        handleMapSelect({
          lat: coords.latitude,
          lng: coords.longitude,
        }),
      () => setErrorMessage("Unable to get your current location."),
    );
  };

  const handleAddressChange = (event) => {
    onChange({
      address: event.target.value,
      location: selectedLocation,
    });
  };

  const center = selectedLocation || defaultCenter;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-gray-800">{label}</legend>
      <p className="text-xs text-gray-500">
        Click the map or drag the pin to choose the exact location.
      </p>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={selectedLocation ? 16 : 5}
        scrollWheelZoom={false}
        className="z-0 h-56 w-full rounded-xl border border-gray-200"
        aria-label={`${label} map`}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LocationMap location={selectedLocation} onSelect={handleMapSelect} />
      </MapContainer>
      <button
        type="button"
        onClick={useCurrentLocation}
        className="self-start rounded-lg border border-orange-200 px-3 py-2 text-xs font-semibold text-[#a84d08]"
      >
        Use my current location
      </button>
      <label className="flex flex-col gap-1 text-xs font-medium text-gray-700">
        Selected address
        <input
          type="text"
          value={value.address}
          onChange={handleAddressChange}
          maxLength={500}
          required
          placeholder="Choose a location on the map"
          className="h-11 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-orange-400"
        />
      </label>
      {isLookingUpAddress && (
        <p className="text-xs text-gray-500" role="status">
          Looking up the selected address...
        </p>
      )}
      {selectedLocation && (
        <p className="text-[11px] text-gray-500">
          Pin: {selectedLocation.lat.toFixed(5)}, {selectedLocation.lng.toFixed(5)}
        </p>
      )}
      {errorMessage && (
        <p className="text-xs text-red-600" role="alert">
          {errorMessage}
        </p>
      )}
    </fieldset>
  );
}
