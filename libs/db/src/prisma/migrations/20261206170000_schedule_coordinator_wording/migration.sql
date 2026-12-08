-- "Rota" is shorthand for a staff schedule. Existing organisations' system role gets the plain wording.
UPDATE "roles"
SET "name" = 'Schedule Coordinator', "description" = 'Creates schedules and allocates shifts.'
WHERE "key" = 'rota_coordinator' AND "is_system" = true AND "name" = 'Rota Coordinator';
