export const EMAIL_SIGNUP_ENABLED = true;

export function registrationEntryPath(): "/register" | "/login" {
  return EMAIL_SIGNUP_ENABLED ? "/register" : "/login";
}
