// The site stays hidden from Google and other search engines until the
// ALLOW_SEARCH_ENGINES setting is "true" in Vercel (then redeploy).
export const allowSearchEngines = process.env.ALLOW_SEARCH_ENGINES === "true";
