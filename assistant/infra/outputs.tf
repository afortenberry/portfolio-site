output "ask_api_url" {
  description = "Send this to Claude to connect the website"
  value       = "${aws_apigatewayv2_api.assistant.api_endpoint}/ask"
}
