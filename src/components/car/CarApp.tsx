// share.parksafeapp.com/car: a parked car someone shared from the app, for anyone without
// ParkSafe 2.5 (an older version, no app, Android). The car comes from the link's fragment, so
// it never reaches our server. The map is /map's, zoomed in on the car.

import { GeolocateControl, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// See MapApp: Vite builds MapLibre's worker as its own chunk
import mapWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FeatureCollection, Point } from 'geojson';
import { appStoreLink } from '../../lib/app';
import { loadAspCalendar } from '../../lib/aspClient';
import type { AspCalendar } from '../../lib/restrictions/asp';
import { nycDateKey } from '../../lib/restrictions/nycTime';
import type { SignFilters } from '../../lib/restrictions/sign';
import {
  calendarFile,
  directionsUrl,
  formatMoveBy,
  formatTimeLeft,
  googleCalendarUrl,
  parseSharedCar,
  type SharedCar,
} from '../../lib/sharedCar';
import { addPoleLayers, lightOrDarkStyle, POLE_LAYERS, POLE_SOURCE, setSelectedPole } from '../map/layers';
import { PoleDetails } from '../map/PoleDetails';
import { buildPoles, polesToGeoJSON } from '../map/poles';
import { useSignTiles } from '../map/useSignTiles';

setWorkerUrl(mapWorkerUrl);

const CAR_ZOOM = 17;
const HOUR = 3_600_000;
const DAY = 86_400_000;
/** Every sign: the car page has no filters */
const NO_FILTERS: SignFilters = { types: new Set(), days: new Set(), slots: new Set(), slotMode: 'restricted' };

/** Apple devices get Apple Maps, the app's scheme and the update note */
const isApple = /Macintosh|iPhone|iPad|iPod/.test(navigator.userAgent);
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** The sheet covers the map's lower part on phones; side panel from 768px */
const wide = () => matchMedia('(min-width: 768px)').matches;

