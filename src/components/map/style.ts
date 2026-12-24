import type { StyleSpecification } from 'maplibre-gl'

const width = (a: number, b: number): ['interpolate', ['exponential', number], ['zoom'], number, number, number, number] => ['interpolate', ['exponential', 1.5], ['zoom'], 8, a, 16, b]
const road = (id: string, classes: string[], color: string, a: number, b: number, minzoom = 0) => ({
  id, type: 'line' as const, source: 'osm', 'source-layer': 'transportation', minzoom,
  filter: ['in', ['get', 'class'], ['literal', classes]] as never, layout: { 'line-cap': 'round' as const, 'line-join': 'round' as const },
  paint: { 'line-color': color, 'line-width': width(a, b) },
})
const label = (id: string, classes: string[], size: number, color: string, minzoom = 0) => ({
  id, type: 'symbol' as const, source: 'osm', 'source-layer': 'place', minzoom, filter: ['in', ['get', 'class'], ['literal', classes]] as never,
  layout: { 'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']] as never, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8 },
  paint: { 'text-color': color, 'text-halo-color': '#07111f', 'text-halo-width': 1.4 },
})

/** FleetTrack's own dark basemap, drawn from OpenFreeMap vector tiles (OpenStreetMap data). */
export const nightStyle: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#091524' } },
    { id: 'green', type: 'fill', source: 'osm', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': '#0b1b29' } },
    { id: 'urban', type: 'fill', source: 'osm', 'source-layer': 'landuse', filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial']]], paint: { 'fill-color': '#0d1c2f' } },
    { id: 'water', type: 'fill', source: 'osm', 'source-layer': 'water', paint: { 'fill-color': '#04101d' } },
    { id: 'river', type: 'line', source: 'osm', 'source-layer': 'waterway', paint: { 'line-color': '#04101d', 'line-width': 1.5 } },
    road('minor', ['minor', 'service', 'tertiary'], '#15273c', 0.3, 7, 11),
    road('mid', ['secondary', 'primary'], '#1d3450', 0.6, 11, 8),
    road('major', ['trunk', 'motorway'], '#2a4a6e', 1, 14),
    { id: 'building', type: 'fill', source: 'osm', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': '#122238' } },
    label('suburb', ['suburb', 'village'], 11, '#7f96af', 11),
    label('town', ['town'], 12, '#9db0c6', 8.5),
    label('city', ['city'], 15, '#dbe6f1'),
  ],
}
