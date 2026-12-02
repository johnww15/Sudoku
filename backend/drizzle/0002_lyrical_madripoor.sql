CREATE TYPE "public"."difficulty" AS ENUM('easy', 'medium', 'hard', 'insane');--> statement-breakpoint
CREATE TABLE "puzzles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"number" integer NOT NULL,
	"givens" char(81) NOT NULL,
	"solution" char(81) NOT NULL,
	"technique_score" integer NOT NULL,
	"hardest_technique" text NOT NULL,
	"generator_version" integer NOT NULL,
	"canonical_hash" char(81) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "puzzles_canonical_hash_unique" UNIQUE("canonical_hash"),
	CONSTRAINT "puzzles_difficulty_number_unique" UNIQUE("difficulty","number")
);
--> statement-breakpoint
CREATE INDEX "puzzles_difficulty_idx" ON "puzzles" USING btree ("difficulty");