export default function CarApp() {
  const [car, setCar] = useState<SharedCar | undefined>(() => parseSharedCar(location.hash));

  // Pasting another car's link into the same tab changes only the fragment
  useEffect(() => {
    const onHash = () => setCar(parseSharedCar(location.hash));
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  return car ? <CarMap car={car} /> : <NotACar />;
}

function CarMap({ car }: { car: SharedCar }) {
  const container = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap>();
  const markerRef = useRef<Marker>();
  const geojson = useRef<FeatureCollection>(polesToGeoJSON([]));
  const selectedRef = useRef<string>();
  const { refresh, visibleSigns, pending, failed, area } = useSignTiles(mapRef);

  const [calendar, setCalendar] = useState<AspCalendar>(new Map());
  const [selectedId, setSelectedId] = useState<string>();
  const [now, setNow] = useState(() => Date.now());

  // The countdown and the pins' statuses change by the minute
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    };
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000) + 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    loadAspCalendar().then(setCalendar, () => undefined);
  }, []);

  /** Room the side panel or bottom sheet takes, so the car sits in the part of the map in view */
  const padding = () => ({
    top: wide() ? 0 : 72,
    bottom: wide() ? 0 : (sheet.current?.offsetHeight ?? 0),
    left: 0,
    right: 0,
  });
  const showCar = (animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    setSelectedId(undefined);
    const options = { center: [car.lng, car.lat] as [number, number], zoom: CAR_ZOOM, padding: padding() };
    if (animate) map.easeTo({ ...options, duration: 400 });
    else map.jumpTo(options);
  };

  // Map setup
  useEffect(() => {
    const darkQuery = matchMedia('(prefers-color-scheme: dark)');
    const map = new MapLibreMap({
      container: container.current!,
      style: lightOrDarkStyle(darkQuery.matches),
      center: [car.lng, car.lat],
      zoom: CAR_ZOOM,
      minZoom: 9,
      maxBounds: [
        [-74.8, 40.2],
        [-73.2, 41.2],
      ],
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    if (import.meta.env.DEV) Object.assign(window, { __parksafeMap: map });
    map.touchZoomRotate.disableRotation();
    // Top right: on phones the car's card covers the bottom of the map
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    // Only on request: the dot helps walking to the car, and the page never asks unprompted
    map.addControl(
      new GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }),
      'top-right',
    );

    map.on('style.load', () => {
      addPoleLayers(map, geojson.current, darkQuery.matches);
      setSelectedPole(map, selectedRef.current);
    });
    map.on('load', () => {
      showCar(false);
      refresh();
    });
    map.on('moveend', refresh);

    // As on /map: the nearest pin within 16px of the tap
    map.on('click', (event) => {
      const { x, y } = event.point;
      const hits = map.queryRenderedFeatures(
        [
          [x - 16, y - 16],
          [x + 16, y + 16],
        ],
        { layers: POLE_LAYERS },
      );
      const nearest = hits
        .map((feature) => {
          const p = map.project((feature.geometry as Point).coordinates as [number, number]);
          return { id: String(feature.properties.id), distance: (p.x - x) ** 2 + (p.y - y) ** 2 };
        })
        .sort((a, b) => a.distance - b.distance)[0];
      setSelectedId(nearest?.id);
    });
    for (const layer of POLE_LAYERS) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
    }

    const onScheme = () => map.setStyle(lightOrDarkStyle(darkQuery.matches));
    darkQuery.addEventListener('change', onScheme);
    return () => {
      darkQuery.removeEventListener('change', onScheme);
      map.remove();
    };
  }, [refresh]);

  // The car's pin, above the sign pins; moves when another car's link is pasted in
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markerRef.current?.remove();
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'car-pin';
    element.setAttribute('aria-label', 'The shared car');
    element.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M5 11l1.6-4.6A2 2 0 0 1 8.5 5h7a2 2 0 0 1 1.9 1.4L19 11a2 2 0 0 1 2 2v4a1 1 0 0 1-1 1h-1a2 2 0 0 1-4 0H9a2 2 0 0 1-4 0H4a1 1 0 0 1-1-1v-4a2 2 0 0 1 2-2zm2.2 0h9.6l-1.3-3.7a.5.5 0 0 0-.5-.3h-6a.5.5 0 0 0-.5.3zM7 15.5a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5zm10 0a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5z"/></svg>';
    element.addEventListener('click', (event) => {
      event.stopPropagation();
      showCar(true);
    });
    markerRef.current = new Marker({ element, anchor: 'bottom' }).setLngLat([car.lng, car.lat]).addTo(map);
    if (map.loaded()) showCar(true);
    return () => markerRef.current?.remove();
  }, [car.lat, car.lng]);

  const poles = useMemo(() => buildPoles(visibleSigns.values(), NO_FILTERS, now, calendar), [visibleSigns, now, calendar]);

  useEffect(() => {
    geojson.current = polesToGeoJSON(poles);
    (mapRef.current?.getSource(POLE_SOURCE) as GeoJSONSource | undefined)?.setData(geojson.current);
  }, [poles]);

  const selected = selectedId ? poles.find((pole) => pole.id === selectedId) : undefined;
  useEffect(() => {
    selectedRef.current = selected?.id;
    if (mapRef.current) setSelectedPole(mapRef.current, selected?.id);
  }, [selected?.id]);

  let message: preact.ComponentChild = null;
  if (area === 'zoomOut') {
    message = 'Zoom in to see parking signs';
  } else if (area === 'outside') {
    message = 'ParkSafe covers New York City only';
  } else if (failed) {
    message = (
      <>
        Couldn't load some signs.{' '}
        <button type="button" class="link-button" onClick={refresh}>
          Retry
        </button>
      </>
    );
  }

  return (
    <div class="map-app car-app">
      <div class="map-canvas" ref={container} />
      <aside class="map-side">
        <div class="map-toolbar">
          <a class="map-brand" href="https://parksafeapp.com/" aria-label="ParkSafe home">
            <img src="/favicon.svg" alt="" width="28" height="28" />
            <span>ParkSafe</span>
          </a>
          <span class="car-toolbar-title">Shared car</span>
        </div>
        <div class="map-sheet" data-open ref={sheet}>
          {selected ? (
            <PoleDetails pole={selected} aspToday={calendar.get(nycDateKey(now))} onClose={() => setSelectedId(undefined)} />
          ) : (
            <CarCard car={car} now={now} onShowCar={() => showCar(true)} />
          )}
        </div>
      </aside>
      {message ? (
        <div class="map-message" role="status">
          {message}
        </div>
      ) : pending > 0 ? (
        <div class="map-message map-message-quiet" role="status">
          Loading signs…
        </div>
      ) : null}
    </div>
  );
}

