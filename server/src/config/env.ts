import path from "node:path";
import { config } from "dotenv";
import { z } from "zod";

config({
  path: path.resolve(
    process.cwd(),
    // eslint-disable-next-line node/no-process-env
    process.env.NODE_ENV === "production" ? ".env.production" : ".env.development",
  ),
});

const EnvSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number(),
  DB_USER: z.string(),
  DB_PASSWORD: z.string(),
  DB_NAME: z.string(),
  DB_SSL: z.coerce.boolean().default(false),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
  JWT_SECRET: z.string(),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGIN: z.string().default("*"),
  NDI_ACCESS_TOKEN: z.string().optional(),
  NDI_API_BASE: z.string().default("https://demo-client.bhutanndi.com"),
  NDI_NATS_NKEY: z.string().optional(),
  NDI_NATS_SERVER: z.string().default("wss://natsdemoclient.bhutanndi.com"),
  NDI_ESIGN_SCHEMA: z.string().default("https://dev-schema.ngotag.com/schemas/4a2554a5-e347-49e9-81b4-932d25c1aca3"),
  NDI_ESIGN_ATTRIBUTE: z.string().default("E-signature"),
  NDI_FOUNDATIONAL_ID_SCHEMA: z.string().default("https://dev-schema.ngotag.com/schemas/c7952a0a-e9b5-4a4b-a714-1e5d0a1ae076"),
  NDI_FULL_NAME_ATTRIBUTE: z.string().default("Full Name"),
  SAYIG_ANCHOR_RPC_URL: z.string().optional(),
  SAYIG_ANCHOR_PRIVATE_KEY: z.string().optional(),
  SAYIG_ANCHOR_CONTRACT_ADDRESS: z.string().optional(),
  SAYIG_ANCHOR_CHAIN_ID: z.coerce.number().optional(),
});

export type env = z.infer<typeof EnvSchema>;

// eslint-disable-next-line ts/no-redeclare, node/no-process-env
const { data: env, error } = EnvSchema.safeParse(process.env);

if (error) {
  console.error("Invalid env:");
  console.error(JSON.stringify(z.treeifyError(error), null, 2));
  process.exit(1);
}

export default env!;
