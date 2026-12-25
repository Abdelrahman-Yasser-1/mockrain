import type { Json } from './shared/json.ts';
import type { Backend, Endpoint } from './schema.ts';

type JsonObject = { [key: string]: Json };

/** What a built-in endpoint expects in its JSON request body: the schema, whether it is needed, and an example that works. */
export interface BuiltinRequest {
  /** JSON Schema of the body: the field names and types, and which are required. */
  body: JsonObject;
  bodyRequired: boolean;
  /** A body to send as it is: the first seed user's login for `auth` login. */
  example: Json;
}

const str: JsonObject = { type: 'string' };
/** The profile fields that every route for a user takes. */
const profile: JsonObject = { email: str, firstName: str, lastName: str, gender: str, image: str };
/** The smallest PNG there is: one pixel. */
const PIXEL = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const obj = (properties: JsonObject, required: string[]): JsonObject => ({ type: 'object', properties, required });

const REFRESH_TOKEN = 'the refreshToken from the login response';

/** The first seed user, or the made-up login a backend without seed users shows. */
function loginOf(definition: Pick<Backend, 'auth'>): { username: string; password: string; email: string } {
  const user = definition.auth.seedUsers[0];
  const username = user?.username ?? 'username';
  return { username, password: user?.password ?? 'password', email: user?.email ?? `${username}@example.com` };
}

/**
 * The request body of a built-in endpoint (`auth`, `users`, `graphql`), or `undefined` when it takes none or is not JSON (`upload`).
 * The same schema feeds the OpenAPI document, `/__docs`, Try it and the Request tab, so they cannot disagree.
 */
export function builtinRequestOf(endpoint: Endpoint, definition: Pick<Backend, 'auth'>, secrets: 'redact' | 'include' = 'redact'): BuiltinRequest | undefined {
  const login = loginOf(definition);
  // The public OpenAPI document and `/__docs` show placeholders: only the admin API (Try it) gets the seed password and OTP code.
  const password = secrets === 'include' ? login.password : '<password>';
  const otpCode = secrets === 'include' ? definition.auth.otpCode : '<code>';
  switch (endpoint.type) {
    case 'auth':
      switch (endpoint.action) {
        case 'login':
          return { body: obj({ username: str, password: str, expiresInMins: { type: 'integer', exclusiveMinimum: 0 } }, ['username', 'password']), bodyRequired: true, example: { username: login.username, password } };
        case 'refresh':
          return { body: obj({ refreshToken: str, expiresInMins: { type: 'integer', exclusiveMinimum: 0 } }, ['refreshToken']), bodyRequired: true, example: { refreshToken: REFRESH_TOKEN } };
        case 'register':
          return { body: obj({ username: str, password: str, ...profile }, ['username', 'password']), bodyRequired: true, example: { username: 'newuser', password: 'newpass123', email: 'newuser@example.com' } };
        case 'updateMe':
          return {
            body: obj({ username: str, ...profile, currentPassword: str, password: str }, []),
            bodyRequired: false,
            // One action edits the profile and changes the password. The path tells which of the two this route is for.
            example: /password/i.test(endpoint.path) ? { currentPassword: password, password: 'Newpass123!' } : { firstName: 'Ada', lastName: 'Rivera' },
          };
        case 'deleteMe':
          return { body: obj({ password: str }, ['password']), bodyRequired: true, example: { password } };
        case 'photo':
          return { body: obj({ data: { type: ['string', 'null'], description: 'Base64 PNG, JPEG or WebP. Send null to remove it.' } }, ['data']), bodyRequired: true, example: { data: PIXEL } };
        case 'resetPassword':
          return { body: obj({ email: str, code: str, password: str }, ['email', 'code', 'password']), bodyRequired: true, example: { email: login.email, code: otpCode, password: 'Newpass123!' } };
        case 'forgotPassword':
          return { body: obj({ email: str }, ['email']), bodyRequired: true, example: { email: login.email } };
        case 'otpVerify':
          return { body: obj({ target: str, code: str, purpose: str }, ['target', 'code']), bodyRequired: true, example: { target: login.email, code: otpCode } };
        case 'otpResend':
          return { body: obj({ target: str, purpose: str }, ['target']), bodyRequired: true, example: { target: login.email } };
        case 'logout':
          return { body: obj({ refreshToken: str }, []), bodyRequired: false, example: endpoint.auth === 'bearer' ? {} : { refreshToken: REFRESH_TOKEN } };
        case 'me':
          return undefined;
      }
      return undefined;
    case 'users':
      if (endpoint.action === 'get') return undefined;
      return endpoint.action === 'add'
        ? { body: obj({ username: str, password: str, ...profile }, ['username']), bodyRequired: true, example: { username: 'addeduser', email: 'addeduser@example.com', firstName: 'Added', lastName: 'User' } }
        : { body: obj({ username: str, ...profile }, []), bodyRequired: false, example: { firstName: 'Ada', lastName: 'Rivera' } };
    case 'graphql':
      return { body: obj({ query: str, variables: { type: 'object', additionalProperties: true }, operationName: str }, ['query']), bodyRequired: true, example: { query: '{ __typename }' } };
    default:
      return undefined;
  }
}