function CarCard({ car, now, onShowCar }: { car: SharedCar; now: number; onShowCar: () => void }) {
  const { moveBy } = car;
  const left = moveBy === undefined ? undefined : moveBy - now;
  // The app's shared-car colors: red within an hour, orange within a day, green past that,
  // gray once passed or with no time
  const tone = left === undefined || left < 0 ? 'gray' : left < HOUR ? 'red' : left < DAY ? 'orange' : 'green';

  let headline: string;
  let detail: string | undefined;
  if (moveBy === undefined) {
    headline = 'No move-by time';
    detail = car.what ?? 'ParkSafe found no restriction for this spot. Check the posted signs.';
  } else if (left! < 0) {
    headline = 'This move-by time has passed';
    detail = `It was ${formatMoveBy(moveBy, now)}. Ask for a new link.`;
  } else {
    headline = `Move by ${formatMoveBy(moveBy, now)}`;
    detail = formatTimeLeft(moveBy, now);
  }

  const addToCalendar = () => {
    if (moveBy === undefined) return;
    const ics = calendarFile({ ...car, moveBy }, location.href, Date.now(), crypto.randomUUID());
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    if (isIOS) {
      // Safari shows the event with Add to Calendar; a download would put it in Files
      location.assign(url);
    } else {
      const link = document.createElement('a');
      link.href = url;
      link.download = 'move-the-car.ics';
      link.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return (
    <section class={`car-card car-${tone}`} aria-labelledby="car-title">
      <p class="car-eyebrow">A parked car, shared from ParkSafe</p>
      <h1 id="car-title">{headline}</h1>
      {detail ? <p class="car-detail">{detail}</p> : null}
      {moveBy !== undefined && car.what ? <p class="car-rule">{car.what}</p> : null}
      {car.address ? <p class="car-address">{car.address}</p> : null}

      <div class="car-actions">
        {moveBy !== undefined && left! >= 0 ? (
          <>
            <button type="button" class="car-button primary" onClick={addToCalendar}>
              Add to Calendar
            </button>
            <a class="car-button" href={googleCalendarUrl({ ...car, moveBy }, location.href)} target="_blank" rel="noopener">
              Add to Google Calendar
            </a>
          </>
        ) : null}
        <a class="car-button" href={directionsUrl(car, isApple)} target="_blank" rel="noopener">
          Walking directions
        </a>
        <button type="button" class="car-button" onClick={onShowCar}>
          Show the car on the map
        </button>
      </div>

      <div class="car-get-app">
        <p>Get your own reminder before you have to move, with the free ParkSafe app.</p>
        <a class="app-store-badge" href={appStoreLink('/car')}>
          <picture>
            <source srcset="/badges/app-store-white.svg" media="(prefers-color-scheme: dark)" />
            <img src="/badges/app-store-black.svg" alt="Download ParkSafe on the App Store" width="168" height="56" />
          </picture>
        </a>
        {isIOS ? (
          <p class="car-update">
            Have ParkSafe?{' '}
            <a href={`parksafe://car${location.hash}`}>Open this car in the app</a>. It needs ParkSafe 2.5 or later:
            update it in the App Store if it doesn't open.
          </p>
        ) : null}
      </div>

      <p class="fine-print">
        The link holds the car's spot and move-by time as they were when it was shared. It doesn't update if the car
        moves. Always read the posted signs.
      </p>
    </section>
  );
}

function NotACar() {
  return (
    <main class="car-missing">
      <img src="/icon-512.png" alt="" width="72" height="72" />
      <h1>This link isn't a ParkSafe car</h1>
      <p>
        Part of it may have been cut off when it was copied. Ask for the link again, or open the whole link from the
        message it came in.
      </p>
      <p>
        <a href="https://parksafeapp.com/map/">See NYC parking signs on the map</a>
      </p>
    </main>
  );
}
