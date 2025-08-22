import { createRouteHandler } from "uploadthing/next";
import { fileRouter } from "./core";

// Export Next.js route handlers for UploadThing
export const { GET, POST } = createRouteHandler({
  router: fileRouter,
});
