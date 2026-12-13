-- 0076 · what a tilt and a direction make at a point (T-M05-004).
--
-- `energy_plane_yield` keeps what the energy source of record answered for one plane at one point:
-- the kWh a year of 1 kWp at that tilt and direction, at zero loss and with no far hills. The studio
-- asks 34 planes for a place once — the best one, a level one, and four tilts in eight directions —
-- and reads every design's panels there against them.
--
-- Global reference data, as `energy_estimate` (0065): a point on the map belongs to no company.
-- SELECT alone for app_user; the server's own fill writes it on the admin path.
--
-- Additive only: a new table no older reader knows.
CREATE TABLE "energy_plane_yield" (
	"latitude" numeric(5, 2) NOT NULL,
	"longitude" numeric(6, 2) NOT NULL,
	"database" "energy_database" NOT NULL,
	"best" boolean NOT NULL,
	"tilt_deg" smallint NOT NULL,
	"facing_deg" smallint NOT NULL,
	"kwh_per_kwp" numeric(7, 2) NOT NULL,
	"asked_at" timestamp with time zone NOT NULL,
	CONSTRAINT "energy_plane_yield_pkey" PRIMARY KEY("latitude","longitude","database","best","tilt_deg","facing_deg"),
	CONSTRAINT "energy_plane_yield_point_on_earth" CHECK ("energy_plane_yield"."latitude" between -90 and 90 and "energy_plane_yield"."longitude" between -180 and 180),
	CONSTRAINT "energy_plane_yield_plane_in_range" CHECK ("energy_plane_yield"."tilt_deg" between 0 and 90 and "energy_plane_yield"."facing_deg" between 0 and 359),
	CONSTRAINT "energy_plane_yield_not_negative" CHECK ("energy_plane_yield"."kwh_per_kwp" >= 0)
);--> statement-breakpoint
GRANT SELECT ON TABLE "energy_plane_yield" TO app_user;
