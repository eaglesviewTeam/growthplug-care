# Production deployment setup

Deploys the API to Cloud Run and the tenant and admin apps to Firebase Hosting, using GitHub Actions. Sign-in to Google Cloud uses Workload Identity Federation, so no service account key is stored.

Replace these placeholders everywhere (the GitHub repo is `eaglesviewTeam/growthplug-care`):

| Placeholder | Meaning |
|---|---|
| `YOUR_PROJECT_ID` | Google Cloud project ID |
| `YOUR_PROJECT_NUMBER` | Google Cloud project number (console home page) |

Tick each box as you finish it.

---

## A. Get the code ready

- [ ] Merge the infra repo `develop` into `main` (https://github.com/eaglesviewTeam/growthplug-care-infra/compare/main...develop?expand=1). The production workflow calls the infra workflows from `@main`, so this must be on `main` first.
- [ ] App repo: pull request `feature/compliance-restructure` into `develop` (https://github.com/eaglesviewTeam/growthplug-care/compare/develop...feature/compliance-restructure?expand=1). Wait for "Quality | CI", then merge.
- [ ] App repo: pull request `develop` into `main`. The gatekeeper only allows `develop` as the source. Wait for CI, then merge.

Note: `develop` is about 36 commits ahead of `main`, so production gets all of that, not only the compliance work.

## B. Google Cloud console (one-off; skip anything already done)

Open [console.cloud.google.com](https://console.cloud.google.com) and check the project picker at the top shows the right project. Your project number is on the Dashboard under "Project info".

### B1. Enable the APIs

1. Go to **APIs & Services → Library**.
2. Search for each of these, open it and click **Enable** (it says "Manage" if already on):
   - Cloud Run Admin API
   - Cloud Scheduler API
   - Secret Manager API
   - Container Registry API
   - Artifact Registry API (gcr.io images are stored here)
   - Cloud Storage
   - Firebase Management API
   - Firebase Hosting API
   - IAM Service Account Credentials API
   - Security Token Service API
   - Identity and Access Management (IAM) API
   - Service Usage API

### B2. Terraform state bucket

1. Go to **Cloud Storage → Buckets → Create**.
2. **Name:** `YOUR_PROJECT_ID-terraform-state`. Click **Continue**.
3. **Location type:** Region, then `europe-west2 (London)`. Click **Continue**.
4. **Storage class:** Standard. Click **Continue**.
5. **Access control:** tick **Enforce public access prevention**, choose **Uniform**. Click **Continue**.
6. **Data protection:** tick **Object versioning**. Optionally set max versions per object to `10`.
7. Click **Create**.

Do not delete this bucket or put anything else in it.

### B3. Deployer service account

1. Go to **IAM & Admin → Service Accounts → Create service account**.
2. **Name:** `github-deployer`. Click **Create and continue**.
3. Under "Grant this service account access to the project", add these roles (use **Add another role** for each):
   - Cloud Run Admin
   - Service Account User
   - Service Account Admin
   - Secret Manager Admin
   - Storage Admin
   - Artifact Registry Create-on-push Writer (lets the first push create the `gcr.io` repository)
   - Cloud Scheduler Admin
   - Firebase Hosting Admin
   - Service Usage Admin
4. Click **Continue**, then **Done**. Do not create a key.
5. If the Firebase project (`growthplug-care`) is a different project from this one, switch to it in the project picker, go to **IAM & Admin → IAM → Grant access**, add `github-deployer@YOUR_PROJECT_ID.iam.gserviceaccount.com` and give it **Firebase Hosting Admin**.

**Optional: a separate Firebase deployer (recommended, as Airis does).** Repeat steps 1 to 4 to create a second account, `firebase-deployer`, with only **Firebase Hosting Admin** and **Service Usage Admin**. Add it to the "Grant access" step in B4 as well, then set it as the `FIREBASE_SERVICE_ACCOUNT` secret (section C). The tenant and admin deploys then use it instead of `github-deployer`, so a UI deploy can't touch Cloud Run or secrets. Skip this and `github-deployer` is used for both.

### B4. Workload Identity Federation (replaces a JSON key)

**Create the pool**

1. Go to **IAM & Admin → Workload Identity Federation → Create pool**. (If asked, click **Enable APIs** first.)
2. **Name:** `github`. Click **Continue**.

**Add the provider**

3. **Select a provider:** OpenID Connect (OIDC).
4. **Provider name:** `github-provider`.
5. **Issuer (URL):** `https://token.actions.githubusercontent.com`
6. **Audiences:** leave on Default audience. Click **Continue**.
7. **Configure provider attributes:**
   - `google.subject` = `assertion.sub`
   - Click **Add mapping**: `attribute.repository` = `assertion.repository`
8. **Attribute conditions → Add condition**, then enter exactly:
   `assertion.repository=='eaglesviewTeam/growthplug-care'`
   It must match the repo name exactly.
9. Click **Save**.

**Let the repo use the service account**

10. On the pool page click **Grant access**.
11. **Select service account:** `github-deployer`.
12. **Select principals:** choose attribute name `repository` and attribute value `eaglesviewTeam/growthplug-care`.
13. Click **Save**. If a "Configure your application" dialog appears, click **Dismiss**.

**Copy the provider name**

14. Open the pool, click `github-provider`, and copy the **Resource name** (or "Provider name"). It looks like:
    `projects/123456789/locations/global/workloadIdentityPools/github/providers/github-provider`
    If you cannot find it, build it from your project number and the names above.

This is the value for the `GCP_WORKLOAD_IDENTITY_PROVIDER` secret.

### B5. Runtime secrets in Secret Manager

Go to **Security → Secret Manager → Create secret**. Create all 18 with exactly these names:

| Group | Secrets |
|---|---|
| App and addresses | `APP_NAME`, `API_BASE_URL`, `TENANT_URL`, `ADMIN_URL`, `CORS_ORIGIN` (tenant and admin addresses, comma separated) |
| Database | `DATABASE_URL` (Supabase pooled, port 6543), `DIRECT_URL` (Supabase direct, port 5432) |
| Random values | `JWT_SECRET`, `ENCRYPTION_SECRET`, `CRON_SECRET` |
| Login lifetime | `JWT_EXPIRES_IN` = `12h` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME` |

For the three random values, open **Cloud Shell** (the `>_` icon at the top right of the console) and run `openssl rand -base64 48` once per secret. Paste each result as the secret value.

Never change `ENCRYPTION_SECRET` once it is set.

On a first deploy put a placeholder in `API_BASE_URL`; you replace it in step D3.

Optional (care notes AI): `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `CARE_NOTES_AI_ENABLED`. Create them in Secret Manager first, then add the names to `secret_names` in the Terraform. Skip if not using it.

### B5a. Email values from Resend

The API sends mail over plain SMTP, and Resend provides an SMTP server, so no code change is needed.

1. Sign up at [resend.com](https://resend.com).
2. **Domains → Add Domain** and enter your domain. Resend shows DNS records (SPF, DKIM and a return-path record).
3. Add those records where the domain's DNS is managed (for GoDaddy: My Products → your domain → DNS). Click **Verify** in Resend. This can take minutes to a few hours.
4. **API Keys → Create API Key.** Choose **Sending access** and limit it to your domain. Copy the key at once, it is shown only once. This is `SMTP_PASS`.
5. Create these secrets in Secret Manager:

| Secret | Value |
|---|---|
| `SMTP_HOST` | `smtp.resend.com` |
| `SMTP_PORT` | `465` |
| `SMTP_SECURE` | `true` |
| `SMTP_USER` | `resend` (the word itself, not an email address) |
| `SMTP_PASS` | the Resend API key (starts with `re_`) |
| `SMTP_FROM_EMAIL` | an address on the verified domain, e.g. `no-reply@yourdomain.com` |
| `SMTP_FROM_NAME` | `GrowthPlug Care` |

Notes:
- `SMTP_FROM_EMAIL` must be on the verified domain, or Resend rejects the mail. Until the domain is verified you can only send from `onboarding@resend.dev`, and only to your own address.
- Port `465` needs `SMTP_SECURE` = `true`. If 465 is blocked, use port `587` with `SMTP_SECURE` = `false`.
- If `SMTP_HOST` is unset the API logs emails instead of sending them, but Secret Manager will not accept an empty value, so do not leave the secret half-created.
- To test after deploying, trigger a password reset or invite. On failure check Cloud Run → growthplug-care-api → Logs: "535" or "invalid login" means a wrong `SMTP_USER` or API key, a timeout means a blocked port. Resend's **Logs** page also shows each attempt.

## C. GitHub (one-off)

- [ ] **Infra repo access.** In `growthplug-care-infra` go to Settings → Actions → General → Access and choose "Accessible from repositories in the organization".
- [ ] **Access token.** GitHub → Settings → Developer settings → Fine-grained tokens. Give it read access to the contents of `growthplug-care-infra`. This is `GH_PAT`.
- [ ] **Environment.** In `growthplug-care` go to Settings → Environments, create `production`, and add yourself as a required reviewer.

### Secrets on the `production` environment

| Name | Value |
|---|---|
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | the provider name from B4 |
| `GCP_SERVICE_ACCOUNT` | `github-deployer@YOUR_PROJECT_ID.iam.gserviceaccount.com` |
| `FIREBASE_SERVICE_ACCOUNT` | optional: `firebase-deployer@FIREBASE_PROJECT_ID.iam.gserviceaccount.com` |
| `GCP_PROJECT_ID` | `YOUR_PROJECT_ID` |
| `GCP_REGION` | `europe-west1` (Cloud Run custom domains do not work in `europe-west2`) |
| `GH_PAT` | the token above |
| `FIREBASE_PROJECT_ID` | `growthplug-care` |

`GCP_SERVICE_KEY` and `FIREBASE_SERVICE_KEY` are not needed. If they are absent and the two federation secrets are present, the workflow uses federation. If the federation secrets are missing it falls back to the keys.

### Variables on the `production` environment

| Name | Value |
|---|---|
| `TF_STATE_BUCKET` | `YOUR_PROJECT_ID-terraform-state` (no `gs://`) |
| `API_BASE_URL` | the Cloud Run URL (placeholder on first run) |
| `API_VERSION` | `v1` |
| `FIREBASE_HOSTING_SITE_TENANT` | `growthplug-care` |
| `FIREBASE_HOSTING_SITE_ADMIN` | `admin-growthplug-care` |

## D. Deploy

1. Actions → "Deployment | Production" → Run workflow on `main`.
   - First time: tick only **API**.
   - API already live: tick all three.
2. Approve it when GitHub asks. The run:
   1. validates the code;
   2. builds the image and pushes it to `gcr.io`;
   3. applies the database migration;
   4. applies Terraform (Cloud Run, the private file bucket, 17 Cloud Scheduler jobs).
3. **First time only, after the run:**
   - Copy the Cloud Run URL from the run log or the Cloud Run console.
   - Put it in the `API_BASE_URL` secret in Secret Manager and in the `API_BASE_URL` GitHub variable.
   - Run the workflow again with all three boxes ticked.
4. **First time only:** create the platform administrator. Set `DATABASE_URL` and `DIRECT_URL` to production, then:

   ```bash
   SEED_ADMIN_EMAIL=you@example.com SEED_ADMIN_PASSWORD='choose-a-strong-one' npm run db:seed:prod
   ```

   Never run `db:seed` against production. That is the demo data.

## E. Check it works

- [ ] `<API_BASE_URL>/api/v1/health` returns `"status":"ok"`.
- [ ] Cloud Scheduler shows 17 `growthplug-care-api-*-sweep` jobs. Use "Force run" on one and confirm it succeeds.
- [ ] Sign in to the tenant app, open Compliance → Overview, and check the framework page. Use "Add" for any missing CQC framework.
- [ ] Add Regulations 9A and 20A by hand if your organisation does not have them.

## F. Clean up

- [ ] After one successful deploy, delete `GCP_SERVICE_KEY` and `FIREBASE_SERVICE_KEY` from the `production` environment so nothing can fall back to a key.
- [ ] Delete any JSON key file you created for testing.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| "unable to acquire impersonated credentials" or "condition not met" | The repo in the B4 attribute condition does not match `eaglesviewTeam/growthplug-care` exactly, or the `workloadIdentityUser` binding is missing. |
| "Unable to get ACTIONS_ID_TOKEN_REQUEST_URL" | The calling workflow lacks `id-token: write`. It is set in `deployment-production.yml`; check the infra `main` has the latest workflows. |
| Docker push fails with `artifactregistry.repositories.uploadArtifacts denied on .../locations/us/repositories/gcr.io` | `github-deployer` lacks an Artifact Registry role, or the Artifact Registry API is off. Enable the API, then grant **Artifact Registry Administrator** (or **Create-on-push Writer**) to `github-deployer` on the project (IAM & Admin → IAM → edit the account → Add role). Wait a minute, then re-run the failed job. |
| Terraform cannot write state | `github-deployer` lacks Storage Admin, or `TF_STATE_BUCKET` is wrong. |
| Terraform fails creating secrets or service accounts on the first run | `github-deployer` needs Secret Manager Admin and Service Account Admin. |
| Firebase deploy permission denied | `github-deployer` needs Firebase Hosting Admin on the Firebase project. |
| Workflow not found or cannot read infra repo | Infra repo access setting (C) or `GH_PAT` is wrong. |
