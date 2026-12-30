export function GET() {
  return Response.json({ serverTime: new Date().toISOString() });
}
