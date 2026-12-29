# CreateMediaRequest


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **string** |  | [optional] [default to undefined]
**title** | **string** |  | [default to undefined]
**path** | **string** | The asset path returned by the upload access request. | [default to undefined]
**mimeType** | [**MediaMimeType**](MediaMimeType.md) |  | [default to undefined]
**fileSize** | **number** |  | [default to undefined]

## Example

```typescript
import { CreateMediaRequest } from './api';

const instance: CreateMediaRequest = {
    id,
    title,
    path,
    mimeType,
    fileSize,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
