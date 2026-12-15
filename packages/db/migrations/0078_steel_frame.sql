-- 0078 · a company's own steel frames, and a price for a kg of steel (T-M05-005).
--
-- `steel_frame`: a frame of the steel a company keeps once, for any of its designs to take; a design
-- copies it whole, so nothing here moves a design that took it. `version` counts its changes, so a
-- change made on an older one is refused. Who signed it, their number, the day and the member who
-- typed them are all there or none. Tenant-scoped, all four: SELECT, INSERT and UPDATE for
-- `app_user`. No DELETE: an archived frame stays, `archived_at` set.
--
-- `price_book_rate_basis` grows `per_kg_steel`, the basis the steel's price is found by. Every
-- reader of this release knows it; no publish takes it until the next, so no page in use meets it.
-- Additive: a new table, and an enum value no row holds yet.
ALTER TYPE "public"."price_book_rate_basis" ADD VALUE 'per_kg_steel';--> statement-breakpoint
CREATE TABLE "steel_frame" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"name" text NOT NULL,
	"frame" jsonb NOT NULL,
	"signed_by" text,
	"signed_number" text,
	"signed_on" date,
	"signed_by_user" uuid,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"created_by" uuid NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"updated_by" uuid NOT NULL,
	"creation_key" uuid,
	"creation_fingerprint" text,
	CONSTRAINT "steel_frame_version_counts" CHECK ("steel_frame"."version" >= 1),
	CONSTRAINT "steel_frame_name_given" CHECK (char_length("steel_frame"."name") between 1 and 60),
	CONSTRAINT "steel_frame_frame_is_object" CHECK (jsonb_typeof("steel_frame"."frame") = 'object'),
	CONSTRAINT "steel_frame_signed_whole" CHECK (("steel_frame"."signed_by" is null) = ("steel_frame"."signed_number" is null) and ("steel_frame"."signed_by" is null) = ("steel_frame"."signed_on" is null) and ("steel_frame"."signed_by" is null) = ("steel_frame"."signed_by_user" is null))
);
--> statement-breakpoint
ALTER TABLE "steel_frame" ADD CONSTRAINT "steel_frame_tenant_id_tenant_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steel_frame" ADD CONSTRAINT "steel_frame_signed_by_user_user_account_id_fk" FOREIGN KEY ("signed_by_user") REFERENCES "public"."user_account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steel_frame" ADD CONSTRAINT "steel_frame_created_by_user_account_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user_account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "steel_frame" ADD CONSTRAINT "steel_frame_updated_by_user_account_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user_account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "steel_frame_tenant_name_idx" ON "steel_frame" USING btree ("tenant_id","name","id");--> statement-breakpoint
CREATE UNIQUE INDEX "steel_frame_tenant_creation_key" ON "steel_frame" USING btree ("tenant_id","creation_key") WHERE "steel_frame"."creation_key" is not null;--> statement-breakpoint
ALTER TABLE "steel_frame" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "steel_frame" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "steel_frame_tenant" ON "steel_frame" FOR ALL TO app_user
  USING ("tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = nullif(current_setting('app.tenant_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "steel_frame" TO app_user;
