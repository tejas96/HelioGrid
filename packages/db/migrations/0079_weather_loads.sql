-- 0079 · the day each weather table was loaded, and a signer that is never blank (T-M05-005).
--
-- `weather_table_load`: when `storm_point` and `coastline` were last loaded, written in the load's
-- own transaction, so a fact read from one says "as of" its day. Global reference data, as the
-- tables it dates: SELECT alone for app_user; the server's own loads write it on the admin path. A
-- table already loaded before this migration counts as loaded on the day it runs.
--
-- `steel_frame_signed_not_blank`: who signed a frame and their number hold at least one letter or
-- digit; a blank one would lock the frame, signed by no one. No row holds a blank one: the table is
-- new in this same release.
--
-- Additive: a new table, and a check every stored row meets.
CREATE TABLE "weather_table_load" (
	"table_name" text PRIMARY KEY NOT NULL,
	"loaded_at" timestamp with time zone NOT NULL,
	CONSTRAINT "weather_table_load_known" CHECK ("weather_table_load"."table_name" in ('storm_point', 'coastline'))
);
--> statement-breakpoint
INSERT INTO "weather_table_load" ("table_name", "loaded_at")
  SELECT 'storm_point', now() WHERE EXISTS (SELECT 1 FROM "storm_point")
  UNION ALL
  SELECT 'coastline', now() WHERE EXISTS (SELECT 1 FROM "coastline");--> statement-breakpoint
GRANT SELECT ON TABLE "weather_table_load" TO app_user;--> statement-breakpoint
ALTER TABLE "steel_frame" ADD CONSTRAINT "steel_frame_signed_not_blank" CHECK ("steel_frame"."signed_by" ~ '[^[:space:]]' and "steel_frame"."signed_number" ~ '[^[:space:]]');
