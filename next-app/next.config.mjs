import path from "node:path"
import { fileURLToPath } from "node:url"

const appDir = path.dirname(fileURLToPath(import.meta.url))

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: appDir,
  // The scroll sequences are hundreds of small files; let browsers keep them
  // instead of re-checking each one on every visit.
  async headers() {
    return [
      {
        source: "/media/:dir(hero-sunset-frames|road-hd-frames)/:file*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
    ]
  },
}

export default nextConfig
