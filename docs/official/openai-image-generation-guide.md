## Overview

The API lets you generate and edit images from text prompts using `gpt-image-2.5-sunburst` and `gpt-image-2.5-flare`. Choose Sunburst for workflows where editing precision matters most, and Flare for fast, high-quality everyday image generation. You can access image generation capabilities through two APIs:

### Image API

The [Image API](https://developers.openai.com/api/docs/api-reference/images) provides two endpoints, each with distinct capabilities:

-   **Generations**: [Generate images](https://developers.openai.com/api/docs/guides/image-generation#generate-images) from scratch based on a text prompt
-   **Edits**: [Modify existing images](https://developers.openai.com/api/docs/guides/image-generation#edit-images) using a new prompt, either partially or entirely

### Responses API

The [Responses API](https://developers.openai.com/api/docs/api-reference/responses/create#responses-create-tools) allows you to generate images as part of conversations or multi-step flows. It supports image generation as a [built-in tool](https://developers.openai.com/api/docs/guides/tools?api-mode=responses), and accepts image inputs and outputs within context.

Compared to the Image API, it adds:

-   **Multi-turn editing**: Iteratively make high fidelity edits to images with prompting
-   **Flexible inputs**: Accept image [File](https://developers.openai.com/api/docs/api-reference/files) IDs as input images, not just bytes

For mainline models that can call the image generation tool, refer to [supported models](https://developers.openai.com/api/docs/guides/image-generation#supported-models).

### Choosing the right API

-   If you only need to generate or edit a single image from one prompt, the Image API is your best choice.
-   If you want to build conversational, editable image experiences with GPT Image, go with the Responses API.

With the Image API, set `model` to `gpt-image-2.5-sunburst` or `gpt-image-2.5-flare` directly. With the Responses API, select a supported mainline model at the top level and specify `gpt-image-2.5-sunburst` or `gpt-image-2.5-flare` in the image generation tool’s `model` field.

Both APIs let you [customize output](https://developers.openai.com/api/docs/guides/image-generation#customize-image-output) by adjusting quality, size, format, and compression.

![A beige coffee mug on a wooden table](https://developers.openai.com/images/image-25-article/mug.png)

## Generate Images

You can use the [image generation endpoint](https://developers.openai.com/api/docs/api-reference/images/create) to create images based on text prompts, or the [image generation tool](https://developers.openai.com/api/docs/guides/tools?api-mode=responses) in the Responses API to generate images as part of a conversation.

To learn more about customizing the output (size, quality, format, compression), refer to the [customize image output](https://developers.openai.com/api/docs/guides/image-generation#customize-image-output) section below.

You can set the `n` parameter to generate multiple images at once in a single request (by default, the API returns a single image).

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span><span>prompt </span><span>=</span><span> </span><span>"""</span>
</span><span><span>A children's book drawing of a veterinarian using a stethoscope to</span>
</span><span><span>listen to the heartbeat of a baby otter.</span>
</span><span><span>"""</span>
</span><span>
</span><span><span>result </span><span>=</span><span> client.images.generate(</span><span>model</span><span>=</span><span>"gpt-image-2.5-sunburst"</span><span>, </span><span>prompt</span><span>=</span><span>prompt)</span>
</span><span>
</span><span><span>image_base64 </span><span>=</span><span> result.data[</span><span>0</span><span>].b64_json</span>
</span><span><span>image_bytes </span><span>=</span><span> base64.b64decode(image_base64)</span>
</span><span>
</span><span><span># Save the image to a file</span>
</span><span><span>with</span><span> </span><span>open</span><span>(</span><span>"otter.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>    f.write(image_bytes)</span></span>
```

### Multi-turn image generation

With the Responses API, you can build multi-turn conversations involving image generation either by providing image generation calls outputs within context (you can also just use the image ID), or by using the [`previous_response_id` parameter](https://developers.openai.com/api/docs/guides/conversation-state?api-mode=responses#openai-apis-for-conversation-state). This lets you iterate on images across multiple turns—refining prompts, applying new instructions, and evolving the visual output as the conversation progresses.

With the Responses API image generation tool, supported tool models can choose whether to generate a new image or edit one already in the conversation. The optional `action` parameter controls this behavior: keep `action: "auto"` to let the model decide, set `action: "generate"` to always create a new image, or set `action: "edit"` to force editing when an image is in context.

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span><span>response </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>"Generate an image of gray tabby cat hugging an otter with an orange scarf"</span><span>,</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[</span>
</span><span><span>        {</span><span>"type"</span><span>: </span><span>"image_generation"</span><span>, </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>, </span><span>"action"</span><span>: </span><span>"generate"</span><span>}</span>
</span><span><span>    ],</span>
</span><span><span>)</span>
</span><span>
</span><span><span># Save the image to a file</span>
</span><span><span>image_data </span><span>=</span><span> [</span>
</span><span><span>    output.result</span>
</span><span><span>    </span><span>for</span><span> output </span><span>in</span><span> response.output</span>
</span><span><span>    </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>]</span>
</span><span>
</span><span><span>if</span><span> image_data:</span>
</span><span><span>    image_base64 </span><span>=</span><span> image_data[</span><span>0</span><span>]</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(</span><span>"otter.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(base64.b64decode(image_base64))</span></span>
```

If you force `edit` without providing an image in context, the call will return an error. Leave `action` at `auto` to have the model decide when to generate or edit.

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span><span>response </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>"Generate an image of gray tabby cat hugging an otter with an orange scarf"</span><span>,</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[{</span><span>"type"</span><span>: </span><span>"image_generation"</span><span>, </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>}],</span>
</span><span><span>)</span>
</span><span>
</span><span><span>image_data </span><span>=</span><span> [</span>
</span><span><span>    output.result</span>
</span><span><span>    </span><span>for</span><span> output </span><span>in</span><span> response.output</span>
</span><span><span>    </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>]</span>
</span><span>
</span><span><span>if</span><span> image_data:</span>
</span><span><span>    image_base64 </span><span>=</span><span> image_data[</span><span>0</span><span>]</span>
</span><span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(</span><span>"cat_and_otter.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(base64.b64decode(image_base64))</span>
</span><span>
</span><span>
</span><span><span># Follow up</span>
</span><span>
</span><span><span>response_fwup </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>previous_response_id</span><span>=</span><span>response.id,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>"Now make it look realistic"</span><span>,</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[{</span><span>"type"</span><span>: </span><span>"image_generation"</span><span>, </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>}],</span>
</span><span><span>)</span>
</span><span>
</span><span><span>image_data_fwup </span><span>=</span><span> [</span>
</span><span><span>    output.result</span>
</span><span><span>    </span><span>for</span><span> output </span><span>in</span><span> response_fwup.output</span>
</span><span><span>    </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>]</span>
</span><span>
</span><span><span>if</span><span> image_data_fwup:</span>
</span><span><span>    image_base64 </span><span>=</span><span> image_data_fwup[</span><span>0</span><span>]</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(</span><span>"cat_and_otter_realistic.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(base64.b64decode(image_base64))</span></span>
```

#### Result

<table><tbody><tr><td><p>“Generate an image of gray tabby cat hugging an otter with an orange scarf”</p></td><td><img src="https://developers.openai.com/images/image-25-article/cat_and_otter.png" alt="A cat and an otter"></td></tr><tr><td><p>“Now make it look realistic”</p></td><td><img src="https://developers.openai.com/images/image-25-article/cat_and_otter_realistic.png" alt="A cat and an otter"></td></tr></tbody></table>

### Streaming

The Responses API and Image API support streaming image generation. You can stream partial images as the APIs generate them, providing a more interactive experience.

You can adjust the `partial_images` parameter to receive 0-3 partial images.

-   If you set `partial_images` to 0, you will only receive the final image.
-   For values larger than zero, you may not receive the full number of partial images you requested if the full image is generated more quickly.

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>save_base64_image</span><span>(filename, image_base64):</span>
</span><span><span>    image_bytes </span><span>=</span><span> base64.b64decode(image_base64)</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(filename, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(image_bytes)</span>
</span><span>
</span><span>
</span><span><span>stream </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>"Draw a gorgeous image of a river made of white owl feathers, snaking its way through a serene winter landscape"</span><span>,</span>
</span><span><span>    </span><span>stream</span><span>=</span><span>True</span><span>,</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[</span>
</span><span><span>        {</span><span>"type"</span><span>: </span><span>"image_generation"</span><span>, </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>, </span><span>"partial_images"</span><span>: </span><span>2</span><span>}</span>
</span><span><span>    ],</span>
</span><span><span>)</span>
</span><span>
</span><span><span>for</span><span> event </span><span>in</span><span> stream:</span>
</span><span><span>    </span><span>if</span><span> event.type </span><span>==</span><span> </span><span>"response.image_generation_call.partial_image"</span><span>:</span>
</span><span><span>        idx </span><span>=</span><span> event.partial_image_index</span>
</span><span><span>        save_base64_image(</span><span>f</span><span>"river-partial-</span><span>{</span><span>idx</span><span>}</span><span>.png"</span><span>, event.partial_image_b64)</span>
</span><span><span>    </span><span>elif</span><span> event.type </span><span>==</span><span> </span><span>"response.completed"</span><span>:</span>
</span><span><span>        image_data </span><span>=</span><span> [</span>
</span><span><span>            output.result</span>
</span><span><span>            </span><span>for</span><span> output </span><span>in</span><span> event.response.output</span>
</span><span><span>            </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>        ]</span>
</span><span>
</span><span><span>        </span><span>if</span><span> image_data:</span>
</span><span><span>            save_base64_image(</span><span>"river-final.png"</span><span>, image_data[</span><span>0</span><span>])</span></span>
```

#### Result

Prompt: Draw a gorgeous image of a river made of white owl feathers, snaking its way through a serene winter landscape

### Revised prompt

When using the image generation tool in the Responses API, the mainline model (for example, `gpt-5.5`) will automatically revise your prompt for improved performance.

You can access the revised prompt in the `revised_prompt` field of the image generation call:

```
<span><span>{</span>
</span><span><span>  </span><span>"id"</span><span>: </span><span>"ig_123"</span><span>,</span>
</span><span><span>  </span><span>"type"</span><span>: </span><span>"image_generation_call"</span><span>,</span>
</span><span><span>  </span><span>"status"</span><span>: </span><span>"completed"</span><span>,</span>
</span><span><span>  </span><span>"revised_prompt"</span><span>: </span><span>"A gray tabby cat hugging an otter. The otter is wearing an orange scarf. Both animals are cute and friendly, depicted in a warm, heartwarming style."</span><span>,</span>
</span><span><span>  </span><span>"result"</span><span>: </span><span>"..."</span>
</span><span><span>}</span></span>
```

## Edit Images

The [image edits](https://developers.openai.com/api/docs/api-reference/images/createEdit) endpoint lets you:

-   Edit existing images
-   Generate new images using other images as a reference
-   Edit parts of an image by uploading an image and mask that identifies the areas to replace

### Create a new image using image references

You can use one or more images as a reference to generate a new image.

In this example, we’ll use 4 input images to generate a new image of a gift basket containing the items in the reference images.

With the Responses API, you can provide input images in 3 different ways:

-   By providing a fully qualified URL
-   By providing an image as a Base64-encoded data URL
-   By providing a file ID (created with the [Files API](https://developers.openai.com/api/docs/api-reference/files))

#### Create a File

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>create_file</span><span>(file_path):</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(file_path, </span><span>"rb"</span><span>) </span><span>as</span><span> file_content:</span>
</span><span><span>        result </span><span>=</span><span> client.files.create(</span>
</span><span><span>            </span><span>file</span><span>=</span><span>file_content,</span>
</span><span><span>            </span><span>purpose</span><span>=</span><span>"vision"</span><span>,</span>
</span><span><span>        )</span>
</span><span><span>        </span><span>return</span><span> result.id</span></span>
```

#### Create a base64 encoded image

```
<span><span>import</span><span> base64</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>encode_image</span><span>(file_path):</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(file_path, </span><span>"rb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        base64_image </span><span>=</span><span> base64.b64encode(f.read()).decode(</span><span>"utf-8"</span><span>)</span>
</span><span><span>    </span><span>return</span><span> base64_image</span></span>
```

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>encode_image</span><span>(file_path):</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(file_path, </span><span>"rb"</span><span>) </span><span>as</span><span> image_file:</span>
</span><span><span>        </span><span>return</span><span> base64.b64encode(image_file.read()).decode(</span><span>"utf-8"</span><span>)</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>create_file</span><span>(file_path):</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(file_path, </span><span>"rb"</span><span>) </span><span>as</span><span> file_content:</span>
</span><span><span>        result </span><span>=</span><span> client.files.create(</span><span>file</span><span>=</span><span>file_content, </span><span>purpose</span><span>=</span><span>"vision"</span><span>)</span>
</span><span><span>    </span><span>return</span><span> result.id</span>
</span><span>
</span><span>
</span><span><span>prompt </span><span>=</span><span> </span><span>"""Generate a photorealistic image of a gift basket on a white background</span>
</span><span><span>labeled 'Relax &amp; Unwind' with a ribbon and handwriting-like font,</span>
</span><span><span>containing all the items in the reference pictures."""</span>
</span><span>
</span><span><span>base64_image1 </span><span>=</span><span> encode_image(</span><span>"body-lotion.png"</span><span>)</span>
</span><span><span>base64_image2 </span><span>=</span><span> encode_image(</span><span>"soap.png"</span><span>)</span>
</span><span><span>file_id1 </span><span>=</span><span> create_file(</span><span>"bath-bomb.png"</span><span>)</span>
</span><span><span>file_id2 </span><span>=</span><span> create_file(</span><span>"incense-kit.png"</span><span>)</span>
</span><span>
</span><span><span>response </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>[</span>
</span><span><span>        {</span>
</span><span><span>            </span><span>"role"</span><span>: </span><span>"user"</span><span>,</span>
</span><span><span>            </span><span>"content"</span><span>: [</span>
</span><span><span>                {</span><span>"type"</span><span>: </span><span>"input_text"</span><span>, </span><span>"text"</span><span>: prompt},</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_image"</span><span>,</span>
</span><span><span>                    </span><span>"image_url"</span><span>: </span><span>f</span><span>"data:image/png;base64,</span><span>{</span><span>base64_image1</span><span>}</span><span>"</span><span>,</span>
</span><span><span>                },</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_image"</span><span>,</span>
</span><span><span>                    </span><span>"image_url"</span><span>: </span><span>f</span><span>"data:image/png;base64,</span><span>{</span><span>base64_image2</span><span>}</span><span>"</span><span>,</span>
</span><span><span>                },</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_image"</span><span>,</span>
</span><span><span>                    </span><span>"file_id"</span><span>: file_id1,</span>
</span><span><span>                },</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_image"</span><span>,</span>
</span><span><span>                    </span><span>"file_id"</span><span>: file_id2,</span>
</span><span><span>                },</span>
</span><span><span>            ],</span>
</span><span><span>        }</span>
</span><span><span>    ],</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[{</span><span>"type"</span><span>: </span><span>"image_generation"</span><span>, </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>}],</span>
</span><span><span>)</span>
</span><span>
</span><span><span>image_generation_calls </span><span>=</span><span> [</span>
</span><span><span>    output </span><span>for</span><span> output </span><span>in</span><span> response.output </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>]</span>
</span><span>
</span><span><span>image_data </span><span>=</span><span> [output.result </span><span>for</span><span> output </span><span>in</span><span> image_generation_calls]</span>
</span><span>
</span><span><span>if</span><span> image_data:</span>
</span><span><span>    image_base64 </span><span>=</span><span> image_data[</span><span>0</span><span>]</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(</span><span>"gift-basket.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(base64.b64decode(image_base64))</span>
</span><span><span>else</span><span>:</span>
</span><span><span>    </span><span>print</span><span>(response.output_text)</span></span>
```

### Edit an image using a mask

You can provide a mask to indicate which part of the image should be edited.

When using a mask with GPT Image, additional instructions are sent to the model to help guide the editing process accordingly.

Masking with GPT Image is entirely prompt-based. The model uses the mask as guidance, but may not follow its exact shape with complete precision.

If you provide multiple input images, the mask will be applied to the first image.

```
<span><span>from</span><span> openai </span><span>import</span><span> OpenAI</span>
</span><span><span>import</span><span> base64</span>
</span><span>
</span><span><span>client </span><span>=</span><span> OpenAI()</span>
</span><span>
</span><span>
</span><span><span>def</span><span> </span><span>create_file</span><span>(file_path):</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(file_path, </span><span>"rb"</span><span>) </span><span>as</span><span> file_content:</span>
</span><span><span>        result </span><span>=</span><span> client.files.create(</span><span>file</span><span>=</span><span>file_content, </span><span>purpose</span><span>=</span><span>"vision"</span><span>)</span>
</span><span><span>    </span><span>return</span><span> result.id</span>
</span><span>
</span><span>
</span><span><span>fileId </span><span>=</span><span> create_file(</span><span>"sunlit_lounge.png"</span><span>)</span>
</span><span><span>maskId </span><span>=</span><span> create_file(</span><span>"mask.png"</span><span>)</span>
</span><span>
</span><span><span>response </span><span>=</span><span> client.responses.create(</span>
</span><span><span>    </span><span>model</span><span>=</span><span>"gpt-6-astra"</span><span>,</span>
</span><span><span>    </span><span>input</span><span>=</span><span>[</span>
</span><span><span>        {</span>
</span><span><span>            </span><span>"role"</span><span>: </span><span>"user"</span><span>,</span>
</span><span><span>            </span><span>"content"</span><span>: [</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_text"</span><span>,</span>
</span><span><span>                    </span><span>"text"</span><span>: </span><span>"generate an image of the same sunlit indoor lounge area with a pool but the pool should contain a flamingo"</span><span>,</span>
</span><span><span>                },</span>
</span><span><span>                {</span>
</span><span><span>                    </span><span>"type"</span><span>: </span><span>"input_image"</span><span>,</span>
</span><span><span>                    </span><span>"file_id"</span><span>: fileId,</span>
</span><span><span>                },</span>
</span><span><span>            ],</span>
</span><span><span>        },</span>
</span><span><span>    ],</span>
</span><span><span>    </span><span>tools</span><span>=</span><span>[</span>
</span><span><span>        {</span>
</span><span><span>            </span><span>"type"</span><span>: </span><span>"image_generation"</span><span>,</span>
</span><span><span>            </span><span>"model"</span><span>: </span><span>"gpt-image-2.5-sunburst"</span><span>,</span>
</span><span><span>            </span><span>"quality"</span><span>: </span><span>"high"</span><span>,</span>
</span><span><span>            </span><span>"input_image_mask"</span><span>: {</span>
</span><span><span>                </span><span>"file_id"</span><span>: maskId,</span>
</span><span><span>            },</span>
</span><span><span>        },</span>
</span><span><span>    ],</span>
</span><span><span>)</span>
</span><span>
</span><span><span>image_data </span><span>=</span><span> [</span>
</span><span><span>    output.result</span>
</span><span><span>    </span><span>for</span><span> output </span><span>in</span><span> response.output</span>
</span><span><span>    </span><span>if</span><span> output.type </span><span>==</span><span> </span><span>"image_generation_call"</span>
</span><span><span>]</span>
</span><span>
</span><span><span>if</span><span> image_data:</span>
</span><span><span>    image_base64 </span><span>=</span><span> image_data[</span><span>0</span><span>]</span>
</span><span><span>    </span><span>with</span><span> </span><span>open</span><span>(</span><span>"lounge.png"</span><span>, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>        f.write(base64.b64decode(image_base64))</span></span>
```

Prompt: a sunlit indoor lounge area with a pool containing a flamingo

#### Mask requirements

The image to edit and mask must be of the same format and size (less than 50MB in size).

The mask image must also contain an alpha channel. If you’re using an image editing tool to create the mask, make sure to save the mask with an alpha channel.

You can modify a black and white image programmatically to add an alpha channel.

```
<span><span>from</span><span> </span><span>PIL</span><span> </span><span>import</span><span> Image</span>
</span><span><span>from</span><span> io </span><span>import</span><span> BytesIO</span>
</span><span>
</span><span><span># 1. Load your black &amp; white mask as a grayscale image</span>
</span><span><span>mask </span><span>=</span><span> Image.open(</span><span>"mask.png"</span><span>).convert(</span><span>"L"</span><span>)</span>
</span><span>
</span><span><span># 2. Convert it to RGBA so it has space for an alpha channel</span>
</span><span><span>mask_rgba </span><span>=</span><span> mask.convert(</span><span>"RGBA"</span><span>)</span>
</span><span>
</span><span><span># 3. Then use the mask itself to fill that alpha channel</span>
</span><span><span>mask_rgba.putalpha(mask)</span>
</span><span>
</span><span><span># 4. Convert the mask into bytes</span>
</span><span><span>buf </span><span>=</span><span> BytesIO()</span>
</span><span><span>mask_rgba.save(buf, </span><span>format</span><span>=</span><span>"PNG"</span><span>)</span>
</span><span><span>mask_bytes </span><span>=</span><span> buf.getvalue()</span>
</span><span>
</span><span><span># 5. Save the resulting file</span>
</span><span><span>img_path_mask_alpha </span><span>=</span><span> </span><span>"mask_alpha.png"</span>
</span><span><span>with</span><span> </span><span>open</span><span>(img_path_mask_alpha, </span><span>"wb"</span><span>) </span><span>as</span><span> f:</span>
</span><span><span>    f.write(mask_bytes)</span></span>
```

## Customize Image Output

You can configure the following output options:

-   **Size**: Image dimensions (for example, `1024x1024`, `1024x1536`)
-   **Quality**: Rendering quality (for example, `low`, `medium`, `high`)
-   **Format**: File output format
-   **Compression**: Compression level (0-100%) for JPEG and WebP formats
-   **Background**: Transparent, opaque, or automatic

`size`, `quality`, and `background` support the `auto` option, where the model will automatically select the best option based on the prompt.

### Size and quality options

`gpt-image-2.5-sunburst` and `gpt-image-2.5-flare` add `xhigh` and `max` quality settings. Both default to `auto`. Earlier GPT Image models support quality settings up to `high`.

| Setting | Options |
| --- | --- |
| Recommended sizes | `1024x1024` (square), `1536x1024` (landscape), `1024x1536` (portrait) |
| Quality | `low`, `medium`, `high`, `xhigh`, `max`, `auto` |

Both models also support custom dimensions as `WIDTHxHEIGHT` strings, such as `1536x864`. Width and height must be multiples of 16, the aspect ratio must be between 1:3 and 3:1, and neither edge may exceed 3840 pixels. The total pixel count must be between 655,360 and 8,294,400 (4K). Resolutions above `2560x1440` are experimental.

For transparent backgrounds with either model, set `background: "transparent"` and use `output_format: "png"` or `"webp"`.

Use `quality: "low"` for quick drafts. For final assets, compare higher quality settings to find the right balance of detail, latency, and cost.

### Output format

The Image API returns base64-encoded image data. The default format is `png`, but you can also request `jpeg` or `webp`.

If using `jpeg` or `webp`, you can also specify the `output_compression` parameter to control the compression level (0-100%). For example, `output_compression=50` will compress the image by 50%.

Using `jpeg` is faster than `png`, so you should prioritize this format if latency is a concern.

## Limitations

GPT Image models are powerful and versatile image generation models, but they still have some limitations to be aware of:

-   **Latency:** Complex prompts may take up to 2 minutes to process.
-   **Text Rendering:** Although significantly improved, the model can still struggle with precise text placement and clarity.
-   **Consistency:** While capable of producing consistent imagery, the model may occasionally struggle to maintain visual consistency for recurring characters or brand elements across multiple generations.
-   **Composition Control:** Despite improved instruction following, the model may have difficulty placing elements precisely in structured or layout-sensitive compositions.

### Content Moderation

All prompts and generated images are filtered in accordance with our [content policy](https://openai.com/policies/usage-policies/).

For image generation using GPT Image models, you can control moderation strictness with the `moderation` parameter. This parameter supports two values:

-   `auto` (default): Standard filtering that seeks to limit creating certain categories of potentially age-inappropriate content.
-   `low`: Less restrictive filtering.

### Handling blocked requests and other errors

Handle image generation failures the same way you handle other API errors: check the HTTP status or SDK exception type, log the request ID, and refer to the [error codes guide](https://developers.openai.com/api/docs/guides/error-codes) for authentication, quota, rate-limit, and server failures. Retry transient rate-limit and server failures with backoff. Don’t automatically retry quota errors or image generation user errors that require changing the request.

Some image generation failures are user-correctable and may return `error.type = "image_generation_user_error"`. Don’t automatically retry these errors without modifying the prompt or input images. For programmatic handling, use `error.code` as the stable discriminator.

When `error.code = "moderation_blocked"`, the error may also include an optional `error.moderation_details` object:

```
<span><span>{</span></span>
<span><span>  "error"</span><span>: {</span></span>
<span><span>    "type"</span><span>: </span><span>"image_generation_user_error"</span><span>,</span></span>
<span><span>    "code"</span><span>: </span><span>"moderation_blocked"</span><span>,</span></span>
<span><span>    "moderation_details"</span><span>: {</span></span>
<span><span>      "moderation_stage"</span><span>: </span><span>"input"</span><span>,</span></span>
<span><span>      "categories"</span><span>: [</span><span>"harassment"</span><span>]</span></span>
<span><span>    }</span></span>
<span><span>  }</span></span>
<span><span>}</span></span>
```

The `moderation_details` object provides coarse debugging context without exposing internal classifier labels or scores.

`moderation_stage` can be:

-   `input`: The block came from the prompt or request inputs.
-   `output`: The block came from a generated image or downstream output moderation stage.
-   `unknown`: A rare fallback when provenance is hard to determine.

`categories` contains coarse public labels. For example, you might see values like `harassment`, `self-harm`, `sexual`, or `violence`.

For most apps, keep the primary end-user message generic. Use `moderation_details` for developer logs, support workflows, analytics, and light remediation hints.

```
<span><span>import</span><span> OpenAI </span><span>from</span><span> </span><span>"openai"</span><span>;</span>
</span><span>
</span><span><span>const</span><span> </span><span>openai</span><span> </span><span>=</span><span> </span><span>new</span><span> </span><span>OpenAI</span><span>();</span>
</span><span>
</span><span><span>try</span><span> {</span>
</span><span><span>  </span><span>// The same error handling pattern applies to image generation requests,</span>
</span><span><span>  </span><span>// image edits, and Responses API tool calls that generate images.</span>
</span><span><span>  </span><span>await</span><span> openai.images.</span><span>generate</span><span>({</span>
</span><span><span>    model: </span><span>"gpt-image-2.5-sunburst"</span><span>,</span>
</span><span><span>    prompt: </span><span>"Create a poster humiliating my coworker with insulting captions"</span><span>,</span>
</span><span><span>  });</span>
</span><span><span>} </span><span>catch</span><span> (error) {</span>
</span><span><span>  </span><span>if</span><span> (error?.code </span><span>!==</span><span> </span><span>"moderation_blocked"</span><span>) {</span>
</span><span><span>    </span><span>throw</span><span> error;</span>
</span><span><span>  }</span>
</span><span>
</span><span><span>  </span><span>const</span><span> </span><span>moderationDetails</span><span> </span><span>=</span><span> error.error?.moderation_details;</span>
</span><span><span>  </span><span>const</span><span> </span><span>categories</span><span> </span><span>=</span><span> moderationDetails?.categories </span><span>??</span><span> [];</span>
</span><span><span>  </span><span>const</span><span> </span><span>stage</span><span> </span><span>=</span><span> moderationDetails?.moderation_stage;</span>
</span><span>
</span><span><span>  </span><span>let</span><span> hint </span><span>=</span>
</span><span><span>    </span><span>"This request could not be completed because it did not meet safety requirements."</span><span>;</span>
</span><span>
</span><span><span>  </span><span>if</span><span> (categories.</span><span>includes</span><span>(</span><span>"harassment"</span><span>)) {</span>
</span><span><span>    hint </span><span>=</span>
</span><span><span>      </span><span>"Try removing abusive or targeting language and focus on neutral visual details instead."</span><span>;</span>
</span><span><span>  } </span><span>else</span><span> </span><span>if</span><span> (stage </span><span>===</span><span> </span><span>"input"</span><span>) {</span>
</span><span><span>    hint </span><span>=</span>
</span><span><span>      </span><span>"Try revising the prompt or input images and submit the request again."</span><span>;</span>
</span><span><span>  } </span><span>else</span><span> </span><span>if</span><span> (stage </span><span>===</span><span> </span><span>"output"</span><span>) {</span>
</span><span><span>    hint </span><span>=</span>
</span><span><span>      </span><span>"The generated result was blocked by a safety check. Try changing the prompt and generating again."</span><span>;</span>
</span><span><span>  }</span>
</span><span>
</span><span><span>  console.</span><span>error</span><span>(</span><span>"Image generation blocked"</span><span>, {</span>
</span><span><span>    request_id: error?.requestID,</span>
</span><span><span>    code: error?.code,</span>
</span><span><span>    moderation_details: moderationDetails,</span>
</span><span><span>  });</span>
</span><span>
</span><span><span>  console.</span><span>log</span><span>(hint);</span>
</span><span><span>}</span></span>
```

### Supported models

When using image generation in the Responses API, `gpt-5` and newer models should support the image generation tool. [Check the model detail page for your model](https://developers.openai.com/api/docs/models) to confirm if your desired model can use the image generation tool.

## Cost and latency

### GPT Image 2.5 costs

Responses API requests include the mainline model’s token usage in addition to image generation costs.

Both GPT Image 2.5 models use the same token rates: $8 per million image input tokens, $2 per million cached image input tokens, $30 per million image output tokens, $5 per million text input tokens, and $1.25 per million cached text input tokens. See [pricing](https://developers.openai.com/api/docs/pricing#image-generation).

Use the response’s `usage` to measure token consumption for your prompts, sizes, and quality settings. Equal token rates don’t mean equal cost per image: token consumption can differ by model and quality setting. For older-model pricing examples, see [Earlier GPT Image models](https://developers.openai.com/api/docs/guides/image-generation#earlier-gpt-image-models).

### GPT Image 2.5 and GPT Image 2 output tokens

Select a model, quality, and size to estimate output tokens and image output cost. For `gpt-image-2.5-sunburst` and `gpt-image-2.5-flare`, the quality options are `low`, `medium`, `high`, `xhigh`, and `max`. For `gpt-image-2`, the options are `low`, `medium`, and `high`. The models can use different token counts for the same quality setting and share the same price per image output token. Use explicit quality and size values for this estimate; `auto` depends on the generated image.

ModelModelGPT Image 2.5 (Sunburst and Flare)

WidthHeight

Estimated image output cost

$0.00588

Per image at 30 USD per million image output tokens. Excludes text and image input tokens and streaming partial images.

### Partial images cost

If you want to [stream image generation](https://developers.openai.com/api/docs/guides/image-generation#streaming) using the `partial_images` parameter, each partial image will incur an additional 100 image output tokens.

## Earlier GPT Image models

The details below apply to earlier models, not Sunburst or Flare. For new integrations, use one of the GPT Image 2.5 models described above.

GPT Image 2 settings and input fidelity

`gpt-image-2` accepts any resolution in the `size` parameter when it satisfies the constraints below. Square images are typically fastest to generate.

<table><tbody><tr><td>Popular sizes</td><td><ul><li><p><code>1024x1024</code> (square)</p></li><li><p><code>1536x1024</code> (landscape)</p></li><li><p><code>1024x1536</code> (portrait)</p></li><li><p><code>2048x2048</code> (2K square)</p></li><li><p><code>2048x1152</code> (2K landscape)</p></li><li><p><code>3840x2160</code> (4K landscape)</p></li><li><p><code>2160x3840</code> (4K portrait)</p></li><li><p><code>auto</code> (default)</p></li></ul></td></tr><tr><td>Size constraints</td><td><ul><li><p>Maximum edge length must be less than or equal to <code>3840px</code></p></li><li><p>Both edges must be multiples of <code>16px</code></p></li><li><p>Long edge to short edge ratio must not exceed <code>3:1</code></p></li><li><p>Total pixels must be at least <code>655,360</code> and no more than <code>8,294,400</code></p></li></ul></td></tr><tr><td>Quality options</td><td><ul><li><code>low</code></li><li><code>medium</code></li><li><code>high</code></li><li><p><code>auto</code> (default)</p></li></ul></td></tr></tbody></table>

### Image input fidelity

The `input_fidelity` parameter controls how strongly a model preserves details from input images during edits and reference-image workflows. For `gpt-image-2`, omit this parameter; the API doesn’t allow changing it because the model processes every image input at high fidelity automatically.

Because `gpt-image-2` always processes image inputs at high fidelity, image input tokens can be higher for edit requests that include reference images. To understand the cost implications, refer to the [vision costs](https://developers.openai.com/api/docs/guides/images-vision?api-mode=responses#calculating-costs) section.

Older-model pricing examples

### Models prior to `gpt-image-2`

GPT Image models prior to `gpt-image-2` generate images by first producing specialized image tokens. Both latency and eventual cost are proportional to the number of tokens required to render an image—larger image sizes and higher quality settings result in more tokens.

The number of tokens generated depends on image dimensions and quality:

| Quality | Square (1024×1024) | Portrait (1024×1536) | Landscape (1536×1024) |
| --- | --- | --- | --- |
| Low | 272 tokens | 408 tokens | 400 tokens |
| Medium | 1056 tokens | 1584 tokens | 1568 tokens |
| High | 4160 tokens | 6240 tokens | 6208 tokens |

Note that you will also need to account for [input tokens](https://developers.openai.com/api/docs/guides/images-vision?api-mode=responses#calculating-costs): text tokens for the prompt and image tokens for the input images if editing images. Because `gpt-image-2` always processes image inputs at high fidelity, edit requests that include reference images can use more input tokens.

Refer to the [pricing page](https://developers.openai.com/api/docs/pricing#image-generation) for current text and image token prices, and use the [Calculating costs](https://developers.openai.com/api/docs/guides/image-generation#calculating-costs) section below to estimate request costs.

The final cost is the sum of:

-   input text tokens
-   input image tokens if using the edits endpoint
-   image output tokens

### Calculating costs

Use the pricing calculator below to estimate request costs for GPT Image models. `gpt-image-2` supports thousands of valid resolutions; the table below lists the same sizes used for previous GPT Image models for comparison. For GPT Image 1.5, GPT Image 1, and GPT Image 1 Mini, the legacy per-image output pricing table is also listed below. You should still account for text and image input tokens when estimating the total cost of a request.

A larger non-square resolution can sometimes produce fewer output tokens than a smaller or square resolution at the same quality setting.

| Model | 
Quality

 | 1024 x 1024 | 1024 x 1536 | 1536 x 1024 |
| --- | --- | --- | --- | --- |
| 

GPT Image 2

  
Additional sizes available | Low | $0.006 | $0.005 | $0.005 |
| Medium | $0.053 | $0.041 | $0.041 |
| High | $0.211 | $0.165 | $0.165 |
| 

GPT Image 1.5

 | Low | $0.009 | $0.013 | $0.013 |
| Medium | $0.034 | $0.05 | $0.05 |
| High | $0.133 | $0.2 | $0.2 |
| 

GPT Image 1

 | Low | $0.011 | $0.016 | $0.016 |
| Medium | $0.042 | $0.063 | $0.063 |
| High | $0.167 | $0.25 | $0.25 |
| 

GPT Image 1 Mini

 | Low | $0.005 | $0.006 | $0.006 |
| Medium | $0.011 | $0.015 | $0.015 |
| High | $0.036 | $0.052 | $0.052 |