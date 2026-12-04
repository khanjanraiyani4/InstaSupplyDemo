CREATE TABLE "public"."user_addresses" (
  "id"             uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "user_id"        uuid                     NOT NULL,
  "address_label"  text                     DEFAULT 'Home'::text,
  "recipient_name" text                     NOT NULL,
  "phone"          text                     NOT NULL,
  "address_line"   text                     NOT NULL,
  "apartment"      text,
  "city"           text                     NOT NULL,
  "state"          text                     NOT NULL,
  "postal_code"    text                     NOT NULL,
  "country"        text                     DEFAULT 'India'::text,
  "latitude"       double precision,
  "longitude"      double precision,
  "is_default"     boolean                  DEFAULT false,
  "created_at"     timestamp with time zone DEFAULT now(),
  "updated_at"     timestamp with time zone DEFAULT now(),
  CONSTRAINT "user_addresses_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."user_addresses"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."user_addresses"
  ADD CONSTRAINT "user_addresses_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX idx_one_default_address_per_user ON public.user_addresses USING btree (user_id)
  WHERE (is_default = true);

CREATE INDEX idx_user_addresses_user_id ON public.user_addresses USING btree (user_id);

CREATE POLICY "Users can delete own addresses" ON "public"."user_addresses"
  FOR DELETE
  TO "authenticated"
  USING ((auth.uid() = user_id));

CREATE POLICY "Users can insert own addresses" ON "public"."user_addresses"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can update own addresses" ON "public"."user_addresses"
  FOR UPDATE
  TO "authenticated"
  USING ((auth.uid() = user_id))
  WITH CHECK ((auth.uid() = user_id));

CREATE POLICY "Users can view own addresses" ON "public"."user_addresses"
  FOR SELECT
  TO "authenticated"
  USING ((auth.uid() = user_id));

REVOKE ALL ON TABLE "public"."user_addresses" FROM "anon";

GRANT MAINTAIN, REFERENCES, TRIGGER ON TABLE "public"."user_addresses" TO "anon";

REVOKE ALL ON TABLE "public"."user_addresses" FROM "authenticated";

GRANT MAINTAIN, REFERENCES, TRIGGER ON TABLE "public"."user_addresses" TO "authenticated";

REVOKE ALL ON TABLE "public"."user_addresses" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."user_addresses" TO "postgres";

REVOKE ALL ON TABLE "public"."user_addresses" FROM "service_role";

GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE "public"."user_addresses" TO "service_role";

