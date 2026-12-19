variable "region" {
  type    = string
  default = "us-east-1"
}

variable "project" {
  type    = string
  default = "ask-alvin"
}

variable "model_id" {
  description = "Bedrock model or inference profile ID (cheap, fast model is plenty for short grounded answers)"
  type        = string
  default     = "us.amazon.nova-lite-v1:0"
}

variable "allowed_origins" {
  type    = list(string)
  default = ["https://alvinfortenberry.com", "https://www.alvinfortenberry.com"]
}
