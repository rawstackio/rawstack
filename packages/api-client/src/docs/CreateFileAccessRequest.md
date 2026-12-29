# CreateFileAccessRequest


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**access** | **string** |  | [default to undefined]
**path** | **string** | The registered asset path returned by the media API. | [default to undefined]
**mimeType** | [**MediaMimeType**](MediaMimeType.md) |  | [default to undefined]
**fileSize** | **number** |  | [default to undefined]
**transform** | [**ImageTransform**](ImageTransform.md) |  | [optional] [default to undefined]

## Example

```typescript
import { CreateFileAccessRequest } from './api';

const instance: CreateFileAccessRequest = {
    access,
    path,
    mimeType,
    fileSize,
    transform,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
