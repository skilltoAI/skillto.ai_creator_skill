# Creator Drawing node parameters

Only parameters exposed by the current human `/drawing` control and marked visible by the server FMS schema are writable. The model is always an FMS UUID, never a Provider model name.

## Resource cards

`image_resource`, `video_resource`, and `audio_resource` accept `name`, `position`, `tags`, and a server-created `asset_uuid`. `text_resource` additionally accepts `content.format` (`plain` or `markdown`) and `content.text`. URLs, MIME, byte size, dimensions, duration, hashes, storage keys, and thumbnails are read-only server metadata.

## Image generation

```json
{"frontend_model_id":"nano-banana-2-image-v1","prompt":"... {{image_1}}","count":1,
 "settings":{"ratio":"1:1","quality":"standard","resolution":"1k"}}
```

Writable keys are `frontend_model_id`, `prompt`, `count`, and UI/FMS-visible `ratio`, `quality`, `resolution`; `seed` or `negative_prompt` are conditional only if a human control exists. `capability`, `modeType`, `advancedSettings`, `fineTuneModels`, Provider and Channel fields are server-only.

## Video generation

Writable keys are `frontend_model_id`, `prompt`, `count`, and schema-visible `ratio`, `resolution`, `duration`, `enable_sound`; first/last-frame, camera, effects, and FPS are conditional on an actual human control and FMS schema.

## Audio generation

Writable keys are `frontend_model_id`, `prompt`, `scene`, `count`, `duration`, and schema-visible `voice_id`, `speed`, `pitch`, `volume`. Enumerations and ranges are server-enforced.

## Text generation

Writable keys are `frontend_model_id`, `prompt`, `count`, and schema-visible `temperature`, `top_p`, `top_k`, `max_output_tokens`, `presence_penalty`, `frequency_penalty`, `repetition_penalty`, `enable_thinking`. Unsupported keys fail validation rather than reaching a Provider.
