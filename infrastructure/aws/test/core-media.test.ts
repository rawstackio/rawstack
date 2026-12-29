import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { context } from '../cdk.json';
import { CoreStack } from '../lib/core-stack';

function synthCore(media: Record<string, string> = {}) {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    CORE_ECR_REPOSITORY_NAME: 'test-api',
    CORE_DB_NAME: 'testdb',
    CORE_DB_USER: 'testuser',
    CORE_ACCESS_TOKEN_TTL: '1500',
    CORE_JWT_SECRET: 'test-only',
    CORE_DOMAIN_ENABLED: 'false',
    CORE_MEDIA_BUCKET_NAME: '',
    CORE_MEDIA_PUBLIC_URL: '',
    // A bucket name override for the separate Media app must never enable Core access.
    MEDIA_BUCKET_NAME: 'unrelated-override',
    ...media,
  });
  const app = new App({ context });
  const stack = new CoreStack(app, 'core', { env: { account: '123456789012', region: 'eu-west-1' } });
  const template = Template.fromStack(stack);
  expect(stack.dependencies).toHaveLength(0);
  template.resourceCountIs('AWS::S3::Bucket', 0);
  template.resourceCountIs('AWS::CloudFront::Distribution', 0);

  const [task] = Object.values(template.findResources('AWS::ECS::TaskDefinition'));
  const environment = task.Properties.ContainerDefinitions[0].Environment.filter(
    ({ Name }: { Name: string }) => Name.startsWith('MEDIA_'),
  );
  const role = task.Properties.TaskRoleArn['Fn::GetAtt'][0];
  const permissions = Object.values(template.findResources('AWS::IAM::Policy'))
    .filter(({ Properties }) => Properties.Roles?.some(({ Ref }: { Ref: string }) => Ref === role))
    .flatMap(({ Properties }) => Properties.PolicyDocument.Statement)
    .filter(({ Action }) => JSON.stringify(Action).includes('s3:'));
  return { environment, permissions };
}

afterEach(() => jest.restoreAllMocks());

test('Core runs without media configuration or S3 access by default', () => {
  expect(synthCore()).toEqual({ environment: [], permissions: [] });
});

test('Core uses the configured outputs without importing a Media stack', () => {
  const { environment, permissions } = synthCore({
    CORE_MEDIA_BUCKET_NAME: 'test-media-bucket',
    CORE_MEDIA_PUBLIC_URL: 'https://cdn.example.test',
  });
  expect(environment).toEqual(expect.arrayContaining([
    { Name: 'MEDIA_BUCKET_NAME', Value: 'test-media-bucket' },
    { Name: 'MEDIA_S3_REGION', Value: 'eu-west-1' },
    { Name: 'MEDIA_PUBLIC_URL', Value: 'https://cdn.example.test' },
  ]));
  expect(permissions).toEqual([
    { Action: ['s3:GetObject', 's3:PutObject'], Effect: 'Allow', Resource: 'arn:aws:s3:::test-media-bucket/*' },
    { Action: 's3:ListBucket', Effect: 'Allow', Resource: 'arn:aws:s3:::test-media-bucket' },
  ]);
});

test('Core rejects a partially configured Media integration', () => {
  expect(() => synthCore({ CORE_MEDIA_BUCKET_NAME: 'test-media-bucket' })).toThrow('together');
});
