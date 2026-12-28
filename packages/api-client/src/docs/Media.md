# Media


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**id** | **string** |  | [default to undefined]
**userId** | **string** |  | [default to undefined]
**title** | **string** |  | [default to undefined]
**type** | **string** |  | [default to undefined]
**assets** | [**Array&lt;MediaAsset&gt;**](MediaAsset.md) |  | [default to undefined]
**createdAt** | **string** |  | [default to undefined]
**updatedAt** | **string** |  | [default to undefined]
**ownerEmail** | **string** | The uploader’s email when an administrator requests the all-accounts scope. | [optional] [default to undefined]

## Example

```typescript
import { Media } from './api';

const instance: Media = {
    id,
    userId,
    title,
    type,
    assets,
    createdAt,
    updatedAt,
    ownerEmail,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
