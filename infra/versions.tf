terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

# Everything lives in us-east-1. CloudFront only accepts ACM certificates
# from us-east-1, so keeping it all here avoids a second provider.
provider "aws" {
  region = "us-east-1"

  default_tags {
    tags = {
      Project   = "portfolio-site"
      ManagedBy = "terraform"
    }
  }
}
