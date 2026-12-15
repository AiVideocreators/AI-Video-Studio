// GET /api/config -> { locked, ready }  (tells the page whether to ask for an access code, and whether the keys are set)
export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({ locked: !!env.ACCESS_CODE, ready: !!env.HEYGEN_API_KEY }), { headers: { "Content-Type": "application/json" } });
}
