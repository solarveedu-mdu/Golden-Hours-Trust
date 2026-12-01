-- Golden Heart Trust - About page people: Founder & Chairman and Managing Trustee
-- Also removes the Board / Trainer / District Coordinator entries added earlier.
-- Safe to run more than once: people whose name already exists are skipped.
-- Photos are uploaded afterwards in Admin -> Team.

-- Remove the sample placeholder cards created by the seed
DELETE FROM `TeamMember` WHERE `isPlaceholder` = 1;
DELETE FROM `TeamMember` WHERE `section` IN ('BOARD', 'TRAINER', 'COORDINATOR');

INSERT INTO `TeamMember` (`organizationId`, `section`, `name`, `role`, `bio`, `isFounder`, `isPlaceholder`, `isPublished`, `sortOrder`, `updatedAt`)
SELECT o.id, t.section, t.name, t.role, t.bio, t.isFounder, 0, 1, t.sortOrder, NOW(3)
FROM (SELECT id FROM `Organization` ORDER BY id LIMIT 1) o
JOIN (
            SELECT 'LEADERSHIP' AS section, 'Dr T K Saravanan' AS name, 'Founder & Chairman' AS role,
                   'A Revolutionary person made a mark essaying roles of a Life saver, Trainer, Writer, Blogger, Professional Speaker, who has worked earnestly for several social organizations.\nBorn in the soil of Western Ghats, Native Coimbatorian. Coming from a very modest family background he rose to be the epitome of excellence with out of the box thinking, leaving his footprints on sands of time and becoming an inspiration to thousands.' AS bio,
                   1 AS isFounder, 1 AS sortOrder
  UNION ALL SELECT 'LEADERSHIP', 'L. Moulidharan', 'Managing Trustee',
                   'Self Driven Young Safety officer from Coimbatore who is constantly involved in Emergency Rescue operations not just limited to company boundaries but beyond into the society, a philanthropist who inspires every being to be the First responder that saves lives.',
                   0, 2
) t
WHERE NOT EXISTS (SELECT 1 FROM `TeamMember` m WHERE m.name = t.name);
