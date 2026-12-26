CREATE TABLE "user_achievements" (
	"user_id" uuid NOT NULL,
	"achievement_code" text NOT NULL,
	"unlocked_at" timestamp with time zone NOT NULL,
	"game_id" text,
	CONSTRAINT "user_achievements_user_id_achievement_code_pk" PRIMARY KEY("user_id","achievement_code")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "themes_tried" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "time_zone" text;--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;