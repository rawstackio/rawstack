# FileAccess


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **string** |  | [default to undefined]
**url** | **string** |  | [default to undefined]
**access** | **string** |  | [default to undefined]
**path** | **string** |  | [default to undefined]
**expiresIn** | **number** | Signed URL lifetime in seconds, or null when the URL is public. | [default to undefined]
**headers** | **{ [key: string]: string; }** | Send these headers with the signed request. | [default to undefined]

## Example

```typescript
import { FileAccess } from './api';

const instance: FileAccess = {
    id,
    url,
    access,
    path,
    expiresIn,
    headers,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
