Creates an edited or extended image given one or more source images and a prompt. This endpoint supports GPT Image models and `dall-e-2`.

##### Body ParametersJSON

images: array of { file\_id, image\_url }

Input image references to edit. For GPT image models, you can provide up to 16 images.

file\_id: optional string

The File API ID of an uploaded image to use as input.

image\_url: optional string

A fully qualified URL or base64-encoded data URL.

maxLength20971520

formaturi

prompt: string

A text description of the desired image edit.

background: optional "transparent" or "opaque" or "auto" or null

Set the background of the generated image output. `gpt-image-2.5-sunburst` and `gpt-image-2.5-flare`, including their `2026-09-08` snapshots, support `opaque` and `transparent` backgrounds. Transparent backgrounds are available for supported GPT Image models. For `gpt-image-2` and `gpt-image-2-2026-04-21`, this support is in preview. When using `transparent`, set the output format to `png` or `webp`.

input\_fidelity: optional "high" or "low" or null

Controls fidelity to the original input image(s).

mask: optional { file\_id, image\_url }

Reference an input image by either URL or uploaded file ID. Provide exactly one of `image_url` or `file_id`.

file\_id: optional string

The File API ID of an uploaded image to use as input.

image\_url: optional string

A fully qualified URL or base64-encoded data URL.

maxLength20971520

formaturi

model: optional string or "gpt-image-1.5" or "gpt-image-2" or "gpt-image-2-2026-04-21" or 7 more or null

The GPT image model to use for image editing, including `gpt-image-2`, its dated snapshot `gpt-image-2-2026-04-21`, `gpt-image-2.5-sunburst`, `gpt-image-2.5-sunburst-2026-09-08`, `gpt-image-2.5-flare`, and `gpt-image-2.5-flare-2026-09-08`.

One of the following:

"gpt-image-1.5" or "gpt-image-2" or "gpt-image-2-2026-04-21" or 7 more

The GPT image model to use for image editing, including `gpt-image-2`, its dated snapshot `gpt-image-2-2026-04-21`, `gpt-image-2.5-sunburst`, `gpt-image-2.5-sunburst-2026-09-08`, `gpt-image-2.5-flare`, and `gpt-image-2.5-flare-2026-09-08`.

One of the following:

"gpt-image-2.5-sunburst-2026-09-08"

"gpt-image-2.5-flare-2026-09-08"

moderation: optional "low" or "auto" or null

Moderation level for GPT image models.

n: optional number or null

The number of edited images to generate.

output\_compression: optional number or null

Compression level for `jpeg` or `webp` output.

output\_format: optional "png" or "jpeg" or "webp" or null

Output image format. Supported for GPT image models.

partial\_images: optional number or null

The number of partial images to generate. This parameter is used for streaming responses that return partial images. Value must be between 0 and 3. When set to 0, the response will be a single image sent in one streaming event.

Note that the final image may be sent before the full number of partial images are generated if the full image is generated more quickly.

quality: optional "low" or "medium" or "high" or 3 more or null

Output quality for GPT image models. The GPT image models support `low`, `medium`, and `high`. `gpt-image-2.5-sunburst` and `gpt-image-2.5-flare`, including their `2026-09-08` snapshots, also support `xhigh` and `max`. Defaults to `auto`.

size: optional string or "auto" or "1024x1024" or "1536x1024" or "1024x1536" or null

The size of the generated images. For `gpt-image-2`, `gpt-image-2-2026-04-21`, `gpt-image-2.5-sunburst`, `gpt-image-2.5-sunburst-2026-09-08`, `gpt-image-2.5-flare`, and `gpt-image-2.5-flare-2026-09-08`, arbitrary resolutions are supported as `WIDTHxHEIGHT` strings, for example `1536x864`. Width and height must both be divisible by 16 and the requested aspect ratio must be between 1:3 and 3:1. Resolutions above `2560x1440` are experimental, and the maximum supported resolution is `3840x2160`. The requested size must also satisfy the model’s current pixel and edge limits. The standard sizes `1024x1024`, `1536x1024`, and `1024x1536` are supported by the GPT image models; `auto` is supported for models that allow automatic sizing.

One of the following:

"auto" or "1024x1024" or "1536x1024" or "1024x1536"

The size of the generated images. For `gpt-image-2`, `gpt-image-2-2026-04-21`, `gpt-image-2.5-sunburst`, `gpt-image-2.5-sunburst-2026-09-08`, `gpt-image-2.5-flare`, and `gpt-image-2.5-flare-2026-09-08`, arbitrary resolutions are supported as `WIDTHxHEIGHT` strings, for example `1536x864`. Width and height must both be divisible by 16 and the requested aspect ratio must be between 1:3 and 3:1. Resolutions above `2560x1440` are experimental, and the maximum supported resolution is `3840x2160`. The requested size must also satisfy the model’s current pixel and edge limits. The standard sizes `1024x1024`, `1536x1024`, and `1024x1536` are supported by the GPT image models; `auto` is supported for models that allow automatic sizing.

stream: optional boolean or null

Stream partial image results as events.

user: optional string

A unique identifier representing your end-user, which can help OpenAI monitor and detect abuse.

##### Returns

ImagesResponse { created, background, data, 4 more }

The response from the image generation endpoint.

created: number

The Unix timestamp (in seconds) of when the image was created.

background: optional "transparent" or "opaque"

The background parameter used for the image generation. Either `transparent` or `opaque`.

data: optional array of [Image](https://developers.openai.com/api/reference/resources/images#(resource)%20images%20%3E%20(model)%20image%20%3E%20(schema)) { b64\_json, revised\_prompt, url }

The list of generated images.

b64\_json: optional string

The base64-encoded JSON of the generated image. Returned by default for the GPT image models, and only present if `response_format` is set to `b64_json` for `dall-e-2` and `dall-e-3`.

revised\_prompt: optional string

For `dall-e-3` only, the revised prompt that was used to generate the image.

url: optional string

When using `dall-e-2` or `dall-e-3`, the URL of the generated image if `response_format` is set to `url` (default value). Unsupported for the GPT image models.

output\_format: optional "png" or "webp" or "jpeg"

The output format of the image generation. Either `png`, `webp`, or `jpeg`.

quality: optional "low" or "medium" or "high" or 2 more

The quality of the image generated. One of `low`, `medium`, `high`, `xhigh`, or `max`.

size: optional string or "1024x1024" or "1024x1536" or "1536x1024"

The image dimensions as a `WIDTHxHEIGHT` string, for example `1536x864`.

One of the following:

"1024x1024" or "1024x1536" or "1536x1024"

The image dimensions as a `WIDTHxHEIGHT` string, for example `1536x864`.

usage: optional { input\_tokens, input\_tokens\_details, output\_tokens, 2 more }

For `gpt-image-1` only, the token usage information for the image generation.

input\_tokens: number

The number of tokens (images and text) in the input prompt.

input\_tokens\_details: { image\_tokens, text\_tokens }

The input tokens detailed information for the image generation.

image\_tokens: number

The number of image tokens in the input prompt.

text\_tokens: number

The number of text tokens in the input prompt.

output\_tokens: number

The number of output tokens generated by the model.

total\_tokens: number

The total number of tokens (images and text) used for the image generation.

output\_tokens\_details: optional { image\_tokens, text\_tokens }

The output token details for the image generation.

image\_tokens: number

The number of image output tokens generated by the model.

text\_tokens: number

The number of text output tokens generated by the model.