ALTER TABLE public.calibration_measurements
  ADD COLUMN error_unit text,
  ADD COLUMN uncertainty_unit text,
  ADD COLUMN uncertainty_source text;

ALTER TYPE public.calibration_result ADD VALUE IF NOT EXISTS 'missing_uncertainty';