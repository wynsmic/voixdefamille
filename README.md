# memories-ui

# Debug

# Config

## Supabase JWT and RLS through Auth0

Even without this section, supabase can push public updates to the client.
Now, If you want to go further, you can enforce RLS related to the auth0 jwt claims.

Here Auth0 will be the jwt provider.
Auth0Provider must be part of the audience authorized to communicate with Supabase. So configure Auth0Provider accordingly to the Auth0 API that will interract with Supabase (i.e.authorizationParams.audience)

Be also carefull to follow the process for configuring Supabase (not always up to date by the way but give main direction): https://supabase.com/docs/guides/auth/third-party/auth0. The main parts are:

- Add a new Third-Party Auth integration to your project#
- Use an Auth0 Action to assign the authenticated role
  The rest is alrready implemented in this code

So add where necessary rules like :
((auth.jwt() -> 'permissions'::text) ? 'read:rides'::text)

Then in Auth0, you must have an API

Tips:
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
