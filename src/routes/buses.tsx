import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Bus, Clock, Info, MapPin, X } from "lucide-react";
import { Reveal } from "@/components/reveal";
import { SiteFooter } from "@/components/site-footer";
import { Clouds } from "@/components/auth-layout";
import { BusIllustration, RoadStrip, Scenery, PREMIUM_TRIM } from "@/components/buses/bus-illustration";
import { FLEET_ROUTES_KEY, type FleetRoutesConfig, type RouteConfig } from "@/lib/app-config";
import { supabase } from "@/integrations/supabase/client";
import pubLogo from "@/assets/pub-logo.png.asset.json";

export const Route = createFileRoute("/buses")({
  head: () => ({
    title: "Buses | PUB Bus Track",
    meta: [
      { name: "description", content: "View Pundra University bus routes, stops, assigned buses, and schedules." },
      { property: "og:title", content: "Buses | PUB Bus Track" },
      { property: "og:description", content: "View Pundra University bus routes, stops, assigned buses, and schedules." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BusesPage,
});

interface BusData {
  id: string;
  number: string;
  route: RouteConfig;
}

function formatTime(time: string | undefined) {
  if (!time) return "Not provided";
  const [hourText, minute] = time.split(":");
  const hour = Number(hourText);
  if (!Number.isInteger(hour) || !minute) return time;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minute} ${suffix}`;
}

function BusTile({ bus, onOpen }: { bus: BusData; onOpen: () => void }) {
  const premium = false;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="card-hover-premium group relative flex w-full flex-col items-center rounded-3xl bg-white/85 p-5 pt-7 text-left shadow-lg ring-1 ring-black/5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-primary sm:p-6 sm:pt-8"
    >
      <BusIllustration
        number={bus.number}
        route={bus.route.name}
        status="Scheduled"
        premium={premium}
        accentColor={bus.route.color}
      />
      <div className="mt-4 w-full text-center">
        <h3 className="font-display text-xl font-extrabold text-ink sm:text-2xl">{bus.number}</h3>
        <p className="mt-1 text-xs font-medium text-ink/50">{bus.route.name} Route</p>
        {bus.route.departureTime || bus.route.returnTime ? (
          <p className="mt-2 text-xs font-semibold text-ink/60">
            {formatTime(bus.route.departureTime)} <span aria-hidden>·</span> {formatTime(bus.route.returnTime)}
          </p>
        ) : null}
      </div>
    </button>
  );
}

function BusModal({ bus, onClose }: { bus: BusData; onClose: () => void }) {
  const accent = bus.route.color || PREMIUM_TRIM;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm animate-in fade-in sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[2rem] bg-white p-7 shadow-2xl animate-in slide-in-from-bottom-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close bus details"
          className="absolute right-5 top-5 rounded-full p-2 text-ink/40 transition-colors hover:bg-slate-100 hover:text-ink"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: `color-mix(in oklab, ${accent} 15%, transparent)`, color: accent }}>
            <Bus className="h-6 w-6" />
          </div>
          <div className="min-w-0 pr-8">
            <h2 className="font-display text-2xl font-extrabold text-ink">{bus.number}</h2>
            <p className="text-xs font-medium text-ink/60">{bus.route.name} Route</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-slate-50 p-4">
            <span className="block text-[10px] font-bold uppercase text-ink/40">Departure</span>
            <span className="text-sm font-bold text-ink">{formatTime(bus.route.departureTime)}</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <span className="block text-[10px] font-bold uppercase text-ink/40">Return</span>
            <span className="text-sm font-bold text-ink">{formatTime(bus.route.returnTime)}</span>
          </div>
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-xs leading-relaxed text-ink/60">Live location and arrival estimates are available when a driver starts sharing GPS.</p>
        </div>

        <div className="relative mt-6 space-y-4 pl-4 before:absolute before:left-[19px] before:top-2 before:h-[calc(100%-16px)] before:w-0.5 before:bg-slate-100">
          {bus.route.stops.map((stop, index) => (
            <div key={`${bus.route.id}-${index}`} className="relative flex items-center gap-4">
              <div className="z-10 h-2 w-2 rounded-full ring-4 ring-white" style={{ backgroundColor: index === bus.route.stops.length - 1 ? accent : "var(--color-sky-bottom)" }} />
              <span className="text-xs font-medium text-ink/70">{stop.name}</span>
            </div>
          ))}
          {bus.route.stops.length === 0 && <p className="text-sm text-ink/50">No stops have been added to this route.</p>}
        </div>

        <a
          href="/live-location"
          className="mt-7 block rounded-2xl py-3 text-center text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90"
          style={{ backgroundColor: accent }}
        >
          Track on Map
        </a>
      </div>
    </div>
  );
}

function BusesPage() {
  const [activeRoute, setActiveRoute] = useState("All");
  const [selected, setSelected] = useState<BusData | null>(null);
  const [routes, setRoutes] = useState<RouteConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const loadRoutes = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data, error } = await supabase
        .from("app_config")
        .select("value")
        .eq("key", FLEET_ROUTES_KEY)
        .maybeSingle();
      if (error) throw error;
      const config = data?.value as FleetRoutesConfig | null;
      const savedRoutes = Array.isArray(config?.routes) ? config.routes : [];
      setRoutes(savedRoutes.filter((route) => route.id && route.name?.trim()));
    } catch {
      setRoutes([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoutes();
  }, [loadRoutes]);

  const filteredRoutes = useMemo(
    () => activeRoute === "All" ? routes : routes.filter((route) => route.id === activeRoute),
    [activeRoute, routes],
  );
  const busesForRoute = (route: RouteConfig): BusData[] =>
    (route.busNumbers ?? []).map((number, index) => ({
      id: `${route.id}-${number}-${index}`,
      number,
      route,
    }));

  return (
    <main className="relative min-h-screen overflow-hidden bg-[linear-gradient(to_bottom,var(--color-sky-top),#F2F7FD_45%)]">
      <Clouds />
      <Scenery />
      <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <a href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-sm">
              <img src={pubLogo.url} alt="Logo" className="h-full w-full object-cover" />
            </span>
            <span className="font-display text-xl font-extrabold text-ink nav-item-nowrap">PUB Bus Track</span>
          </a>
          <nav className="hidden items-center gap-4 lg:flex">
            <a href="/" className="nav-link-clean text-ink/60">Home</a>
            <a href="/live-location" className="nav-link-clean text-ink/60">Live Location</a>
            <a href="/buses" className="nav-link-clean active">Buses</a>
          </nav>
        </div>
      </header>

      <section className="relative z-10 mx-auto max-w-7xl px-5 py-12">
        <Reveal>
          <div className="mb-12">
            <h1 className="font-display text-4xl font-extrabold text-ink sm:text-5xl">Bus Routes</h1>
            <p className="mt-4 max-w-2xl text-lg font-medium text-ink/60">
              Browse the saved routes, stops, assigned buses, and departure and return times.
            </p>
          </div>
        </Reveal>

        <div className="mb-12 overflow-x-auto pb-4 no-scrollbar">
          <div className="flex gap-2">
          {!loading && !loadError && routes.length > 0 && [{ id: "All", name: "All routes" }, ...routes.map(({ id, name }) => ({ id, name }))].map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => setActiveRoute(route.id)}
                className={`whitespace-nowrap rounded-2xl px-6 py-3 text-sm font-bold transition-all ${activeRoute === route.id ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-white text-ink/60 hover:bg-slate-50"}`}
              >
                {route.name}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm font-semibold text-ink/50">Loading saved routes…</div>
        ) : loadError ? (
          <div className="rounded-[2rem] bg-white px-6 py-12 text-center shadow-xl ring-1 ring-black/5">
            <h2 className="font-display text-xl font-bold text-ink">Saved routes couldn’t be loaded</h2>
            <p className="mt-2 text-sm text-ink/60">Please try again when the route data is available.</p>
            <button type="button" onClick={() => void loadRoutes()} className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground">
              Try again
            </button>
          </div>
        ) : filteredRoutes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[2rem] bg-white py-20 text-center shadow-xl ring-1 ring-black/5">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-slate-50 text-slate-300">
              <Info className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-ink">No routes saved</h2>
            <p className="mt-2 max-w-md px-5 text-ink/60">Routes added in the admin Routes &amp; Stops editor will appear here.</p>
          </div>
        ) : (
          <div className="space-y-16">
            {filteredRoutes.map((route) => {
              const buses = busesForRoute(route);
              return (
                <section key={route.id} className="space-y-6" aria-label={`${route.name} route`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-display text-2xl font-bold text-ink">{route.name} Route</h2>
                    <span className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-ink/50 shadow-sm ring-1 ring-black/5">
                      {buses.length} {buses.length === 1 ? "Bus" : "Buses"}
                    </span>
                    <div className="h-px min-w-8 flex-1 bg-slate-200" />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-2xl bg-white/80 p-4 shadow-sm ring-1 ring-black/5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                        <span className="text-xs font-bold uppercase text-ink/40">Departure</span>
                        <span className="text-xs font-bold uppercase text-ink/40">Return</span>
                        <span className="font-bold text-ink">{formatTime(route.departureTime)}</span>
                        <span className="font-bold text-ink">{formatTime(route.returnTime)}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-2xl bg-white/80 p-4 shadow-sm ring-1 ring-black/5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div>
                        <p className="text-xs font-bold uppercase text-ink/40">Stops, in order</p>
                        <p className="mt-1 text-sm font-medium leading-relaxed text-ink/70">
                          {route.stops.length ? route.stops.map((stop) => stop.name).join(" · ") : "No stops added"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {buses.length ? (
                    <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:gap-10">
                      {buses.map((bus, index) => (
                        <Reveal key={bus.id} delay={index * 80}>
                          <BusTile bus={bus} onOpen={() => setSelected(bus)} />
                        </Reveal>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-white/70 px-5 py-4 text-sm font-medium text-ink/55">
                      No buses are assigned to this route yet. Add bus numbers in the admin Routes &amp; Stops editor.
                    </p>
                  )}
                  <RoadStrip className="mt-2" />
                </section>
              );
            })}
          </div>
        )}
      </section>

      {selected && <BusModal bus={selected} onClose={() => setSelected(null)} />}
      <SiteFooter />
    </main>
  );
}