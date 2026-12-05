-- A date, not an age: the age then stays right as years pass, so the coach enters it once.
ALTER TABLE athlete
    ADD COLUMN birth_date DATE;
