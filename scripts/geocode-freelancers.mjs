import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

if (!supabaseUrl || !supabaseKey || !mapboxToken) {
  throw new Error("Missing Supabase or Mapbox env vars.");
}

const supabase = createClient(supabaseUrl, supabaseKey);

const { data: contacts, error } = await supabase
  .from("contacts")
  .select("id, full_name, base_city, base_state, latitude, longitude")
  .eq("staff_or_freelance", "freelance")
  .or("latitude.is.null,longitude.is.null");

if (error) throw error;

console.log(`Found ${contacts.length} freelancers to geocode.`);

for (const contact of contacts) {
  const queryParts = [
    contact.base_city?.trim(),
    contact.base_state?.trim(),
    "USA",
  ].filter(Boolean);

  if (queryParts.length < 2) {
    console.log(`Skipping ${contact.full_name}: missing city/state`);
    continue;
  }

  const query = encodeURIComponent(queryParts.join(", "));

  const url =
    `https://api.mapbox.com/search/geocode/v6/forward` +
    `?q=${query}` +
    `&types=place,locality,district,region,address` +
    `&limit=1` +
    `&access_token=${mapboxToken}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      console.log(
        `Mapbox error for ${contact.full_name}: ${response.status} ${response.statusText}`
      );
      continue;
    }

    const json = await response.json();
    const feature = json.features?.[0];

    if (!feature?.geometry?.coordinates) {
      console.log(`No result for ${contact.full_name}: ${decodeURIComponent(query)}`);
      continue;
    }

    const [longitude, latitude] = feature.geometry.coordinates;

    console.log("Attempting update:", contact.full_name, latitude, longitude);

    const { error: updateError } = await supabase
      .from("contacts")
      .update({ latitude, longitude })
      .eq("id", contact.id);

    if (updateError) {
      console.log(
        `Update failed for ${contact.full_name}: ${updateError.message}`
      );
    } else {
      console.log(
        `Updated ${contact.full_name}: ${latitude}, ${longitude}`
      );
    }
  } catch (err) {
    console.log(`Failed ${contact.full_name}:`, err.message);
  }

  await new Promise((resolve) => setTimeout(resolve, 150));
}

console.log("Done.");