CREATE TYPE "public"."game_status" AS ENUM('completed', 'abandoned', 'failed');--> statement-breakpoint
CREATE TABLE "games" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"client_game_id" text NOT NULL,
	"puzzle_id" uuid NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"number" integer NOT NULL,
	"status" "game_status" NOT NULL,
	"elapsed_ms" integer NOT NULL,
	"mistakes" integer NOT NULL,
	"hints_used" smallint NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "games_user_client_unique" UNIQUE("user_id","client_game_id")
);
--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "games" ADD CONSTRAINT "games_puzzle_id_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "games_user_ended_idx" ON "games" USING btree ("user_id","ended_at");