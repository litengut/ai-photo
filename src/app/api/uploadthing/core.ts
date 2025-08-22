import { createUploadthing, type FileRouter } from "uploadthing/next";

const f = createUploadthing();

/**
 * UploadThing file router
 * - Single image up to 8MB
 * - Returns CDN URL after upload
 */
export const fileRouter = {
  imageUploader: f({
    image: { maxFileCount: 1, maxFileSize: "8MB" },
  }).onUploadComplete(async ({ file }) => {
    return { url: file.url };
  }),
} satisfies FileRouter;

export type OurFileRouter = typeof fileRouter;
