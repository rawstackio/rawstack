#!/usr/bin/env node
import "source-map-support/register";
import * as cdk from "aws-cdk-lib";
import { env } from "./environment";
import { MediaStack } from "../lib/media-stack";

const app = new cdk.App();
new MediaStack(app, "media", { env });
