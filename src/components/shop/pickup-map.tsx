"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";

export interface MapPoint {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface Props {
  points: MapPoint[];
  selectedId?: string;
  onSelect: (id: string) => void;
}

const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';

function icon(selected: boolean) {
  return L.divIcon({
    className: "",
    html: `<span style="display:block;width:${selected ? 22 : 16}px;height:${selected ? 22 : 16}px;border-radius:9999px;background:${selected ? "#a16207" : "#0c0a09"};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`,
    iconSize: selected ? [22, 22] : [16, 16],
    iconAnchor: selected ? [11, 11] : [8, 8],
  });
}

/**
 * Map of the pickup points returned by the carrier. Coordinates come only
 * from the carrier's API; points without coordinates are listed but not drawn.
 */
export default function PickupMap({ points, selectedId, onSelect }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  useEffect(() => {
    if (!container.current) return;
    const m = L.map(container.current, { scrollWheelZoom: false });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  const key = points.map((p) => p.id).join(",");
  useEffect(() => {
    const m = map.current;
    if (!m || points.length === 0) return;
    const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude] as [number, number]));
    m.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    for (const p of points) {
      const selected = p.id === selectedId;
      L.marker([p.latitude, p.longitude], { icon: icon(selected), title: p.name, zIndexOffset: selected ? 1000 : 0 })
        .on("click", () => onSelectRef.current(p.id))
        .bindTooltip(p.name)
        .addTo(group);
    }
  }, [points, selectedId]);

  return <div ref={container} className="relative z-0 isolate h-72 w-full border border-line" role="application" aria-label="Kart over hentesteder" />;
}
