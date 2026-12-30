export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");
  if (!lat || !lng) {
    return Response.json({ locationName: "Unknown location" }, { status: 400 });
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("lat", lat);
    url.searchParams.set("lon", lng);
    url.searchParams.set("format", "json");
    url.searchParams.set("zoom", "16");
    url.searchParams.set("addressdetails", "1");
    const res = await fetch(url, {
      headers: {
        "User-Agent": "attendance-app/0.1 (local development)",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      return Response.json({ locationName: `${lat}, ${lng}` });
    }
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        road?: string;
        city?: string;
        town?: string;
        village?: string;
        state_district?: string;
      };
    };
    const address = data.address ?? {};
    const area = address.suburb || address.neighbourhood || address.road;
    const city = address.city || address.town || address.village || address.state_district;
    const shortName = [area, city].filter(Boolean).join(", ");
    return Response.json({
      locationName:
        shortName ||
        data.display_name ||
        `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`,
    });
  } catch {
    return Response.json({ locationName: `${lat}, ${lng}` });
  }
}
