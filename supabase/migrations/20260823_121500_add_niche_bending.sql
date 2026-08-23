-- Add niche_bending and selected_niche_bending columns to video_projects
-- Migration: 20260823_121500_add_niche_bending.sql

ALTER TABLE video_projects
ADD COLUMN niche_bending jsonb DEFAULT NULL;

ALTER TABLE video_projects
ADD COLUMN selected_niche_bending integer DEFAULT 0;

-- Shift existing project stages: Niche Bending is now at index 2
-- All stages from index 2 onwards need to shift by +1
UPDATE video_projects
SET current_stage = current_stage + 1
WHERE current_stage >= 2;