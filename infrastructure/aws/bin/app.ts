#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { env } from "./environment";
import { CoreStack } from "../lib/core-stack";
import { WebStack } from "../lib/web-stack";
import { AdminStack } from "../lib/admin-stack";

const app = new cdk.App();

// Core stack - provides VPC, database, and core API infrastructure
const coreStack = new CoreStack(app, "core", {
  env,
  description: "Core infrastructure stack with VPC, RDS, Redis, and API",
});

// Web stack - provides Next.js web application infrastructure
const webStack = new WebStack(app, "web", {
  env,
  vpc: coreStack.vpc,
  description: "Web application stack with ECS Fargate and CloudFront",
});

// Admin stack - provides admin dashboard hosting
const adminStack = new AdminStack(app, "admin", {
  env,
  description: "Admin dashboard static hosting with S3 and CloudFront",
});

