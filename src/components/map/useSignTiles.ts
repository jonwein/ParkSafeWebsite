// The signs in view: loads the sign tiles the map shows as it moves. Shared by /map and /car.

import type { Map as MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'preact';
import { useCallback, useMemo, useRef, useState } from 'preact/hooks';
import type { Sign } from '../../lib/restrictions/sign';
import { NYC_BOUNDS, tileKey, tilesFor, TileStore, type Bounds } from '../../lib/tiles';

/** Below this zoom there are too many tiles to load; the map asks to zoom in */
export const SIGN_MIN_ZOOM = 15;

/** What the map shows: signs, too far out to load them, or somewhere outside the city */
export type Area = 'signs' | 'zoomOut' | 'outside';

function boundsOverlapNyc(b: Bounds): boolean {
  return b.west <= NYC_BOUNDS.east && b.east >= NYC_BOUNDS.west && b.south <= NYC_BOUNDS.north && b.north >= NYC_BOUNDS.south;
}

export function useSignTiles(mapRef: RefObject<MapLibreMap | undefined>) {
  const store = useRef(new TileStore());
  const loadedTiles = useRef(new Map<string, Sign[]>());
  const [visibleTiles, setVisibleTiles] = useState<string[]>([]);
  const [tilesVersion, setTilesVersion] = useState(0);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [area, setArea] = useState<Area>('signs');

  /** Loads the tiles in view that aren't loaded yet. Run it once the map has loaded and moved. */
  const refresh = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const b = map.getBounds();
    const bounds = { west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth() };

    if (!boundsOverlapNyc(bounds)) {
      setArea('outside');
      setVisibleTiles([]);
      return;
    }
    if (map.getZoom() < SIGN_MIN_ZOOM) {
      setArea('zoomOut');
      setVisibleTiles([]);
      return;
    }
    setArea('signs');

    const tiles = tilesFor(bounds);
    setVisibleTiles(tiles.map(tileKey));
    const missing = tiles.filter((tile) => !loadedTiles.current.has(tileKey(tile)));
    if (!missing.length) return;

    setFailed(false);
    setPending((n) => n + missing.length);
    for (const tile of missing) {
      store.current
        .load(tile)
        .then(
          (signs) => {
            loadedTiles.current.set(tileKey(tile), signs);
            if (loadedTiles.current.size > 150) loadedTiles.current.delete(loadedTiles.current.keys().next().value!);
            setTilesVersion((v) => v + 1);
          },
          () => setFailed(true),
        )
        .finally(() => setPending((n) => n - 1));
    }
  }, [mapRef]);

  /** The loaded signs in the tiles in view, by sign ID */
  const visibleSigns = useMemo(() => {
    const byId = new Map<string, Sign>();
    for (const key of visibleTiles) {
      for (const sign of loadedTiles.current.get(key) ?? []) byId.set(sign.id, sign);
    }
    return byId;
  }, [visibleTiles, tilesVersion]);

  return { refresh, visibleSigns, pending, failed, area };
}
