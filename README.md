# memories-ui

# Debug

# Config

## Supabase JWT and RLS through Auth0

Even without this section, supabase can push public updates to the client.
Now, If you want to go further, you can enforce RLS related to the auth0 jwt claims.

### Config

Here Auth0 will be the jwt provider.
Auth0Provider must be part of the audience authorized to communicate with Supabase. So configure Auth0Provider accordingly to the Auth0 API that will interract with Supabase (i.e.authorizationParams.audience)

Be also carefull to follow the process for configuring Supabase (not always up to date by the way but give main direction): https://supabase.com/docs/guides/auth/third-party/auth0. The main parts are:

- Add a new Third-Party Auth integration to your project#
- Use an Auth0 Action to assign the authenticated role
  The rest is alrready implemented in this code

### Extra adaptation before usage

Here you want to play with the data embeded by Auth0 in its jwt, and in particular the field nammed 'sub'.
Usually supabase uses its sql function auth.uid() to retrieve the 'sub' value.
Unfortunately, Auth0 is the provider and its the 'sub' value is like 'google-oauth2|106738243241394544126', so not a uuid format expected by supabase. So uid() will crash.

We need to adapt a few things and it will be ok.

#### Supabase custom function

```sql
create or replace function auth.external_uid()
returns text
language sql stable
as $$
select
  coalesce(
    current_setting('request.jwt.claim.sub', true),
    (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')
  )
$$;
```

Note that with some Auth0 actions you could enrich the jwt and add other fileds than just 'sub', but let stick to default behaviour.

#### Usage in RLS

Now auth.external_uid() will be able to handle values like 'google-oauth2|106738243241394544126'. It make the following rls

```sql
 EXISTS (
     SELECT 1
      FROM "ProjectMember"
      JOIN "User" ON "User".id = "ProjectMember"."userId"
      JOIN "AuthProvider" ON "AuthProvider"."userId" = "User".id
      WHERE "ProjectMember"."projectId" = "Project".id
        AND "AuthProvider"."providerUserId" = auth.external_uid()
    )
```

Or more optimized if few matching project ids:

```sql
 id in  (
      SELECT "ProjectMember"."projectId"
      FROM "ProjectMember"
      WHERE "ProjectMember"."userId" = auth.external_uid()
    )
```

#### Grants

You may have to grant some access:

In Supabase SQL Editor, run:
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

And to auto-apply it to new tables:
ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT SELECT ON TABLES TO authenticated;

## Tips:

You can check what supabase receives.

1 Log jwt in a table:
CREATE OR REPLACE FUNCTION public.debug_jwt()
RETURNS jsonb
LANGUAGE sql
STABLE
AS $$
SELECT current_setting('request.jwt.claims', true)::jsonb;

$$
;


GRANT EXECUTE ON FUNCTION public.debug_jwt() TO anon;

curl -H "Authorization: Bearer <your-jwt>" \
     -H "apikey: <your-service-role-key>" \
     https://<your-project>.supabase.co/rest/v1/rpc/debug_jwt
$$
