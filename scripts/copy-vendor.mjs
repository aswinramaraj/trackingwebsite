// Self-hosts the MapLibre worker and Draco decoder so nothing loads from a third-party CDN.
import { cpSync, mkdirSync } from 'node:fs'
mkdirSync('public/maplibre', { recursive: true })
cpSync('node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', 'public/maplibre/worker.mjs')
cpSync('node_modules/three/examples/jsm/libs/draco/gltf', 'public/draco', { recursive: true })
