-- Abdomen is the girth at the navel, waist the narrowest point: separate columns keep the waist history clean.
ALTER TABLE athlete_measurement
    ADD COLUMN abdomen NUMERIC,
    ADD COLUMN calf    NUMERIC;
