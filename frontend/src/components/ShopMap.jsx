import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

const pinIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [0, -36],
});

// Starting view (near DSCE) when there are no shops
const START_CENTER = [12.9081, 77.5654];

// Zooms the map so every shop pin is visible
function FitToShops({ shops }) {
  const map = useMap();
  useEffect(() => {
    if (shops.length === 0) return;
    const points = shops.map((s) => [s.location.coordinates[1], s.location.coordinates[0]]);
    map.fitBounds(points, { padding: [40, 40], maxZoom: 17 });
  }, [shops, map]);
  return null;
}

function directionsUrl(shop) {
  const lng = shop.location.coordinates[0];
  const lat = shop.location.coordinates[1];
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

function ShopMap({ shops, onSelect }) {
  return (
    <div className="shop-map">
      <MapContainer center={START_CENTER} zoom={15} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToShops shops={shops} />
        {shops.map((shop) => (
          <Marker
            key={shop._id}
            // GeoJSON is [longitude, latitude]; Leaflet wants [latitude, longitude]
            position={[shop.location.coordinates[1], shop.location.coordinates[0]]}
            icon={pinIcon}
            eventHandlers={{ click: () => onSelect(shop) }}
          >
            <Popup>
              <strong>{shop.name}</strong>
              <br />
              {shop.category?.name}
              <br />
              <a href={directionsUrl(shop)} target="_blank" rel="noopener noreferrer">
                Get directions
              </a>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default ShopMap;