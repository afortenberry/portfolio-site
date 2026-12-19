data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  # "us.amazon.nova-lite-v1:0" (cross-region inference profile) -> "amazon.nova-lite-v1:0"
  base_model_id = replace(var.model_id, "/^(us|eu|apac|global)\\./", "")
}

# Bundle the code AND the knowledge file the model is grounded on.
data "archive_file" "assistant" {
  type        = "zip"
  source_dir  = "${path.module}/../src"
  output_path = "${path.module}/build/assistant.zip"
  excludes    = ["__pycache__"]
}

resource "aws_cloudwatch_log_group" "assistant" {
  name              = "/aws/lambda/${var.project}"
  retention_in_days = 7
}

resource "aws_lambda_function" "assistant" {
  function_name    = var.project
  role             = aws_iam_role.assistant.arn
  runtime          = "python3.13"
  handler          = "assistant.lambda_handler"
  filename         = data.archive_file.assistant.output_path
  source_code_hash = data.archive_file.assistant.output_base64sha256
  timeout          = 20
  memory_size      = 256

  environment {
    variables = {
      MODEL_ID = var.model_id
    }
  }

  depends_on = [aws_cloudwatch_log_group.assistant]
}

# ---------------------------------------------------------------
# Least privilege: invoke ONE model (via its inference profile) and write logs.
# ---------------------------------------------------------------
data "aws_iam_policy_document" "trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "assistant" {
  name               = "${var.project}-lambda"
  assume_role_policy = data.aws_iam_policy_document.trust.json
}

data "aws_iam_policy_document" "assistant" {
  statement {
    sid     = "InvokeOneModel"
    actions = ["bedrock:InvokeModel"]
    resources = [
      "arn:aws:bedrock:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:inference-profile/${var.model_id}",
      "arn:aws:bedrock:*::foundation-model/${local.base_model_id}",
    ]
  }

  statement {
    sid       = "WriteLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.assistant.arn}:*"]
  }
}

resource "aws_iam_role_policy" "assistant" {
  name   = "assistant"
  role   = aws_iam_role.assistant.id
  policy = data.aws_iam_policy_document.assistant.json
}

# ---------------------------------------------------------------
# Public API: POST /ask, CORS locked to the site, tightly throttled.
# ---------------------------------------------------------------
resource "aws_apigatewayv2_api" "assistant" {
  name          = "${var.project}-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = var.allowed_origins
    allow_methods = ["POST", "OPTIONS"]
    allow_headers = ["content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_integration" "assistant" {
  api_id                 = aws_apigatewayv2_api.assistant.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.assistant.invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "ask" {
  api_id    = aws_apigatewayv2_api.assistant.id
  route_key = "POST /ask"
  target    = "integrations/${aws_apigatewayv2_integration.assistant.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.assistant.id
  name        = "$default"
  auto_deploy = true

  # 1 question/second sustained, bursts of 3: plenty for real visitors, a ceiling for abuse.
  default_route_settings {
    throttling_rate_limit  = 1
    throttling_burst_limit = 3
  }
}

resource "aws_lambda_permission" "api" {
  statement_id  = "AllowApiGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.assistant.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.assistant.execution_arn}/*/*/ask"
}
