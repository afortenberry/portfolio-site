variable "domain_name" {
  description = "Root domain registered in Route 53"
  type        = string
  default     = "alvinfortenberry.com"
}

variable "github_repo" {
  description = "GitHub repo allowed to deploy, as owner/name"
  type        = string
  default     = "afortenberry/portfolio-site"
}

# GitHub repos created after July 15, 2026 put immutable numeric IDs in the
# OIDC "sub" claim: repo:OWNER@OWNER_ID/REPO@REPO_ID:ref:...
# Find them with: gh api repos/OWNER/REPO --jq '[.owner.id,.id]'
variable "github_owner_id" {
  description = "Numeric GitHub user/org ID of the repo owner"
  type        = string
  default     = "42351798"
}

variable "github_repo_id" {
  description = "Numeric GitHub repository ID"
  type        = string
  default     = "1503439583"
}

variable "create_github_oidc_provider" {
  description = "Set to false if your AWS account already has the GitHub OIDC provider"
  type        = bool
  default     = true
}
