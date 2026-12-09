// Deploy Review Works to cloud.gov without printing or uploading local credentials (ported from permitfast2).
// Usage: npm run deploy:cloud            (dry run)
//        npm run deploy:cloud -- --apply (build, push, configure, start)
// Reads the hosted environment from DEPLOY_ENV_FILE (default .env.cloudgov), which .gitignore and .cfignore exclude.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const app = "reviewworks";
const envFile = process.env.DEPLOY_ENV_FILE ?? ".env.cloudgov";
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !anonKey)
  throw new Error(`Load the hosted Supabase environment first (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in ${envFile})`);
if (!process.env.SUPABASE_SECRET_KEY)
  throw new Error("SUPABASE_SECRET_KEY is required: every write goes through the API routes using it");
if (!process.env.SUPABASE_SECRET_KEY.startsWith("sb_secret_"))
  throw new Error("SUPABASE_SECRET_KEY is not a Supabase secret key (sb_secret_...); check the environment file");
if (anonKey.startsWith("sb_secret_"))
  throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY holds a secret key; it is sent to the browser and must be the publishable key");

const tenant = process.env.NEXT_PUBLIC_TENANT_SLUG ?? "reviewworks";
const variables = {
  NODE_ENV: "production",
  NPM_CONFIG_PRODUCTION: "true",
  NEXT_TELEMETRY_DISABLED: "1",
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
  NEXT_PUBLIC_TENANT_SLUG: tenant,
  CANONICAL_TENANT_SLUG: process.env.CANONICAL_TENANT_SLUG ?? tenant,
  NEXT_PUBLIC_APP_BASE_URL: process.env.DEPLOY_APP_BASE_URL ?? `https://${app}.app.cloud.gov`,
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
};

// Documents are edited in ONLYOFFICE and stored as .docx revisions in S3.
//   documentsBucket        brokered s3, created here if missing; holds the authoritative revisions
//   documentServerService  user-provided service owned by the ONLYOFFICE deployment (direwolfvm/onlyoffice-cloudgov);
//                          the app reads the Document Server's jwt_secret from it, so the two cannot drift apart
// ONLYOFFICE_LINK_SECRET signs the file and callback links this app hands the Document Server. It is this
// app's own and must stay the same between deploys: changing it invalidates the links of open editing sessions.
const documentsBucket = process.env.DEPLOY_DOCS_S3_SERVICE ?? `${app}-docs-s3`;
const documentServerService = process.env.DEPLOY_ONLYOFFICE_SERVICE ?? "onlyoffice-demo-secrets";
if (!process.env.ONLYOFFICE_LINK_SECRET || process.env.ONLYOFFICE_LINK_SECRET.length < 32)
  throw new Error(`ONLYOFFICE_LINK_SECRET is required in ${envFile} (at least 32 characters; generate once with: openssl rand -base64 32)`);
Object.assign(variables, {
  ONLYOFFICE_PUBLIC_URL: process.env.ONLYOFFICE_PUBLIC_URL ?? "https://onlyoffice-demo.app.cloud.gov",
  ONLYOFFICE_LINK_SECRET: process.env.ONLYOFFICE_LINK_SECRET,
  DOCS_S3_SERVICE: documentsBucket,
});

const serviceExists = (name) => {
  try {
    execFileSync("cf", ["service", name, "--guid"], { stdio: "pipe" });
    return true;
  } catch (error) {
    // Only "not found" means the service is absent. Anything else (most often an expired cf login) must not
    // be reported as a missing service, or the advice that follows would be wrong.
    const output = `${error.stdout ?? ""}${error.stderr ?? ""}`;
    if (/not found/i.test(output)) return false;
    throw new Error(`Could not check the cloud.gov service ${name}. Log in first: cf login -a api.fr.cloud.gov --sso`, { cause: error });
  }
};

if (!process.argv.includes("--apply")) {
  console.log(`Dry run: build and deploy ${app}, configure ${Object.keys(variables).length} runtime variables (${Object.keys(variables).join(", ")}), then start.`);
  console.log(`Services: ${documentsBucket} (${serviceExists(documentsBucket) ? "exists" : "would be created: s3 basic"}), ${documentServerService} (${serviceExists(documentServerService) ? "exists" : "MISSING: deploy ONLYOFFICE first"}).`);
  console.log("Add --apply to deploy.");
  process.exit(0);
}

if (!serviceExists(documentServerService))
  throw new Error(`Service ${documentServerService} does not exist. It is created by the ONLYOFFICE deployment; deploy that first.`);
if (!serviceExists(documentsBucket)) {
  execFileSync("cf", ["create-service", "s3", "basic", documentsBucket, "--wait"], { stdio: "inherit" });
}
// Statically rendered pages embed the public Supabase settings at build time, so build with the hosted environment.
execFileSync("npm", ["run", "build"], { stdio: "inherit", env: { ...process.env, ...variables, NODE_ENV: "production" } });
// The upload carries .next but no node_modules directory (.cfignore), and the buildpack installs dependencies
// afresh. Packages that Next.js leaves outside the server bundle are loaded through links in .next/node_modules,
// which would be missing on cloud.gov: every route that needs one fails with "Failed to load external module".
if (existsSync(".next/node_modules"))
  throw new Error("The build loads packages through .next/node_modules, which is not uploaded. Add them to transpilePackages in next.config.mjs so they are bundled.");
execFileSync(
  "cf",
  ["push", app, "-f", "manifest.yml", "--no-start", "--var", `docs_s3=${documentsBucket}`, "--var", `onlyoffice_secrets=${documentServerService}`],
  { stdio: "inherit" },
);
const guid = execFileSync("cf", ["app", app, "--guid"], { encoding: "utf8" }).trim();
const result = JSON.parse(
  execFileSync(
    "cf",
    ["curl", `/v3/apps/${guid}/environment_variables`, "-X", "PATCH", "-d", JSON.stringify({ var: variables })],
    { encoding: "utf8" },
  ),
);
if (result.errors) throw new Error("Cloud.gov environment configuration failed");
console.log(`Configured ${app} runtime without logging credentials.`);
execFileSync("cf", ["start", app], { stdio: "inherit" });
