import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';

// Fix Leaflet's default marker icon URLs under Vite bundling
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

interface EventLeafletMapProps {
  latitude: number | null;
  longitude: number | null;
  venueLabel?: string;
  addressLabel?: string | null;
  interactive?: boolean;
  onSelectCoordinates?: (lat: number, lng: number) => void;
  heightClassName?: string;
}

const DEFAULT_CENTER: [number, number] = [20.5937, 78.9629];

function RecenterMap({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: false });
  }, [map, center, zoom]);
  return null;
}

function MapClickHandler({
  onSelect,
}: {
  onSelect?: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onSelect?.(
        Number(e.latlng.lat.toFixed(6)),
        Number(e.latlng.lng.toFixed(6))
      );
    },
  });
  return null;
}

export default function EventLeafletMap({
  latitude,
  longitude,
  venueLabel,
  addressLabel,
  interactive = false,
  onSelectCoordinates,
  heightClassName = 'h-64',
}: EventLeafletMapProps) {
  const hasCoordinates = latitude !== null && longitude !== null;
  const center: [number, number] = useMemo(
    () => (hasCoordinates ? [latitude, longitude] : DEFAULT_CENTER),
    [hasCoordinates, latitude, longitude]
  );
  const zoom = hasCoordinates ? 15 : 5;
  const markerRef = useRef<L.Marker | null>(null);

  const markerEventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (!marker || !onSelectCoordinates) return;
        const pos = marker.getLatLng();
        onSelectCoordinates(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      },
    }),
    [onSelectCoordinates]
  );

  return (
    <div
      data-testid="event-leaflet-map"
      className={`overflow-hidden rounded-xl border border-[var(--border-subtle)] ${heightClassName}`}
    >
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={interactive}
        className="h-full w-full z-0"
      >
        <RecenterMap center={center} zoom={zoom} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {interactive && <MapClickHandler onSelect={onSelectCoordinates} />}
        {hasCoordinates && (
          <Marker
            position={[latitude, longitude]}
            draggable={interactive}
            ref={markerRef}
            eventHandlers={interactive ? markerEventHandlers : undefined}
          >
            {(venueLabel || addressLabel) && (
              <Popup>
                <div className="text-xs">
                  {venueLabel && <p className="font-bold">{venueLabel}</p>}
                  {addressLabel && <p>{addressLabel}</p>}
                </div>
              </Popup>
            )}
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}
