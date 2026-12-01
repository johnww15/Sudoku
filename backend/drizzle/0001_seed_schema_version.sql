INSERT INTO "app_meta" ("key", "value") VALUES ('schema_version', '1') ON CONFLICT ("key") DO NOTHING;
