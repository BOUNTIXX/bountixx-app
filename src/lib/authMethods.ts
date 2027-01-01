/**
 * Phone codes need a paid text-message feature on most Clerk plans, so the
 * Phone tab stays hidden until a deployment turns it on. Showing it while it is
 * off in Clerk would only lead people to an error.
 */
export const PHONE_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_PHONE_AUTH === "true";
