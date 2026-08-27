# Prompt references and edges

An edge means `source_node_uuid -> target_node_uuid`. Only edges on the same owned canvas can provide inputs to a generation node. Clients cannot reference an unconnected asset by token.

Use local, typed tokens: `{{image_1}}`, `{{video_1}}`, `{{text_1}}`, `{{audio_1}}`. Mixed authoring may use `{{mixed_1}}`, `{{mixed_2}}`; the server converts each token to its actual media type before runtime submission. The index is local to the target node and follows the server-rebuilt connection order, not a global node or database ID.

```text
image_resource ─┐
video_resource ─┼─> video_generate
text_resource  ─┤
audio_resource ─┘
```

```json
{
  "prompt": "展示 {{image_1}} 的外观，参考 {{video_1}} 的动作，旁白使用 {{text_1}}，音乐使用 {{audio_1}}。",
  "mixedListOrder": ["asset_image", "asset_video", "asset_text", "asset_audio"]
}
```

The server always submits all connected inputs, even when prompt text contains no token. It retains `text_inputs` while adding text content to the normalized prompt. Removing an edge removes all tokens for that input and compacts later indexes; reordering is server-normalized. Invalid or over-limit references fail before moderation/charging.
