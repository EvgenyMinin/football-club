-- Keep this UUID in sync with AUTHOR_ID in src/shared/consts/author.ts.
ALTER POLICY groups_insert_self ON public.groups
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND created_by = '7d874a51-1a7a-4f37-9899-3e4ebd5df82a'::uuid
  );
