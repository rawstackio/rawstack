# MediaApi

All URIs are relative to *http://localhost:3000*

|Method | HTTP request | Description|
|------------- | ------------- | -------------|
|[**createFileAccess**](#createfileaccess) | **POST** /media/file-access | Issues upload and download URLs for media|
|[**createMedia**](#createmedia) | **POST** /media/media | Registers an uploaded file as media|
|[**deleteMedia**](#deletemedia) | **DELETE** /media/media/{id} | Soft-deletes media or a selected asset|
|[**getMedia**](#getmedia) | **GET** /media/media/{id} | Gets media owned by the current user|
|[**listMedia**](#listmedia) | **GET** /media/media | Lists media|
|[**updateMedia**](#updatemedia) | **PATCH** /media/media/{id} | Updates the title of media owned by the current user|

# **createFileAccess**
> FileAccessResponse createFileAccess(createFileAccessRequest)

Use PUT with the returned headers for uploads and GET for downloads. Image transform requests return the requested CDN URL.

### Example

```typescript
import {
    MediaApi,
    Configuration,
    CreateFileAccessRequest
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let createFileAccessRequest: CreateFileAccessRequest; //

const { status, data } = await apiInstance.createFileAccess(
    createFileAccessRequest
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **createFileAccessRequest** | **CreateFileAccessRequest**|  | |


### Return type

**FileAccessResponse**

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**201** | Media URLs issued |  -  |
|**400** | Invalid request |  -  |
|**404** | Download asset is missing or belongs to another user |  -  |
|**422** | An image transform was requested for a non-image asset |  -  |
|**503** | Required media storage or delivery is unconfigured |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **createMedia**
> MediaResponse createMedia(createMediaRequest)


### Example

```typescript
import {
    MediaApi,
    Configuration,
    CreateMediaRequest
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let createMediaRequest: CreateMediaRequest; //

const { status, data } = await apiInstance.createMedia(
    createMediaRequest
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **createMediaRequest** | **CreateMediaRequest**|  | |


### Return type

**MediaResponse**

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**201** | Media registered |  -  |
|**400** | Invalid request |  -  |
|**409** | Media ID or asset path is already registered |  -  |
|**422** | Uploaded file is missing or invalid |  -  |
|**503** | Media storage is unconfigured |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **deleteMedia**
> deleteMedia()

Owners can soft-delete their media. Administrators can soft-delete across accounts and can target one asset by ID. The original stays in storage and public URLs remain accessible.

### Example

```typescript
import {
    MediaApi,
    Configuration
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let id: string; // (default to undefined)
let assetId: string; //Optional file ID to delete from this media. Requires administrator access. (optional) (default to undefined)

const { status, data } = await apiInstance.deleteMedia(
    id,
    assetId
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **id** | [**string**] |  | defaults to undefined|
| **assetId** | [**string**] | Optional file ID to delete from this media. Requires administrator access. | (optional) defaults to undefined|


### Return type

void (empty response body)

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: Not defined


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**204** | Media or asset marked as deleted. |  -  |
|**403** | This operation requires administrator access |  -  |
|**404** | Media is missing or belongs to another user |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **getMedia**
> MediaResponse getMedia()


### Example

```typescript
import {
    MediaApi,
    Configuration
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let id: string; // (default to undefined)

const { status, data } = await apiInstance.getMedia(
    id
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **id** | [**string**] |  | defaults to undefined|


### Return type

**MediaResponse**

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**200** | Media record |  -  |
|**404** | Media is missing or belongs to another user |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **listMedia**
> MediaListResponse listMedia()

Lists the current user\'s media by default. Administrators can request media across accounts.

### Example

```typescript
import {
    MediaApi,
    Configuration
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let page: number; // (optional) (default to 1)
let perPage: number; // (optional) (default to 20)
let scope: 'mine' | 'all'; //Use all to list media across accounts as an administrator. (optional) (default to 'mine')

const { status, data } = await apiInstance.listMedia(
    page,
    perPage,
    scope
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **page** | [**number**] |  | (optional) defaults to 1|
| **perPage** | [**number**] |  | (optional) defaults to 20|
| **scope** | [**&#39;mine&#39; | &#39;all&#39;**]**Array<&#39;mine&#39; &#124; &#39;all&#39;>** | Use all to list media across accounts as an administrator. | (optional) defaults to 'mine'|


### Return type

**MediaListResponse**

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: Not defined
 - **Accept**: application/json


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**200** | Media page |  -  |
|**403** | The requested scope requires administrator access |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)

# **updateMedia**
> MediaResponse updateMedia(updateMediaRequest)


### Example

```typescript
import {
    MediaApi,
    Configuration,
    UpdateMediaRequest
} from './api';

const configuration = new Configuration();
const apiInstance = new MediaApi(configuration);

let id: string; // (default to undefined)
let updateMediaRequest: UpdateMediaRequest; //

const { status, data } = await apiInstance.updateMedia(
    id,
    updateMediaRequest
);
```

### Parameters

|Name | Type | Description  | Notes|
|------------- | ------------- | ------------- | -------------|
| **updateMediaRequest** | **UpdateMediaRequest**|  | |
| **id** | [**string**] |  | defaults to undefined|


### Return type

**MediaResponse**

### Authorization

[BearerToken](../README.md#BearerToken)

### HTTP request headers

 - **Content-Type**: application/json
 - **Accept**: application/json


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
|**200** | Updated media record |  -  |
|**404** | Media is missing or belongs to another user |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to Model list]](../README.md#documentation-for-models) [[Back to README]](../README.md)
