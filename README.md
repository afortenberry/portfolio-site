# alvinfortenberry.com: portfolio site on AWS

My personal portfolio site. It's a static website hosted on AWS, built entirely with Terraform and deployed automatically by GitHub Actions.

**Live site:** https://alvinfortenberry.com

## Architecture

```
Visitor ──HTTPS──▶ Route 53 (DNS) ──▶ CloudFront (CDN + ACM certificate)
                                            │  Origin Access Control (signed requests)
                                            ▼
                                     S3 bucket (private)
                                            ▲
GitHub push ──▶ GitHub Actions ──OIDC──▶ IAM role (upload + invalidate only)
```

| Piece | What it does |
|---|---|
| **S3** | Stores the HTML/CSS. Fully private, with public access blocked. |
| **CloudFront** | Serves the site from edge locations over HTTPS and caches it. It's the only thing allowed to read the bucket (Origin Access Control). |
| **ACM** | Free TLS certificate for `alvinfortenberry.com` and `www`, validated by DNS. |
| **Route 53** | Points the domain at CloudFront using alias records (A and AAAA for IPv6). |
| **IAM + GitHub OIDC** | GitHub Actions gets short-lived AWS credentials for each run. No access keys are stored in GitHub. The role can only upload to this bucket and clear this distribution's cache. |
| **Terraform** | Defines all of the above, so the whole stack can be rebuilt or destroyed with one command. |

## Design decisions

- **Private bucket + CloudFront OAC instead of S3 static website hosting.** S3 website endpoints are HTTP-only and require a public bucket. With OAC the bucket stays private and HTTPS is enforced.
- **OIDC instead of access keys in CI.** Long-lived keys stored in CI are a common source of leaks. OIDC tokens expire within an hour and are scoped to the `main` branch of this repo.
- **Immutable OIDC subject claims.** GitHub repos created after July 15, 2026 identify themselves as `repo:owner@ID/name@ID:...` instead of `repo:owner/name:...`. My first deploy failed with `Not authorized to perform sts:AssumeRoleWithWebIdentity` until I matched the new format in the trust policy. Pinning numeric IDs also means a deleted-and-recreated repo with the same name can't take over the role.
- **Least-privilege deploy role.** The pipeline can't create, delete or read anything beyond this site.
- **`PriceClass_100`.** Uses only North America and Europe edge locations, which costs the least and fits where my audience is.
- **Local Terraform state.** Fine for a one-person project. At team scale I'd move it to an S3 backend with locking.

## Cost

About **$0.50/month** (the Route 53 hosted zone) plus about **$15/year** for the domain. S3, CloudFront, ACM and IAM fall within the AWS free tier at portfolio traffic levels.

## Repo layout

```
site/                  the website (index.html, 404.html, assets/)
infra/                 Terraform for all AWS resources
.github/workflows/     deploy pipeline
```

## Deploy it yourself

1. `cd infra`, then `terraform init`, then `terraform apply`. The first run takes about 5 to 10 minutes, mostly waiting for the certificate and CloudFront.
2. Copy the three outputs into GitHub: **Settings, then Secrets and variables, then Actions, then the Variables tab**: `AWS_ROLE_ARN`, `S3_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`.
3. Push any change under `site/`, or run the **Deploy site** workflow manually.

If your AWS account already has a GitHub OIDC provider, run `terraform apply -var="create_github_oidc_provider=false"`.

## What I'd add next

- A CloudFront Function to redirect `www` to the root domain
- Security headers (CSP, HSTS) via a CloudFront response headers policy
- A remote Terraform state backend, plus a pipeline that runs `terraform plan` on pull requests
- A visitor counter using API Gateway, Lambda and DynamoDB
