BEGIN;

UPDATE groups
SET group_name = 'Cajero',
    updated_at = NOW()
WHERE group_name = 'Caja'
  AND NOT EXISTS (
    SELECT 1 FROM groups WHERE group_name = 'Cajero'
  );

COMMIT;

SELECT group_id, group_name, is_active
FROM groups
ORDER BY group_id;