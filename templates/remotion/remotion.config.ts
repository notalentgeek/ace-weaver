import { Config } from "@remotion/cli/config";

// Max-quality render config.
// PNG intermediate is lossless before encode, CRF 1 is the lowest h264 value
// Remotion permits (CRF 0 is blocked because the resulting files can't be
// played on iOS/macOS). `yuv420p` kept for upload compat.
Config.setVideoImageFormat("png");
Config.setCodec("h264");
Config.setPixelFormat("yuv420p");
Config.setCrf(1);

// The project's `public/` folder, beside `remotion/`, holds only the files a
// render reads. Remotion copies the whole public folder into its temporary
// folder on every render call, so `raw/` and `render/` stay outside it. Set
// here rather than as `--public-dir`, so Studio and every render read the same
// folder.
Config.setPublicDir("../public");
