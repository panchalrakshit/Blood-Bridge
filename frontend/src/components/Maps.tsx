import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import type { Organization } from '../lib/types';

export const AHMEDABAD: [number, number] = [23.0225, 72.5714];
const pin = (color: string) => L.divIcon({
  className: '', iconSize: [30, 30], iconAnchor: [15, 28],
  html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.4)"></div>`,
});
const redPin = pin('#E63946'); const cyanPin = pin('#0891b2');

export function OrgMap({ orgs, height = 420 }: { orgs: Organization[]; height?: number }) {
  const placed = orgs.filter((o) => typeof o.lat === 'number' && typeof o.lng === 'number');
  const centre: [number, number] = placed.length ? [placed[0].lat!, placed[0].lng!] : AHMEDABAD;
  return (
    <div className="card overflow-hidden" style={{ height }}>
      <MapContainer center={centre} zoom={12} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {placed.map((o) => (
          <Marker key={o.id} position={[o.lat!, o.lng!]} icon={o.type === 'BLOOD_BANK' ? redPin : cyanPin}>
            <Popup><strong>{o.name}</strong><br />{o.type === 'BLOOD_BANK' ? 'Blood bank' : 'Hospital'}{o.city ? ` · ${o.city}` : ''}{o.address ? <><br />{o.address}</> : null}{o.verified ? <><br />✓ Verified</> : null}</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

function ClickCapture({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))) });
  return null;
}
export function LocationPicker({ lat, lng, onPick }: { lat?: number | null; lng?: number | null; onPick: (lat: number, lng: number) => void }) {
  return (
    <div>
      <div className="overflow-hidden rounded-xl ring-1 ring-slate-300 dark:ring-white/15" style={{ height: 240 }}>
        <MapContainer center={lat && lng ? [lat, lng] : AHMEDABAD} zoom={12} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
          <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <ClickCapture onPick={onPick} />
          {lat != null && lng != null && <Marker position={[lat, lng]} icon={redPin} />}
        </MapContainer>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{lat != null ? `Pinned at ${lat}, ${lng} — click the map to move it.` : 'Click the map to pin the hospital location (optional, helps nearby donors).'}</p>
    </div>
  );
}
