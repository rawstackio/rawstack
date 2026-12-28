import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps, Tags } from 'aws-cdk-lib';
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import { FunctionUrlOrigin, S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import { Architecture, FunctionUrlAuthType, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';
import * as path from 'node:path';

// CloudFront matches paths case-sensitively. Uploads preserve the filename, including mixed-case extensions.
function extensionPatterns(extension: string): string[] {
  let patterns = ['*.'];
  for (const character of extension) {
    const variants = [...new Set([character, character.toUpperCase()])];
    patterns = patterns.flatMap((prefix) => variants.map((variant) => prefix + variant));
  }
  return patterns;
}

export class MediaStack extends Stack {
  public readonly bucket: Bucket;
  public readonly publicUrl: string;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const retain = process.env.ENABLE_DELETION_PROTECTION === 'true';
    const uploadOrigins = (process.env.MEDIA_UPLOAD_CORS_ORIGINS ?? '*')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    this.bucket = new Bucket(this, 'MediaBucket', {
      bucketName: process.env.MEDIA_BUCKET_NAME?.trim() || undefined,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: retain,
      removalPolicy: retain ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
      autoDeleteObjects: !retain,
      cors: uploadOrigins.length
        ? [
            {
              allowedMethods: [HttpMethods.PUT, HttpMethods.GET, HttpMethods.HEAD],
              allowedOrigins: uploadOrigins,
              allowedHeaders: ['cache-control', 'content-type', 'if-none-match', 'range'],
              exposedHeaders: ['ETag', 'Content-Range'],
              maxAge: 3000,
            },
          ]
        : undefined,
    });

    const resize = new NodejsFunction(this, 'ImageResizeFunction', {
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.X86_64,
      entry: path.join(__dirname, '../lambda/media-stack/image-resize.ts'),
      handler: 'handler',
      memorySize: 1536,
      timeout: Duration.seconds(15),
      environment: { BUCKET_NAME: this.bucket.bucketName },
      bundling: {
        nodeModules: ['sharp'],
        environment: { npm_config_os: 'linux', npm_config_cpu: 'x64', npm_config_libc: 'glibc' },
        commandHooks: {
          beforeBundling: () => [],
          beforeInstall: () => [],
          // npm can succeed after skipping unavailable optional native packages.
          afterBundling: (_inputDir, outputDir) => [
            `node -e "const fs = require('node:fs'); const dir = process.argv[1]; fs.accessSync(dir + '/sharp-linux-x64/lib/sharp-linux-x64.node'); if (!fs.readdirSync(dir + '/sharp-libvips-linux-x64/lib').some(name => name.startsWith('libvips-cpp.so'))) throw new Error('Sharp is missing Linux x64 libvips');" "${outputDir}/node_modules/@img"`,
          ],
        },
      },
    });
    this.bucket.grantRead(resize);
    const resizeOrigin = FunctionUrlOrigin.withOriginAccessControl(
      resize.addFunctionUrl({
        authType: FunctionUrlAuthType.AWS_IAM,
      }),
    );

    const cacheTtl = Duration.seconds(60);
    const publicHeaders = new cloudfront.ResponseHeadersPolicy(this, 'PublicMediaHeaders', {
      corsBehavior: {
        accessControlAllowCredentials: false,
        accessControlAllowHeaders: ['*'],
        accessControlAllowMethods: ['GET', 'HEAD'],
        accessControlAllowOrigins: ['*'],
        originOverride: true,
      },
      securityHeadersBehavior: { contentTypeOptions: { override: true } },
    });
    const readBehavior = {
      viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD,
      responseHeadersPolicy: publicHeaders,
    };
    const distribution = new cloudfront.Distribution(this, 'MediaDistribution', {
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        ...readBehavior,
        origin: resizeOrigin,
        cachePolicy: new cloudfront.CachePolicy(this, 'ImageCachePolicy', {
          defaultTtl: Duration.seconds(0),
          maxTtl: cacheTtl,
          queryStringBehavior: cloudfront.CacheQueryStringBehavior.allowList('w', 'h', 'fit', 'q', 'format'),
        }),
      },
      errorResponses: [
        { httpStatus: 403, ttl: Duration.seconds(0) },
        { httpStatus: 404, ttl: Duration.seconds(0) },
      ],
    });

    // Only the supported non-image file types can bypass the image processor.
    const fileOrigin = S3BucketOrigin.withOriginAccessControl(this.bucket);
    const fileCache = new cloudfront.CachePolicy(this, 'OriginalCachePolicy', {
      defaultTtl: cacheTtl,
      maxTtl: cacheTtl,
    });
    const filePatterns = ['pdf', 'mp3', 'mpeg', 'mp4', 'webm'].flatMap(extensionPatterns);
    for (const pattern of filePatterns) {
      distribution.addBehavior(pattern, fileOrigin, { ...readBehavior, cachePolicy: fileCache });
    }
    this.publicUrl = `https://${distribution.distributionDomainName}`;

    Tags.of(this).add('Environment', process.env.ENVIRONMENT || 'dev');
    Tags.of(this).add('ManagedBy', 'CDK');

    new CfnOutput(this, 'MediaPublicUrl', {
      value: this.publicUrl,
      description: 'Public CloudFront endpoint for processed images and other media',
    });

    new CfnOutput(this, 'MediaBucketName', {
      value: this.bucket.bucketName,
      description: 'Private storage for Rawstack media',
    });
  }
}
