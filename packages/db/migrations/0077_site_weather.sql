-- 0077 · the weather at a site: what outside sources answered, cyclone tracks, the coastline (T-M05-005).
--
-- `site_weather` keeps what NASA POWER, NOAA, Meteostat and USGS answered for a place — the pin
-- rounded to a tenth of a degree, the only point that leaves us — for a year. `storm_point` holds
-- IBTrACS's cyclone tracks since 1980, read by their one-degree cell; `coastline` holds
-- OpenStreetMap's coast cut into cells at two levels. Every place question is a cell look-up and a
-- little arithmetic in the api: no map database.
--
-- Global reference data, as `energy_plane_yield` (0076): a place on the map belongs to no company.
-- SELECT alone for app_user; the server's own fill and loads write them on the admin path.
--
-- Additive only: new tables no older reader knows.
CREATE TABLE "coastline" (
	"level" text NOT NULL,
	"cell" integer NOT NULL,
	"lines" jsonb NOT NULL,
	CONSTRAINT "coastline_pkey" PRIMARY KEY("level","cell"),
	CONSTRAINT "coastline_level_known" CHECK ("coastline"."level" in ('fine', 'coarse'))
);
--> statement-breakpoint
CREATE TABLE "site_weather" (
	"latitude" numeric(4, 1) NOT NULL,
	"longitude" numeric(4, 1) NOT NULL,
	"source" text NOT NULL,
	"fact" text NOT NULL,
	"value" jsonb,
	"asked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "site_weather_pkey" PRIMARY KEY("latitude","longitude","source","fact"),
	CONSTRAINT "site_weather_place_on_earth" CHECK ("site_weather"."latitude" between -90 and 90 and "site_weather"."longitude" between -180 and 180)
);
--> statement-breakpoint
CREATE TABLE "storm_point" (
	"storm_id" text NOT NULL,
	"name" text,
	"at" timestamp with time zone NOT NULL,
	"latitude" real NOT NULL,
	"longitude" real NOT NULL,
	"wind_kt" smallint,
	"agency" text,
	"basin" text NOT NULL,
	"cell" integer NOT NULL,
	CONSTRAINT "storm_point_pkey" PRIMARY KEY("storm_id","at"),
	CONSTRAINT "storm_point_on_earth" CHECK ("storm_point"."latitude" between -90 and 90 and "storm_point"."longitude" between -180 and 180)
);
--> statement-breakpoint
CREATE INDEX "storm_point_cell_idx" ON "storm_point" USING btree ("cell");--> statement-breakpoint
GRANT SELECT ON TABLE "site_weather" TO app_user;--> statement-breakpoint
GRANT SELECT ON TABLE "storm_point" TO app_user;--> statement-breakpoint
GRANT SELECT ON TABLE "coastline" TO app_user;
