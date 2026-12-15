import { GET as spec } from "@/app/business/developers/openapi.json/route";

/** The same OpenAPI document, served next to the API it describes. */
export const revalidate = 300;
export const GET = spec;
