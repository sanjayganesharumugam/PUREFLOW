import React from "react";
import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

function MapClickPicker({ onPick }) {
  useMapEvents({
    click(event) {
      onPick({
        latitude: Number(event.latlng.lat.toFixed(6)),
        longitude: Number(event.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
}

function MapViewport({ location }) {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.setView([location.latitude, location.longitude], 16);
    }
  }, [location, map]);

  return null;
}

export default function ServiceLocationMap({
  location,
  onPick,
  label = "Optional map pin",
  help = "Tap the map to mark the service location. Keep the written address above.",
  mapLabel = "Choose service location",
}) {
  const selectedPosition = location
    ? [location.latitude, location.longitude]
    : null;

  return (
    <div className="service-map-section">
      <p className="service-map-label">{label}</p>
      <p className="service-map-help">{help}</p>
      <div className="service-map" role="application" aria-label={mapLabel}>
        <MapContainer
          center={[20.5937, 78.9629]}
          zoom={5}
          scrollWheelZoom={false}
          className="service-map-canvas"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickPicker onPick={onPick} />
          <MapViewport location={location} />
          {selectedPosition && (
            <CircleMarker
              center={selectedPosition}
              pathOptions={{
                color: "#15803d",
                fillColor: "#15803d",
                fillOpacity: 0.8,
              }}
              radius={9}
            />
          )}
        </MapContainer>
      </div>
      {location && (
        <p className="service-map-coordinates" role="status">
          Pin selected: {location.latitude}, {location.longitude}
          <button type="button" onClick={() => onPick(null)}>
            Clear pin
          </button>
        </p>
      )}
    </div>
  );
}
