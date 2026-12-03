import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Leaflet's default pin image breaks with Vite, so we set it ourselves
const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

// Starting view of the map (near DSCE)
const START_CENTER = [12.9081, 77.5654];

// Listens for taps on the map
function ClickHandler({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Moves the map when the pin changes
function MoveMap({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView(position, Math.max(map.getZoom(), 17));
  }, [position, map]);
  return null;
}

// value: { lat, lng } or null. onChange(lat, lng) is called when the pin moves.
function LocationPicker({ value, onChange }) {
  const position = value ? [value.lat, value.lng] : null;

  function useMyLocation() {
    if (!navigator.geolocation) {
      alert('Your browser cannot find your location. Tap the map instead.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => onChange(pos.coords.latitude, pos.coords.longitude),
      () => alert('Could not get your location. Allow location access, or tap the map instead.')
    );
  }

  return (
    <div>
      <button type="button" className="btn-cancel" onClick={useMyLocation}>
        Use my current location
      </button>

      <div className="map-picker">
        <MapContainer center={START_CENTER} zoom={15} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickHandler onPick={onChange} />
          <MoveMap position={position} />
          {position && (
            <Marker
              position={position}
              icon={pinIcon}
              draggable
              eventHandlers={{
                dragend(e) {
                  const p = e.target.getLatLng();
                  onChange(p.lat, p.lng);
                },
              }}
            />
          )}
        </MapContainer>
      </div>

      <p className="form-hint">
        {position
          ? 'Pin placed. Drag the pin or tap the map to move it.'
          : 'Tap the map where your shop is, or press "Use my current location".'}
      </p>
    </div>
  );
}

export default LocationPicker;