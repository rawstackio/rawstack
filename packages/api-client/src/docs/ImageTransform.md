# ImageTransform

Request a processed image. Without dimensions, the image fits within 4000 × 4000 pixels without cropping or enlargement.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**width** | **number** |  | [optional] [default to undefined]
**height** | **number** |  | [optional] [default to undefined]
**fit** | **string** |  | [optional] [default to FitEnum_Cover]
**quality** | **number** |  | [optional] [default to undefined]
**format** | **string** |  | [optional] [default to undefined]

## Example

```typescript
import { ImageTransform } from './api';

const instance: ImageTransform = {
    width,
    height,
    fit,
    quality,
    format,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
